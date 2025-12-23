import threading
import uuid
from typing import Any, Callable

import rq
from redis import Redis

from apps.api.app.core.config import settings


class InlineJob:
    def __init__(self, result: Any):
        self.id = str(uuid.uuid4())
        self.result = result
        self._status = "finished"

    @property
    def status(self) -> str:
        return self._status


class InlineQueue:
    def enqueue(self, func: Callable, *args, **kwargs) -> InlineJob:  # type: ignore[override]
        result_box: dict[str, Any] = {}

        def _runner() -> None:
            result_box["result"] = func(*args, **kwargs)

        t = threading.Thread(target=_runner)
        t.start()
        t.join()
        return InlineJob(result=result_box.get("result"))


_redis_conn: Redis | None = None
_queue: rq.Queue | InlineQueue | None = None


def get_connection() -> Redis:
    global _redis_conn
    if _redis_conn is None:
        _redis_conn = Redis.from_url(settings.redis_url)
    return _redis_conn


def get_queue() -> rq.Queue | InlineQueue:
    global _queue
    if _queue is not None:
        return _queue
    if settings.queue_mode == "inline":
        _queue = InlineQueue()
        return _queue
    conn = get_connection()
    _queue = rq.Queue("default", connection=conn)
    return _queue
