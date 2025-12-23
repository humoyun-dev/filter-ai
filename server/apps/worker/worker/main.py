import logging
import os
import sys
from pathlib import Path

import rq
from dotenv import load_dotenv
from redis import Redis

# Load .env from project root BEFORE importing settings
_project_root = Path(__file__).resolve().parents[3]  # server/
_env_path = _project_root / ".env"
if _env_path.exists():
    # Do not override already-set container env vars (compose) with .env defaults.
    load_dotenv(_env_path, override=False)
    print(f"[worker] Loaded .env from {_env_path}", flush=True)
else:
    print(f"[worker] No .env found at {_env_path}", flush=True)

from apps.worker.worker.core.config import settings
from apps.worker.worker.core.logging import setup_logging

logger = logging.getLogger(__name__)


def _log_config_at_startup():
    """Log key config values at worker startup for debugging."""
    api_key_status = "present" if settings.gemini_api_key else "MISSING"
    print(f"[worker] Config: LLM_MODE={settings.llm_mode}", flush=True)
    print(f"[worker] Config: LLM_PROVIDER={settings.llm_provider}", flush=True)
    print(f"[worker] Config: GEMINI_MODEL={settings.gemini_model}", flush=True)
    print(f"[worker] Config: GEMINI_API_KEY={api_key_status}", flush=True)
    print(f"[worker] Config: AI_COACHING_ENABLED={settings.ai_coaching_enabled}", flush=True)
    print(f"[worker] DB_URL={settings.database_url}", flush=True)
    print(f"[worker] Config: ML_MODE={settings.ml_mode}", flush=True)


def _choose_worker_class() -> type[rq.Worker]:
    """Select worker class based on platform/env to avoid macOS fork crashes."""
    env_override = os.getenv("RQ_WORKER_CLASS", "").lower().strip()
    if env_override == "simple":
        return rq.SimpleWorker
    if env_override == "fork":
        return rq.Worker

    if sys.platform == "darwin":
        # Avoid Objective-C fork safety crashes on macOS by default
        return rq.SimpleWorker

    return rq.Worker


def main() -> None:
    setup_logging(settings.log_level)
    _log_config_at_startup()
    
    redis_conn = Redis.from_url(settings.redis_url)
    queue = rq.Queue("default", connection=redis_conn)

    worker_cls = _choose_worker_class()
    print(f"[worker] starting {worker_cls.__name__} (platform={sys.platform})", flush=True)

    worker = worker_cls([queue], connection=redis_conn)
    worker.work(with_scheduler=False)


if __name__ == "__main__":
    main()
