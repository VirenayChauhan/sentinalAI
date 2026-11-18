import asyncio
from typing import Any

HISTORY_LIMIT = 400


class EventBus:
    """Fan-out pub/sub with a capped history so late WebSocket clients can catch up."""

    def __init__(self) -> None:
        self.history: list[dict[str, Any]] = []
        self._subscribers: set[asyncio.Queue] = set()
        self._seq = 0

    def publish(self, event: dict[str, Any]) -> None:
        self._seq += 1
        event = {**event, "id": self._seq}
        self.history.append(event)
        if len(self.history) > HISTORY_LIMIT:
            del self.history[: len(self.history) - HISTORY_LIMIT]
        for queue in list(self._subscribers):
            try:
                queue.put_nowait(event)
            except asyncio.QueueFull:
                pass

    def subscribe(self) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=2000)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self._subscribers.discard(queue)

    def clear(self) -> None:
        self.history.clear()
