# API Overview

## Auth
- `GET /me` – returns current user (Clerk JWT or dev bypass).
- Headers: `Authorization: Bearer <JWT>` unless `AUTH_MODE=dev`.

## Health
- `GET /health` → `{ "status": "ok" }`

## Ideas
- `POST /ideas` – create idea `{ title, payload, stage?, geo? }`.
- `GET /ideas` – paginated list (owner only).
- `GET /ideas/{id}` – idea + latest score + matches.
- `PATCH /ideas/{id}` – partial update.
- `DELETE /ideas/{id}` – soft delete.
- `POST /ideas/{id}/score` – enqueue idea scoring job (idempotent).
- `GET /ideas/{id}/score` – job status + latest score.

## VC Directory / Matching
- `GET /vcs` – list/filter VC firms.
- `POST /admin/vcs`, `PATCH /admin/vcs/{id}`, `DELETE /admin/vcs/{id}` – admin only.
- `GET /ideas/{id}/matches` – latest matches.
- `POST /ideas/{id}/matches/refresh` – enqueue matching job.

## Pitch Training
- `POST /pitch-sessions` – create session, returns storage key.
- `POST /pitch-sessions/{id}/upload-url` – returns local PUT URL + headers.
- `PUT /storage/upload/{object_key}` – upload bytes (mp4/webm/mov, atomic write).
- `POST /pitch-sessions/{id}/start-analysis` – enqueue pitch analysis (idempotent).
- `GET /pitch-sessions/{id}` – session status.
- `GET /pitch-sessions/{id}/result` – `{status, metrics, scores, highlights, tips}`.

## Admin
- `GET /admin/jobs?status=&limit=&offset=` – job list.
- `GET /admin/audit-logs` – audit records (placeholder).

## Error format
```json
{
  "error": { "code": "STRING_CODE", "message": "Human readable", "details": {} },
  "request_id": "req_..."
}
```

## Rate limiting
- Default `REQUEST_RATE_LIMIT` per minute per user/IP.
- Applied to scoring enqueue, pitch start-analysis, and uploads (can be disabled in tests via `QUEUE_MODE=inline`).
