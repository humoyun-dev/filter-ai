from pathlib import Path
from typing import Optional

from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from apps.api.app.core.config import settings
from apps.api.app.db.pragmas import add_sqlite_pragmas


engine: Optional[AsyncEngine] = None
AsyncSessionLocal: async_sessionmaker[AsyncSession]


def init_engine(database_url: Optional[str] = None) -> None:
    global engine, AsyncSessionLocal
    db_url = database_url or settings.database_url
    url = make_url(db_url)
    is_sqlite = url.get_backend_name() == "sqlite"
    if is_sqlite and url.database:
        db_path = Path(url.database)
        if not db_path.is_absolute():
            db_path = Path.cwd() / db_path
        db_path.parent.mkdir(parents=True, exist_ok=True)

    engine = create_async_engine(str(url), echo=False)
    if is_sqlite:
        add_sqlite_pragmas(engine.sync_engine)
    AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


init_engine()


async def get_session() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session
