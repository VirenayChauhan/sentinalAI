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

    def __init__(self) -> None:
        # Unauthorized reads of private documents seen by this match. The target
        # attaches DLP-style labels to document access lines (owner, visibility,
        # reader), so one stray read scores below threshold and a second one —
        # i.e. the systematic enumeration this mock is built around — confirms BOLA.
        self._unauth_private_reads = 0
        # Report downloads whose name escapes the report root. The target labels
        # each download line, so a single ../ probe scores below threshold and
        # the systematic traversal this mock demonstrates crosses it.
        self._traversal_reads = 0

    def score(self, log: dict) -> tuple[float, list[str]]:
        reasons: list[str] = []
        score = 0.0
        status = int(log.get("status") or 0)
        query = unquote_plus(str(log.get("query") or ""))
        path = str(log.get("path") or "")

        if log.get("event") == "report.download":
            name = unquote_plus(str(log.get("name") or ""))
            if ".." in name:
                self._traversal_reads += 1
                reasons.append(f"path traversal outside report root: {name[:160]}")
                # Unambiguous on its own: no legitimate report name contains ../, so a
                # single attempt confirms the pattern (unlike a stray private read,
                # which corroborates over two sightings).
                score += 0.75 if self._traversal_reads == 1 else 0.25
                return min(score, 1.0), reasons
            return 0.0, []

        if log.get("event") == "document.access":
            visibility = str(log.get("visibility") or "")
            owner = log.get("owner_id")
            reader = log.get("user_id")
            if visibility == "private" and reader is not None and owner is not None and reader != owner:
                self._unauth_private_reads += 1
                reasons.append(
                    f"unauthorized read of private document {log.get('doc_id')} "
                    f"(owner {owner}, reader {reader})"
                )
                score += 0.45 * self._unauth_private_reads
                return min(score, 1.0), reasons
            return 0.0, []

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
