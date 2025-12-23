import os

import pytest
import rq
from redis import Redis
from rq import SimpleWorker


def _add_one(x: int) -> int:
    return x + 1


@pytest.mark.e2e
def test_rq_worker_processes_job(monkeypatch):
    if os.environ.get("RUN_E2E") != "1":
        pytest.skip("RUN_E2E not enabled")

    redis_url = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
    conn = Redis.from_url(redis_url)
    try:
        conn.ping()
    except Exception:
        pytest.skip("Redis not reachable")

    queue = rq.Queue("default", connection=conn)
    queue.empty()
    job = queue.enqueue(_add_one, 1)
    worker = SimpleWorker([queue], connection=conn)
    worker.work(burst=True, with_scheduler=False)
    refreshed = queue.fetch_job(job.id)
    assert refreshed is not None
    assert refreshed.result == 2
