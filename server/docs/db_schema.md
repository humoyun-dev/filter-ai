# Database Schema (SQLite)

## SQLite path
- `/data/db/filterai.db` (WAL mode, `busy_timeout` from env).

## Tables
- `users` – `id`, `clerk_user_id` (unique), `email`, `role`, timestamps.
- `ideas` – `id`, `user_id`, `title`, `payload_json`, `sector_label`, `stage`, `geo`, `status`, timestamps, `deleted_at`.
- `scores` – `id`, `idea_id`, `model_version`, `prompt_hash`, `scores_json`, `overall`, `created_at`.
- `vc_firms` – `id`, `name`, `thesis`, `sectors`, `stages`, `geos`, `ticket_min`, `ticket_max`, `url`, timestamps.
- `matches` – `id`, `idea_id`, `vc_id`, `match_score`, `reasons_json`, `created_at` (unique `idea_id` + `vc_id`).
- `pitch_sessions` – `id`, `user_id`, `title`, `storage_key`, `content_type`, `duration_sec`, `status`, timestamps.
- `analysis_jobs` – `id`, `entity_type`, `entity_id`, `job_type`, `idempotency_key` (unique), `status`, `error`, `attempts`, `started_at`, `finished_at`, timestamps.
- `pitch_results` – `id`, `pitch_session_id` (unique FK), `metrics_json`, `scores_json`, `tips_json`, `created_at`.
- `audit_logs` – `id`, `actor_user_id`, `action`, `entity`, `entity_id`, `meta_json`, `created_at`.

## Relationships
- `users` 1:N `ideas`, `pitch_sessions`.
- `ideas` 1:N `scores`, `matches`, `analysis_jobs`.
- `vc_firms` 1:N `matches`.
- `pitch_sessions` 1:1 `pitch_results`, 1:N `analysis_jobs`.

## Migrations
- Alembic `alembic/versions/0001_initial.py` creates full schema.
- Run with `alembic upgrade head`.
