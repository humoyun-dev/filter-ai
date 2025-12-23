import math
import time
from typing import Callable, Optional

from fastapi import Depends, HTTPException, Request, status
from redis import Redis

from apps.api.app.core.config import settings

redis_client: Optional[Redis] = None


def get_redis() -> Redis:
    global redis_client
    if redis_client is None:
        redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    return redis_client


def rate_limit_dependency(key_prefix: str) -> Callable:
    async def dependency(request: Request) -> None:
        if settings.queue_mode == "inline" or settings.testing:
            return
        identifier = getattr(request.state, "user_id", None) or request.client.host or "anon"
        minute_bucket = math.floor(time.time() / 60)
        key = f"rate:{identifier}:{key_prefix}:{minute_bucket}"
        r = get_redis()
        current = r.incr(key)
        if current == 1:
            r.expire(key, 60)
        if current > settings.request_rate_limit:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded")

    return dependency
