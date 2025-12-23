from pathlib import Path
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from apps.api.app.core.config import settings
from apps.api.app.core.logging import setup_logging
from apps.api.app.core.middleware import RequestContextMiddleware
from apps.api.app.core.errors import http_exception_handler
from apps.api.app.modules.auth.router import router as auth_router
from apps.api.app.modules.ideas.router import router as ideas_router
from apps.api.app.modules.pitch_training.router import router as pitch_router
from apps.api.app.modules.vc_directory.router import router as vc_router
from apps.api.app.modules.admin.router import router as admin_router
from apps.api.app.modules.matching.router import router as matching_router
from apps.api.app.db.session import get_session


def create_app() -> FastAPI:
    setup_logging(settings.log_level)
    storage_root = Path(settings.local_storage_path).expanduser()
    storage_root.mkdir(parents=True, exist_ok=True)
    print(f"[api] DATABASE_URL={settings.database_url}")
    app = FastAPI(title="FilterAI API", version="0.1.0")
    app.add_middleware(RequestContextMiddleware)
    app.add_exception_handler(Exception, http_exception_handler)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health(session: AsyncSession = Depends(get_session)):
        """Comprehensive health check for DB, Redis, and storage."""
        checks = {
            "status": "ok",
            "ai_critique_mode": settings.ai_critique_mode,
            "db": "unknown",
            "redis": "unknown",
            "storage": "unknown",
        }
        
        # Check database
        try:
            await session.execute(text("SELECT 1"))
            checks["db"] = "ok"
        except Exception as e:
            checks["db"] = f"error: {str(e)[:100]}"
            checks["status"] = "degraded"
        
        # Check Redis
        try:
            from apps.api.app.integrations.queue.client import get_queue
            queue = get_queue()
            # RQ queue connection check
            if hasattr(queue, 'connection'):
                queue.connection.ping()
            checks["redis"] = "ok"
        except Exception as e:
            checks["redis"] = f"error: {str(e)[:100]}"
            checks["status"] = "degraded"
        
        # Check storage path
        storage_path = Path(settings.local_storage_path)
        if storage_path.exists() and storage_path.is_dir():
            # Check if writable
            try:
                test_file = storage_path / ".health_check"
                test_file.write_text("ok")
                test_file.unlink()
                checks["storage"] = "ok"
            except Exception as e:
                checks["storage"] = f"not_writable: {str(e)[:50]}"
                checks["status"] = "degraded"
        else:
            checks["storage"] = "path_not_found"
            checks["status"] = "degraded"
        
        return checks

    app.include_router(auth_router)
    app.include_router(ideas_router)
    app.include_router(matching_router)
    app.include_router(pitch_router)
    app.include_router(vc_router)
    app.include_router(admin_router)

    return app


app = create_app()
