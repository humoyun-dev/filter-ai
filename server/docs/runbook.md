# Runbook

## Local development
- Create `.env` from `.env.example`.
- `python -m venv .venv && source .venv/bin/activate`
- `pip install -e ".[dev]"`.
- Initialize DB: `alembic upgrade head`.
- Run API: `uvicorn apps.api.app.main:app --reload`.
- Run worker: `python -m apps.worker.worker.main`.
  - macOS: defaults to `rq.SimpleWorker` to avoid Objective-C fork crashes; set `RQ_WORKER_CLASS=fork` to force fork workers (not recommended) or use Docker/Linux.
  - Optional workaround (not recommended): `OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES` before starting a fork worker.
- AI critique: default `AI_CRITIQUE_MODE=strict` (no praise, critique-only). Validation plan uses 7-day schedule by design.
- Pitch analysis deps: ffmpeg, opencv-python (or opencv-python-headless), and faster-whisper/whisper are required when `ml_mode` is not `stub`. On macOS, install with `brew install ffmpeg` and `pip install opencv-python-headless faster-whisper`. If deps are missing, analysis fails with `ANALYSIS_DEPENDENCY_MISSING`.
- Pitch transcription: we gate on audio loudness; if mean volume < ~-35 dB or duration <3s, job fails with `AUDIO_TOO_QUIET`. If transcription is empty but video analysis succeeds, status becomes `done_partial` with warnings in the result payload and WPM left null.
- Pitch analysis deps: ffmpeg, opencv, faster-whisper (or set `ML_MODE=stub` in dev). If missing, jobs fail with `ANALYSIS_DEPENDENCY_MISSING`.

## Operations
- Health: `GET /health`.
- Auth: `AUTH_MODE=dev` for local/testing, `AUTH_MODE=clerk` with JWKS for production.
- Queue: RQ on Redis (`REDIS_URL`). `QUEUE_MODE=inline` for tests.
- Storage: `/data/uploads` volume, only `pitch/` prefix accepted.
- DB file: `/data/db/filterai.db` (WAL enforced).

## Assumptions
- In `ML_MODE=lite`, ffmpeg/ffprobe/Whisper/MediaPipe may be unavailable; the worker falls back to deterministic lightweight stubs while keeping the schema and status transitions.
- Tests run with `QUEUE_MODE=inline` (no Redis dependency) and dev auth.
- Test DBs are created via SQLAlchemy metadata during fixtures (migrations not required for the test suite).
- Default tests stub ML/ffmpeg; optional ffmpeg/Redis runs are gated behind markers/env (`requires_ffmpeg`, `RUN_E2E=1`).
- Local storage and DB paths are writable on host; docker-compose binds `./local-data/*`.
- Gemini real calls are optional; default mode is stub unless `LLM_MODE=real` with `GEMINI_API_KEY` is provided.
