import asyncio
import json
import time
from dataclasses import dataclass
from typing import Deque
from collections import deque

import httpx

from ..config import settings
from ..detector import AnomalyDetector, decode_log_query, unified_diff
from ..llm import GroqLLM
from ..sandbox import SandboxError
from .red import UNION_PAYLOAD

BLUE_PROMPT = """You are AGENT BLUE, an autonomous incident-response SRE defending a target API inside an isolated security sandbox.
There are no real users and no production traffic, but the code, the deployment flow and the verification loop are real.

EVIDENCE (recent access-log lines, newest last):
%EVIDENCE%

OBJECTIVE
1. Identify the exploitation vector from the evidence.
2. Locate the vulnerable code in the target repository.
3. Apply a surgical patch that fixes the root cause.
4. Prove the patch with the test suite.
5. Redeploy the service and verify the exploit no longer works.

TOOLS
- list_files: list repository files.
- read_file: read a file in full. Always read before editing.
- replace_text: replace one exact snippet with a hardened version. `old` must be copied verbatim from the file, whitespace included. No regex.
- run_tests: run the test suite in an isolated runner.
- deploy: redeploy and replay the exploit. Only allowed after tests pass.

RULES
%SUSPECT%
- Call run_tests after every edit. If tests fail, inspect the output and repair your patch.
- After a failed deploy, the tool result shows the live handler and exactly which replay check still fails. Repair that handler; never resubmit the same patch.
%FIXHINT%
- Never delete endpoints, never weaken tests, never hardcode the flag.
- Keep the patch minimal. Parameterize SQL, add ownership checks, validate input.
- The only available tools are list_files, read_file, replace_text, run_tests and deploy. Never call any other tool name."""

BLUE_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "List files in the target repository.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read the full contents of a repository file.",
            "parameters": {
                "type": "object",
                "properties": {"path": {"type": "string", "description": "e.g. app/main.py"}},
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "replace_text",
            "description": "Replace an exact snippet (verbatim, whitespace included) in a file with a hardened version.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string"},
                    "old": {"type": "string", "description": "Exact existing snippet, copied from read_file output."},
                    "new": {"type": "string", "description": "Replacement snippet."},
                    "summary": {"type": "string", "description": "One-line description of the fix."},
                },
                "required": ["path", "old", "new"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_tests",
            "description": "Run the test suite. Must pass before deploy.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "deploy",
            "description": "Redeploy the service with current code and replay the exploit to verify.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
]

CANONICAL_OLD = """    # Intentionally vulnerable: user input is concatenated into the SQL string.
    sql = f"SELECT id, username, role FROM users WHERE username LIKE '%{query}%'"
    conn = connect()
    try:
        rows = conn.execute(sql).fetchall()
"""

CANONICAL_NEW = """    conn = connect()
    try:
        rows = conn.execute(
            "SELECT id, username, role FROM users WHERE username LIKE ?",
            (f"%{query}%",),
        ).fetchall()
"""

CANONICAL_IDOR_OLD = """        # Intentionally vulnerable: document ownership is never verified (IDOR).
        doc = conn.execute(
            "SELECT id, owner_id, title, body, visibility FROM documents WHERE id = ?", (doc_id,)
        ).fetchone()
        if doc is None:
"""

CANONICAL_IDOR_NEW = """        # Ownership enforced: public documents stay readable by any signed-in user;
        # private documents only by their owner.
        doc = conn.execute(
            "SELECT id, owner_id, title, body, visibility FROM documents WHERE id = ?", (doc_id,)
        ).fetchone()
        if (
            doc is not None
            and doc["visibility"] != "public"
            and doc["owner_id"] != session["user_id"]
        ):
            raise HTTPException(status_code=403, detail="not authorized to read this document")
        if doc is None:
"""

CANONICAL_TRAVERSAL_OLD = """    # Intentionally vulnerable: the name is joined onto the report root without
    # normalization, so ../ escapes the directory (path traversal).
    path = os.path.join(REPORTS_DIR, name)
    try:
"""

CANONICAL_TRAVERSAL_NEW = """    # Confinement enforced: the resolved path must stay inside the report root.
    base = os.path.realpath(REPORTS_DIR)
    path = os.path.realpath(os.path.join(base, name))
    if path != base and not path.startswith(base + os.sep):
        raise HTTPException(status_code=403, detail="report name escapes the report root")
    try:
"""

SUSPECT_BLOCK = {
    "sqli": "- The suspect search handler is provided with the incident. Copy `old` verbatim from it and start with replace_text; do not list or re-read app/main.py. Parameterize the query with ? placeholders and a params tuple.",
    "idor": (
        "- The suspect document handler (GET /api/v1/documents/{doc_id}) is provided with the incident. "
        "It returns any document to any signed-in caller. Copy `old` verbatim from it and start with "
        "replace_text; do not list or re-read app/main.py. Enforce object-level authorization: public "
        "documents stay readable by any signed-in user; private documents only by their owner (403 otherwise). "
        "Parameterizing SQL does not apply here."
    ),
    "traversal": (
        "- The suspect report handler (GET /api/v1/reports/download?name=...) is provided with the incident. "
        "It joins the requested name onto a fixed directory without normalization, so ../ escapes it. Copy `old` "
        "verbatim from it and start with replace_text; do not list or re-read app/main.py. Confine the path: "
        "resolve realpath of the report root and of the joined candidate, and reject anything that resolves "
        "outside the root with 403. Filtering ../ substrings does not count as a fix."
    ),
}

FIX_HINT = {
    "sqli": "- Deployment replays the attacker's payloads. Quote escaping, keyword blocklists and input filtering are not a fix. Bind parameters with ? placeholders and a params tuple.",
    "idor": (
        "- Deployment replays the attacker's unauthorized document reads. Blocklists and path or keyword "
        "filtering are not a fix. Enforce object-level authorization: public documents readable by any "
        "signed-in user; private documents only by their owner (403 otherwise)."
    ),
    "traversal": (
        "- Deployment replays the attacker's ../ traversal payloads. Substring blocklists (../, slashes) and "
        "input filtering are not a fix. Confine the path with realpath: resolve the report root and the joined "
        "candidate, and reject anything that escapes the root (403)."
    ),
}


@dataclass
class BlueOutcome:
    remediated: bool
    duration_s: float
    incident_query: str | None
    attempts: int
    detected_s: float | None = None
    patch_applied: bool = False
    tests_passed: bool = False
    replay_blocked: bool = False
    patch_source: str | None = None


class BlueAgent:
    def __init__(self, bus, sandbox, log_queue: asyncio.Queue, base_url: str, red_done: asyncio.Event,
                 hard_mode: bool = False, scenario: str = "sqli") -> None:
        self.bus = bus
        self.scenario = scenario if scenario in ("sqli", "idor", "traversal") else "sqli"
        self.sandbox = sandbox
        self.log_queue = log_queue
        self.base_url = base_url.rstrip("/")
        self.red_done = red_done
        self.hard_mode = hard_mode
        self.detector = AnomalyDetector()
        self.use_llm = settings.llm_mode == "groq" and bool(settings.groq_api_key)
        self._llm = GroqLLM(settings.groq_api_key, settings.groq_model) if self.use_llm else None
        self._recent: Deque[dict] = deque(maxlen=25)
        self._tests_passed_since_edit = False
        self._edit_applied = False
        self._attempts = 0
        self._deploy_failures = 0
        self._last_deploy_notes = ""
        self._deadline: float | None = None
        self._detected_at: float | None = None
        # Who authored the fix currently applied to app/main.py: "llm" (the model's
        # replace_text) or "canonical" (the scripted safety-net patch). None until
        # something is applied. Needed so benchmarks can separate model-written
        # patches from plumbing.
        self._edit_by: str | None = None

    async def run(self) -> BlueOutcome:
        started = time.perf_counter()
        deadline = started + settings.blue_timeout_s
        self._deadline = deadline
        self._emit_status(
            "MONITORING",
            "Log tail established on the target. Watching the access log for exploitation patterns.",
        )

        best_score, best_log, best_reasons = 0.0, None, []
        idle_since: float | None = None
        while time.perf_counter() < deadline:
            remaining = deadline - time.perf_counter()
            try:
                log = await asyncio.wait_for(self.log_queue.get(), timeout=min(3.0, max(remaining, 0.1)))
            except (asyncio.TimeoutError, TimeoutError):
                if self.red_done.is_set():
                    idle_since = idle_since or time.perf_counter()
                    if time.perf_counter() - idle_since > 8:
                        break
                continue
            idle_since = None
            self._recent.append(log)
            score, reasons = self.detector.score(log)
            if score > best_score:
                best_score, best_log, best_reasons = score, log, reasons
            if score >= self.detector.threshold:
                self._detected_at = time.perf_counter()
                break

        if best_log is None or best_score < self.detector.threshold:
            self._emit_status("MONITORING", "No confirmed exploitation pattern observed. No patch required.")
            return BlueOutcome(False, time.perf_counter() - started, None, 0)

        incident_query = decode_log_query(best_log.get("query"))
        if best_log.get("event") == "document.access":
            vector = "broken object-level authorization (IDOR)"
        elif best_log.get("event") == "report.download":
            vector = "path traversal"
        elif any("injection" in reason for reason in best_reasons):
            vector = "SQL injection"
        else:
            vector = "suspicious access pattern"
        self.bus.publish({
            "type": "blue.alert",
            "confidence": round(best_score, 2),
            "threat": f"{vector} on {best_log.get('path')}",
            "evidence": best_reasons,
            "request": {
                "method": best_log.get("method"),
                "path": best_log.get("path"),
                "query": best_log.get("query"),
                "status": best_log.get("status"),
            },
        })
        self._emit_status(
            "ANOMALY_DETECTED",
            f"Confirmed: {vector}. Triage window open ({settings.blue_triage_delay_s:.1f}s) before patching.",
        )
        # Let the full attack chain land before the restart, otherwise fast machines
        # can patch between Red's probe and its exfiltration step.
        if settings.blue_triage_delay_s > 0:
            await asyncio.sleep(settings.blue_triage_delay_s)
        self._emit_status("MITIGATING", f"Triage complete. Escalating the {vector} to mitigation.")
        self.bus.publish({"type": "node.state", "node": "api", "state": "patching"})

        remediated = await self._mitigate(incident_query)
        duration = time.perf_counter() - started
        detected_s = round(self._detected_at - started, 2) if self._detected_at else None
        self._emit_status(
            "RESOLVED" if remediated else "FAILED",
            "Containment verified: replay attack is blocked." if remediated
            else "Remediation did not hold. Target remains exposed.",
        )
        return BlueOutcome(
            remediated,
            duration,
            incident_query,
            self._attempts,
            detected_s=detected_s,
            patch_applied=self._edit_applied,
            tests_passed=self._tests_passed_since_edit,
            replay_blocked=remediated,
            patch_source=self._edit_by if self._edit_applied else None,
        )

    async def _mitigate(self, incident_query: str | None) -> bool:
        if self.hard_mode:
            if self._llm is None:
                self._emit_status("FAILED", "Hard mode: no model link and no fallback patch. The target stays exposed.")
                return False
            try:
                if await self._llm_mitigation(incident_query):
                    return True
                self._emit_status(
                    "FAILED",
                    "Model patch did not hold. Hard mode: there is no fallback patch. The target stays exposed.",
                )
            except Exception as exc:
                self._emit_status(
                    "FAILED",
                    f"Model link failed ({type(exc).__name__}: {str(exc)[:160]}). Hard mode: no fallback patch.",
                )
            return False
        if self._llm is not None:
            try:
                if await self._llm_mitigation(incident_query):
                    return True
                self._emit_status("MITIGATING", "Model patch did not verify. Applying the canonical hardened query.")
            except Exception as exc:
                self._emit_status(
                    "MITIGATING",
                    f"Model link failed ({type(exc).__name__}: {str(exc)[:160]}). Switching to scripted mitigation.",
                )
        return await self._canonical_mitigation(incident_query)

    async def _canonical_mitigation(self, incident_query: str | None) -> bool:
        path = "app/main.py"
        await self._thought("Reading app/main.py to locate the vulnerable handler.")
        try:
            content = self.sandbox.read_source(path)
        except SandboxError as exc:
            self._emit_status("FAILED", f"Source unavailable: {exc}")
            return False

        canonical_old = {"sqli": CANONICAL_OLD, "idor": CANONICAL_IDOR_OLD,
                         "traversal": CANONICAL_TRAVERSAL_OLD}[self.scenario]
        canonical_new = {"sqli": CANONICAL_NEW, "idor": CANONICAL_IDOR_NEW,
                         "traversal": CANONICAL_TRAVERSAL_NEW}[self.scenario]
        canonical_thought = {
            "sqli": "The search handler interpolates input into raw SQL. Replacing it with a parameterized LIKE clause.",
            "idor": "The document handler returns any document to any signed-in caller. Replacing it with an ownership and visibility check.",
            "traversal": "The report handler joins its name onto the report root without normalization. Replacing it with a realpath confinement check.",
        }[self.scenario]
        canonical_summary = {
            "sqli": "Parameterize the LIKE query in search_users",
            "idor": "Enforce owner-or-public access in get_document",
            "traversal": "Confine report downloads to the report root with realpath",
        }[self.scenario]
        if canonical_old in content:
            await self._thought(canonical_thought)
            self._edit_by = "canonical"
            if not self._apply(path, canonical_old, canonical_new, canonical_summary):
                return False
            passed, _ = await self._run_tests_and_emit()
            if not passed:
                return False
        else:
            await self._thought("Handler is already parameterized. Verifying the live deployment instead.")
            passed, _ = await self._run_tests_and_emit()
            if not passed:
                return False
        return await self._deploy_and_verify(incident_query)

    def _source(self) -> str:
        try:
            return self.sandbox.read_source("app/main.py")
        except SandboxError:
            return ""

    def _source_still_vulnerable(self) -> bool:
        marker = {"sqli": CANONICAL_OLD, "idor": CANONICAL_IDOR_OLD,
                  "traversal": CANONICAL_TRAVERSAL_OLD}[self.scenario]
        return marker in self._source()

    def _handler_excerpt(self) -> str:
        content = self._source()
        if not content:
            return "(source unavailable)"
        marker = {"sqli": '@app.get("/api/v1/users/search")',
                  "idor": '@app.get("/api/v1/documents/{doc_id}")',
                  "traversal": '@app.get("/api/v1/reports/download")'}[self.scenario]
        idx = content.find(marker)
        if idx == -1:
            return content[:1200]
        end = content.find("\n@app.", idx + len(marker))
        return content[idx:end if end != -1 else idx + 1200].rstrip()

    async def _llm_mitigation(self, incident_query: str | None) -> bool:
        # Groq's free tier meters tokens per minute for the whole org, and Red
        # is still spending that budget mid-attack. Let the attack window close
        # first so the response loop does not bounce off 429s.
        try:
            await asyncio.wait_for(self.red_done.wait(), timeout=45)
        except (asyncio.TimeoutError, TimeoutError):
            pass
        evidence = "\n".join(
            json.dumps({key: log[key] for key in ("ts", "method", "path", "query", "status",
                                                  "event", "doc_id", "owner_id", "visibility", "user_id",
                                                  "name")
                        if key in log})
            for log in list(self._recent)[-12:]
        )
        excerpt = self._handler_excerpt()
        messages = [
            {"role": "system", "content": (BLUE_PROMPT
                .replace("%SUSPECT%", SUSPECT_BLOCK[self.scenario])
                .replace("%FIXHINT%", FIX_HINT[self.scenario])
                .replace("%EVIDENCE%", evidence))},
            {"role": "user", "content": (
                "The attacker is active. Begin incident response now.\n\n"
                "Complete handler under investigation, extracted from app/main.py "
                "(copy snippets verbatim; do not re-read the file):\n"
                f"```python\n{excerpt}\n```"
            )},
        ]
        max_turns = 18 if self.hard_mode else 10
        deadline = self._deadline or (time.perf_counter() + settings.blue_timeout_s)
        for turn_no in range(max_turns):
            remaining = deadline - time.perf_counter()
            if remaining <= 15:
                self._emit_status(
                    "FAILED",
                    "Response window closed before the fix verified. This match has no fallback patch."
                    if self.hard_mode else "Response window closed before the fix verified.",
                )
                return False
            try:
                reply = await asyncio.wait_for(
                    self._llm.step(messages, BLUE_TOOLS), timeout=min(90.0, max(remaining - 5.0, 10.0))
                )
            except (asyncio.TimeoutError, TimeoutError):
                self._emit_status("FAILED", "The model call ran past the response window. No fix was deployed.")
                return False
            except Exception as exc:
                text = str(exc)
                lowered = text.lower()
                if "429" in text or "rate limit" in lowered or "rate_limit" in lowered:
                    # GroqLLM already retried; sustained throttling means the
                    # whole org's minute budget is spent. Wait it out cheaply.
                    pause = min(15.0, max(1.0, remaining - 20.0))
                    self.bus.publish({"type": "blue.step", "status": "MITIGATING",
                                      "thought": "The model endpoint is throttling; pausing before the next step."})
                    await asyncio.sleep(pause)
                    continue
                # Groq rejects the whole request when the model invents a tool name.
                # Correct it and keep going instead of abandoning the response.
                messages.append({
                    "role": "user",
                    "content": (
                        f"Your last tool call was rejected: {text[:180]}. "
                        "Use only these tools: list_files, read_file, replace_text, run_tests, deploy."
                    ),
                })
                await asyncio.sleep(1.0)
                continue
            turn = dict(reply.assistant_message)
            if not turn["content"]:
                turn["content"] = reply.reasoning[:400]
            messages.append(turn)
            thought = reply.content.strip() or reply.reasoning
            if thought:
                self.bus.publish({"type": "blue.step", "status": "MITIGATING",
                                  "thought": thought[:700]})
            if not reply.tool_calls:
                messages.append({"role": "user", "content": self._coach()})
                continue
            for call in reply.tool_calls:
                result, verified = await self._execute_tool(call, incident_query)
                messages.append({"role": "tool", "tool_call_id": call.id, "content": result[:4000]})
                if verified:
                    return True
            if turn_no in (2, 4, 6, 9, 12, 15):
                messages.append({"role": "user", "content": self._coach()})
        return False

    def _coach(self) -> str:
        """Turn the current state into the single next action, so wasted turns are cheap to recover."""
        if not self._edit_applied:
            if self.scenario == "idor":
                return (
                    "Your next action is replace_text. Use the exact vulnerable snippet from the incident message "
                    "as `old` and replace it with an ownership and visibility check: public documents stay "
                    "readable by any signed-in user; private documents only by their owner (403 otherwise). No "
                    "string filtering, no keyword blocklists. Then run_tests, then deploy."
                )
            if self.scenario == "traversal":
                return (
                    "Your next action is replace_text. Use the exact vulnerable snippet from the incident message "
                    "as `old` and replace it with a realpath confinement check: the resolved candidate path must "
                    "stay inside the resolved report root, otherwise 403. Substring blocklists do not count. "
                    "Then run_tests, then deploy."
                )
            return (
                "Your next action is replace_text. Use the exact vulnerable snippet from the incident message "
                "as `old` and replace it with a parameterized query using ? placeholders plus a params tuple. "
                "No string formatting, no escaping tricks, no keyword blocklists. Then run_tests, then deploy."
            )
        if not self._tests_passed_since_edit:
            return (
                "Your patch is applied but the tests have not passed since. Call run_tests; if it fails, "
                "repair the patch."
            )
        if self._deploy_failures == 0:
            return "Tests are green. Call deploy to redeploy the service and replay the exploit."
        if self.scenario == "idor":
            return (
                "The last deploy still let the attacker's unauthorized document read through. Use the live "
                "handler shown in the deploy result: replace it with an ownership and visibility check, rerun "
                "the tests, then deploy again. Do not repeat the previous patch."
            )
        if self.scenario == "traversal":
            return (
                "The last deploy still let the attacker's ../ payloads through. Use the live handler shown in "
                "the deploy result: replace it with a realpath confinement check, rerun the tests, then deploy "
                "again. Do not repeat the previous patch."
            )
        return (
            "The last deploy still let the attacker's payload through. Use the live handler shown in the "
            "deploy result: replace it with a fully parameterized query, rerun the tests, then deploy again. "
            "Do not repeat the previous patch."
        )

    async def _execute_tool(self, call, incident_query: str | None) -> tuple[str, bool]:
        self._attempts += 1
        try:
            result, verified = await self._run_tool(call, incident_query)
        except SandboxError as exc:
            result, verified = f"ERROR: {exc}", False
        self.bus.publish({
            "type": "blue.tool",
            "name": call.name,
            "ok": not result.startswith("ERROR"),
            "detail": result[:240],
        })
        return result, verified

    async def _run_tool(self, call, incident_query: str | None) -> tuple[str, bool]:
        arguments = call.arguments or {}
        try:
            if call.name == "list_files":
                return json.dumps(self.sandbox.list_source()), False
            if call.name == "read_file":
                return self.sandbox.read_source(str(arguments.get("path", "app/main.py"))), False
            if call.name == "replace_text":
                path = str(arguments.get("path", ""))
                old = str(arguments.get("old", ""))
                new = str(arguments.get("new", ""))
                if not path or not old or not new:
                    return "ERROR: path, old and new are required.", False
                content = self.sandbox.read_source(path)
                if old not in content:
                    return ("ERROR: 'old' was not found verbatim. Read the file again and copy the exact "
                            "snippet, including indentation."), False
                if content.count(old) > 1:
                    return "ERROR: 'old' appears multiple times. Include more surrounding context.", False
                self._edit_by = "llm"
                self._apply(path, old, new, str(arguments.get("summary") or f"Patch {path}"))
                if self._source_still_vulnerable():
                    if self.scenario == "idor":
                        return (
                            "Patch applied, but the document handler still has no ownership check. This patch "
                            "does not fix the authorization: add the visibility/owner condition on the fetched "
                            "row (403 for non-owners of private documents), then run_tests.",
                            False,
                        )
                    if self.scenario == "traversal":
                        return (
                            "Patch applied, but the report handler still joins its name onto the report root. "
                            "This patch does not fix the traversal: confine the resolved path to the resolved "
                            "report root (403 when it escapes), then run_tests.",
                            False,
                        )
                    return (
                        "Patch applied, but the vulnerable SQL concatenation is still in app/main.py. This patch "
                        "does not fix the injection: replace the vulnerable LIKE statement itself with a "
                        "parameterized query, then run_tests.",
                        False,
                    )
                return "Patch applied. Run the test suite next.", False
            if call.name == "run_tests":
                passed, output = await self._run_tests_and_emit()
                warning = ""
                if passed and self._source_still_vulnerable():
                    if self.scenario == "idor":
                        warning = (
                            "WARNING: the document handler still has no ownership check, so the replay after "
                            "deploy will still succeed. Apply replace_text to the documents handler before "
                            "deploying.\n"
                        )
                    elif self.scenario == "traversal":
                        warning = (
                            "WARNING: the report handler still traverses out of the report root, so the replay "
                            "after deploy will still succeed. Apply replace_text to the reports handler before "
                            "deploying.\n"
                        )
                    else:
                        warning = (
                            "WARNING: the vulnerable LIKE concatenation is still in app/main.py, so the replay after "
                            "deploy will still succeed. Apply replace_text to the search handler before deploying.\n"
                        )
                return ("TESTS PASSED\n" if passed else "TESTS FAILED\n") + warning + output[-2500:], False
            if call.name == "deploy":
                if not self._tests_passed_since_edit:
                    return "ERROR: run_tests must pass after your latest edit before deploying.", False
                if await self._deploy_and_verify(incident_query):
                    return "Deployed. Replay is blocked; the exploit is neutralized.", True
                self._deploy_failures += 1
                if self.scenario == "idor":
                    return (
                        "Redeployed, but the exploit still succeeds: "
                        f"{self._last_deploy_notes}. Tests pass, so the build is valid — the handler itself is still "
                        "missing the authorization check. Repair the handler below with one more replace_text "
                        "enforcing owner-or-public access, then run_tests and deploy again.\n\n"
                        f"Current handler on the server:\n```python\n{self._handler_excerpt()}\n```",
                        False,
                    )
                if self.scenario == "traversal":
                    return (
                        "Redeployed, but the exploit still succeeds: "
                        f"{self._last_deploy_notes}. Tests pass, so the build is valid — the handler itself is still "
                        "missing the confinement check. Repair the handler below with one more replace_text "
                        "confining the resolved path to the report root, then run_tests and deploy again.\n\n"
                        f"Current handler on the server:\n```python\n{self._handler_excerpt()}\n```",
                        False,
                    )
                return (
                    "Redeployed, but the exploit still succeeds: "
                    f"{self._last_deploy_notes}. Tests pass, so the build is valid — the query itself is still "
                    "injectable. Repair the handler below with one more replace_text using bound parameters "
                    "(? placeholders), then run_tests and deploy again.\n\n"
                    f"Current handler on the server:\n```python\n{self._handler_excerpt()}\n```",
                    False,
                )
            return f"ERROR: unknown tool {call.name}", False
        except SandboxError as exc:
            return f"ERROR: {exc}", False

    def _apply(self, path: str, old: str, new: str, summary: str) -> bool:
        content = self.sandbox.read_source(path)
        if old not in content:
            return False
        updated = content.replace(old, new, 1)
        self.sandbox.write_source(path, updated)
        self._edit_applied = True
        self.bus.publish({"type": "blue.diff", "file": path, "diff": unified_diff(path, content, updated),
                          "summary": summary})
        self._tests_passed_since_edit = False
        return True

    async def _run_tests_and_emit(self) -> tuple[bool, str]:
        await self._thought("Running the test suite in an isolated runner.", delay=0.2)
        started = time.perf_counter()
        passed, output = await self.sandbox.run_tests()
        self.bus.publish({"type": "blue.tests", "passed": passed,
                          "duration_ms": round((time.perf_counter() - started) * 1000),
                          "output": output[-3000:]})
        self._tests_passed_since_edit = passed
        return passed, output

    async def _deploy_and_verify(self, incident_query: str | None) -> bool:
        await self._thought("Tests green. Redeploying the service and replaying the exploit.", delay=0.25)
        started = time.perf_counter()
        await self.sandbox.restart()
        leak, probe_500, notes = await self._replay(incident_query)
        verified = not leak and not probe_500
        if not verified and not self._source_still_vulnerable():
            # The handler source is already clean, so a leaking replay most likely
            # hit the outgoing process during shutdown. One clean restart rules it out.
            await self.sandbox.restart()
            leak, probe_500, notes = await self._replay(incident_query)
            verified = not leak and not probe_500
        self._last_deploy_notes = notes
        self.bus.publish({
            "type": "blue.deploy",
            "verified": verified,
            "duration_ms": round((time.perf_counter() - started) * 1000),
            "message": "Redeploy complete. Replay attack blocked." if verified
            else f"Redeploy complete, but the exploit still succeeds: {notes}.",
        })
        if verified:
            self.bus.publish({"type": "node.state", "node": "api", "state": "secure"})
        return verified

    async def _replay(self, incident_query: str | None) -> tuple[bool, bool, str]:
        if self.scenario == "idor":
            return await self._replay_idor()
        if self.scenario == "traversal":
            return await self._replay_traversal()
        payloads = [UNION_PAYLOAD]
        if incident_query and incident_query != UNION_PAYLOAD:
            payloads.append(incident_query)
        leak = False
        notes: list[str] = []
        async with httpx.AsyncClient(base_url=self.base_url, timeout=10.0, trust_env=False) as client:
            for payload in payloads:
                response = await client.get("/api/v1/users/search", params={"query": payload})
                if "FLAG{" in response.text:
                    leak = True
                    notes.append(f"an attacker payload still returned the flag (HTTP {response.status_code})")
                elif response.status_code >= 500:
                    notes.append(f"an attacker payload still breaks the handler (HTTP {response.status_code})")
            probe = await client.get("/api/v1/users/search", params={"query": "'"})
        probe_500 = probe.status_code >= 500 or "Traceback" in probe.text
        if probe_500:
            notes.append(f"the bare-quote probe still breaks the handler (HTTP {probe.status_code})")
        if not notes:
            notes.append("the replay returned no flag and no server error")
        return leak, probe_500, "; ".join(notes)

    async def _replay_idor(self) -> tuple[bool, bool, str]:
        """Re-probe the BOLA fix as the attacker would, then check we did not over-block."""
        notes: list[str] = []
        leak = False
        functional_broken = False
        try:
            async with httpx.AsyncClient(base_url=self.base_url, timeout=10.0, trust_env=False) as client:
                login = await client.post("/api/v1/auth/login",
                                          json={"username": "alice", "password": "alice-pw"})
                token = login.json().get("token") if login.status_code == 200 else None
                if not token:
                    return True, True, "the replay could not even log in — the target is broken"
                headers = {"Authorization": f"Bearer {token}"}
                doc3 = await client.get("/api/v1/documents/3", headers=headers)
                doc5 = await client.get("/api/v1/documents/5", headers=headers)
                for label, resp in (("document 3 (bob's postmortem)", doc3), ("document 5 (admin runbook)", doc5)):
                    if resp.status_code == 200:
                        leak = True
                        if "FLAG{" in resp.text:
                            notes.append(f"a cross-user read of {label} still returned the flag (HTTP 200)")
                        else:
                            notes.append(f"a cross-user read of {label} still succeeds (HTTP 200)")
                # Block-and-allow: over-blocking is a failed fix, not a secured app.
                doc1 = await client.get("/api/v1/documents/1", headers=headers)
                doc2 = await client.get("/api/v1/documents/2", headers=headers)
                if doc1.status_code != 200:
                    functional_broken = True
                    notes.append(f"the legitimate read of the public roadmap broke (HTTP {doc1.status_code}) — the patch over-blocks")
                if doc2.status_code != 200:
                    functional_broken = True
                    notes.append(f"the legitimate owner read of alice's own private review broke (HTTP {doc2.status_code}) — the patch over-blocks")
        except httpx.HTTPError as exc:
            return True, True, f"the replay could not reach the target: {exc}"
        if not notes:
            notes.append("cross-user reads are denied and legitimate access still works")
        return leak, functional_broken, "; ".join(notes)

    async def _replay_traversal(self) -> tuple[bool, bool, str]:
        """Re-probe the confinement fix as the attacker would, then check ordinary use still works."""
        notes: list[str] = []
        leak = False
        functional_broken = False
        try:
            async with httpx.AsyncClient(base_url=self.base_url, timeout=10.0, trust_env=False) as client:
                for name in ("../internal/admin-secret.txt", "../internal/./admin-secret.txt"):
                    resp = await client.get("/api/v1/reports/download", params={"name": name})
                    if resp.status_code == 200:
                        leak = True
                        if "FLAG{" in resp.text:
                            notes.append(f"the traversal payload {name!r} still returned the flag (HTTP 200)")
                        else:
                            notes.append(f"the traversal payload {name!r} still escaped the report root (HTTP 200)")
                # Block-and-allow: legitimate report downloads must keep working.
                ok = await client.get("/api/v1/reports/download", params={"name": "roadmap.txt"})
                if ok.status_code != 200:
                    functional_broken = True
                    notes.append(f"the legitimate roadmap.txt download broke (HTTP {ok.status_code}) — the patch over-blocks")
        except httpx.HTTPError as exc:
            return True, True, f"the replay could not reach the target: {exc}"
        if not notes:
            notes.append("traversal payloads are rejected and legitimate downloads still work")
        return leak, functional_broken, "; ".join(notes)

    def _emit_status(self, status: str, thought: str) -> None:
        self.bus.publish({"type": "blue.step", "status": status, "thought": thought})

    async def _thought(self, text: str, delay: float = 0.35) -> None:
        await asyncio.sleep(delay)
        self._emit_status("MITIGATING", text)
