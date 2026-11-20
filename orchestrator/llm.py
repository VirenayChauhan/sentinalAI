import asyncio
import json
import re
from dataclasses import dataclass, field

# Groq's free tier gives gpt-oss models 8K tokens/minute, so every request is
# kept small: bounded history, clipped tool output, and retries that respect
# the server's retry-after instead of surfacing the 429 to the agents.
NEWEST_TOOL_CHARS = 6000
OLD_TOOL_CHARS = 500
ASSISTANT_CHARS = 400
BODY_WINDOW = 8
MAX_ATTEMPTS = 3
MAX_RETRY_WAIT_S = 25.0
DEFAULT_RETRY_WAIT_S = 8.0


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict


@dataclass
class LLMReply:
    content: str
    tool_calls: list[ToolCall] = field(default_factory=list)
    assistant_message: dict = field(default_factory=dict)
    reasoning: str = ""


def _clip(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    head = int(limit * 0.6)
    tail = limit - head
    return f"{text[:head]}\n…[{len(text) - limit} chars elided]…\n{text[-tail:]}"


def _shrink(messages: list[dict]) -> list[dict]:
    """Bound the prompt size before it goes to the API."""
    if not messages:
        return messages
    head, body = messages[:2], messages[2:]
    if len(body) > BODY_WINDOW:
        cut = len(body) - BODY_WINDOW
        # Never start the window on a tool result whose assistant call was cut.
        while cut < len(body) and body[cut].get("role") == "tool":
            cut += 1
        body = body[cut:]
    newest_tool = max((i for i, m in enumerate(body) if m.get("role") == "tool"), default=-1)
    out = list(head)
    for i, msg in enumerate(body):
        content = msg.get("content") or ""
        if msg.get("role") == "tool":
            limit = NEWEST_TOOL_CHARS if i == newest_tool else OLD_TOOL_CHARS
        elif msg.get("role") == "assistant":
            limit = ASSISTANT_CHARS
        else:
            limit = len(content)
        out.append({**msg, "content": _clip(content, limit)} if limit < len(content) else msg)
    return out


def _retry_wait(exc: Exception) -> float | None:
    try:
        from groq import RateLimitError
    except ImportError:
        return None
    if not isinstance(exc, RateLimitError):
        # Groq rejects a malformed generated tool call with a 400; a fresh
        # sample usually comes back well-formed.
        message = str(exc)
        if "tool_use_failed" in message or "Tool call validation failed" in message:
            return 1.5
        return None
    headers = getattr(getattr(exc, "response", None), "headers", None)
    if headers is not None:
        raw = headers.get("retry-after")
        if raw:
            try:
                return min(max(float(raw), 1.0), MAX_RETRY_WAIT_S)
            except ValueError:
                pass
    match = re.search(r"try again in ([\d.]+)\s*([ms])", str(exc))
    if match:
        seconds = float(match.group(1)) * (60 if match.group(2) == "m" else 1)
        return min(max(seconds + 0.5, 1.0), MAX_RETRY_WAIT_S)
    return DEFAULT_RETRY_WAIT_S


class GroqLLM:
    def __init__(self, api_key: str, model: str) -> None:
        from groq import AsyncGroq

        self._client = AsyncGroq(api_key=api_key, timeout=30.0, max_retries=0)
        self.model = model

    async def step(self, messages: list[dict], tools: list[dict] | None) -> LLMReply:
        kwargs: dict = {
            "model": self.model,
            "messages": _shrink(messages),
            "temperature": 0.2,
            "max_tokens": 1024,
        }
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                response = await self._client.chat.completions.create(**kwargs)
                break
            except Exception as exc:
                wait = _retry_wait(exc)
                if wait is None or attempt == MAX_ATTEMPTS:
                    raise
                await asyncio.sleep(wait)
        message = response.choices[0].message

        tool_calls: list[ToolCall] = []
        raw_calls = getattr(message, "tool_calls", None) or []
        for call in raw_calls:
            try:
                arguments = json.loads(call.function.arguments or "{}")
            except json.JSONDecodeError:
                arguments = {}
            tool_calls.append(ToolCall(id=call.id, name=call.function.name, arguments=arguments))

        assistant_message: dict = {"role": "assistant", "content": message.content or ""}
        if raw_calls:
            assistant_message["tool_calls"] = [
                {
                    "id": call.id,
                    "type": "function",
                    "function": {"name": call.function.name, "arguments": call.function.arguments or "{}"},
                }
                for call in raw_calls
            ]
        return LLMReply(
            content=message.content or "",
            tool_calls=tool_calls,
            assistant_message=assistant_message,
            # gpt-oss puts its chain of thought in `reasoning`, leaving `content`
            # empty whenever the turn is just a tool call.
            reasoning=(getattr(message, "reasoning", "") or "").strip(),
        )
