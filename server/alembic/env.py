import asyncio
import os
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[1]
ENV_PATH = BASE_DIR / ".env"
if ENV_PATH.exists():
    load_dotenv(ENV_PATH)

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Import models and Base
from apps.api.app.db.base import Base  # noqa: E402
from apps.api.app.db import models  # noqa: F401,E402
from apps.api.app.core.config import settings  # noqa: E402

target_metadata = Base.metadata


def _get_url() -> str:
    env_url = os.getenv("DATABASE_URL")
    cfg_url = config.get_main_option("sqlalchemy.url")
    url = env_url or cfg_url
    if url.startswith("sqlite"):
        # normalize relative sqlite paths to absolute under repo .local
        repo_root = Path(__file__).resolve().parents[2]
        suffix = url.split("///", 1)[1] if "///" in url else ""
        db_path = Path(suffix) if suffix else repo_root / ".local" / "filterai.db"
        if not db_path.is_absolute():
            db_path = repo_root / db_path
        db_path.parent.mkdir(parents=True, exist_ok=True)
        prefix = "sqlite+aiosqlite:///" if "+aiosqlite" in url else "sqlite:///"
        fixed = f"{prefix}{db_path}"
        if fixed != url:
            print(f"[alembic] Normalized sqlite URL: {fixed}")
        url = fixed
    return url


def run_migrations_offline() -> None:
    url = _get_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        render_as_batch=True if url.startswith("sqlite") else False,
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    url = _get_url()
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,
        render_as_batch=True if url.startswith("sqlite") else False,
    )

    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    configuration = config.get_section(config.config_ini_section) or {}
    configuration["sqlalchemy.url"] = _get_url()

    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
