# FilterAI Backend (FastAPI + RQ + SQLite)

Local-first backend implementing idea scoring, VC matching, and pitch training with local storage.

## Quickstart (macOS/local)
1. `python -m venv .venv && source .venv/bin/activate`
2. `pip install -e ".[dev]"`
3. Copy `.env.example` → `.env` and adjust values (set `AUTH_MODE=dev`, `LLM_MODE=stub`, `ML_MODE=lite` for local).
4. Run migrations: `alembic upgrade head`
5. Start API: `uvicorn apps.api.app.main:app --host 0.0.0.0 --port 8000`
6. Start worker (new shell): `python -m apps.worker.worker.main`

## Docker Compose
- From repo root: `docker compose up --build`
- Services: `api` (FastAPI), `worker` (RQ), `redis`, `web` (Next.js)
- Volumes: `./server/data` → `/app/data`, `./server/storage` → `/app/storage`

## Environment
See `.env.example` for full list: auth (Clerk/dev), DB (`DATABASE_URL=sqlite+aiosqlite:////app/data/db/filterai.db`), Redis/RQ, Gemini (`LLM_MODE=stub|real`), storage, pitch constraints (`MAX_UPLOAD_MB`, `MAX_VIDEO_SECONDS`), rate limits.

## Migrations
- Alembic config: `alembic.ini` (`script_location = alembic`) with templates in `./alembic`.
- Create new migration: `alembic revision --autogenerate -m "message"`
- Apply latest: `alembic upgrade head`
- Downgrade one step: `alembic downgrade -1`
- Reset local SQLite (dev): `rm -f data/db/filterai.db && alembic upgrade head`

## Testing
- Install dev extras: `pip install -e ".[dev]"`
- Default suite (stub LLM/ML, inline queue, temp sqlite + uploads): `pytest`
- Run only fast unit tests: `pytest -m "unit"`
- Run integration paths: `pytest -m "integration"`
- Optional Redis e2e: `RUN_E2E=1 REDIS_URL=redis://localhost:6379/0 pytest -m "e2e"`
- Optional ffmpeg checks (if installed): `pytest -m "requires_ffmpeg"`
Tests run in dev mode with inline queue and lite ML stubs.

## Project layout
- `apps/api/app` – FastAPI app, routes, auth, storage, queue client.
- `apps/worker/worker` – RQ worker, jobs (idea scoring, matching, pitch analysis), ML stubs.
- `apps/shared` – reserved for shared helpers.
- `alembic/` – migrations.
- `docs/` – architecture, API, DB schema, ML pipeline, runbook.

## Pitch Training flow
1. `POST /pitch-sessions`
2. `POST /pitch-sessions/{id}/upload-url`
3. `PUT /storage/upload/pitch/<id>/raw.mp4` (atomic write, size/type checks)
4. `POST /pitch-sessions/{id}/start-analysis` (enqueues RQ job)
5. `GET /pitch-sessions/{id}/result` for metrics, scores, highlights, tips

## Idea scoring flow
1. `POST /ideas`
2. `POST /ideas/{id}/score` (enqueues Gemini/stub scoring)
3. `GET /ideas/{id}/score` for latest score + job status

## Notes
- Auth: `AUTH_MODE=dev` auto-creates dummy user; `AUTH_MODE=clerk` validates JWKS.
- Storage: local only, prefix `pitch/`, WAL SQLite at `/data/db/filterai.db`.
- Queue: RQ + Redis by default; `QUEUE_MODE=inline` for tests/dev without Redis.
