import difflib
import re
from urllib.parse import parse_qs, unquote_plus

INJECTION_MARKERS = re.compile(
    r"(\'|--|/\*|union\s+select|or\s+1\s*=\s*1|sleep\s*\(|exec\s*\(|\.\./)",
    re.IGNORECASE,
)


class AnomalyDetector:
    """Rule-based scorer over access-log lines. Cheap, deterministic first line of defense."""

    threshold = 0.7

    def score(self, log: dict) -> tuple[float, list[str]]:
        reasons: list[str] = []
        score = 0.0
        status = int(log.get("status") or 0)
        query = unquote_plus(str(log.get("query") or ""))
        path = str(log.get("path") or "")

        if status >= 500:
            score += 0.45
            reasons.append(f"{status} on {path}")
        if INJECTION_MARKERS.search(query):
            score += 0.45
            reasons.append(f"injection markers in query: {query[:160]}")
        if "flag" in query.lower() and status == 200:
            score += 0.30
            reasons.append("attempted read of flags table")
        return min(score, 1.0), reasons


def decode_log_query(raw: str | None) -> str | None:
    if not raw:
        return None
    values = parse_qs(raw, keep_blank_values=True).get("query")
    return values[0] if values else unquote_plus(raw)


def unified_diff(path: str, before: str, after: str) -> str:
    return "".join(
        difflib.unified_diff(
            before.splitlines(keepends=True),
            after.splitlines(keepends=True),
            fromfile=f"a/{path}",
            tofile=f"b/{path}",
        )
    )
