# FilterAI Backend Architecture (Local-first MVP)

**Stack:** Python 3.11+ • FastAPI • Clerk Auth • SQLite • Local Storage • Redis + RQ • ML (FFmpeg + Whisper + MediaPipe) • **Gemini API (Gemini 2.5 Flash)**

> **Source of Truth:** This document defines the canonical MVP architecture. All code MUST conform to this spec.

---

## Assumptions

These defaults are chosen for rapid local development; change via `.env` for production:

| Assumption | Default                                        | Override                           |
| ---------- | ---------------------------------------------- | ---------------------------------- |
| Database   | SQLite at absolute path `/data/db/filterai.db` | `DATABASE_URL`                     |
| Storage    | Local filesystem at `/data/uploads`            | `LOCAL_STORAGE_PATH`               |
| Queue      | RQ with SimpleWorker on macOS                  | `QUEUE_MODE`                       |
| LLM        | Stub mode (no API calls)                       | `LLM_MODE=real` + `GEMINI_API_KEY` |
| ML         | Lite mode (faster-whisper tiny)                | `ML_MODE=full`                     |
| Auth       | Dev bypass (no JWT)                            | `AUTH_MODE=clerk`                  |
| Critique   | Strict (no praise)                             | `AI_CRITIQUE_MODE=normal`          |

---

## 1) System Architecture Overview

```mermaid
flowchart TB
    subgraph Client
        WEB[Next.js Frontend]
    end

    subgraph Backend["FastAPI Backend"]
        API[API Service<br/>:8000]
        WORKER[RQ Worker]
    end

    subgraph Storage
        DB[(SQLite<br/>/data/db/filterai.db)]
        FS[(Local Storage<br/>/data/uploads)]
        REDIS[(Redis<br/>:6379)]
    end

    subgraph External
        CLERK[Clerk Auth]
        GEMINI[Gemini API<br/>gemini-2.5-flash]
    end

    WEB -->|Bearer JWT| API
    WEB -->|PUT video| API
    API --> DB
    API -->|enqueue| REDIS
    WORKER -->|consume| REDIS
    WORKER --> DB
    WORKER --> FS
    WORKER -->|LLM call| GEMINI
    API -->|verify JWT| CLERK
    API --> FS
```

### Component Responsibilities

| Component    | Responsibilities                                                                 |
| ------------ | -------------------------------------------------------------------------------- |
| **API**      | Auth, CRUD, job enqueue, status/result endpoints. NEVER calls Gemini or runs ML. |
| **Worker**   | Consumes jobs, runs ML pipeline, calls Gemini, writes results to DB/FS           |
| **SQLite**   | Persistent storage with WAL mode. Single-writer; use `busy_timeout`              |
| **Redis+RQ** | Job queue. macOS uses SimpleWorker; Linux uses fork worker                       |
| **Local FS** | Video uploads + artifacts at `/data/uploads`                                     |
| **Gemini**   | Idea scoring + optional pitch coaching (critique-first mode)                     |

---

## 2) Idea Scoring Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as FastAPI
    participant Q as Redis/RQ
    participant W as Worker
    participant G as Gemini API
    participant DB as SQLite

    C->>API: POST /ideas (payload)
    API->>DB: Insert idea (status=pending)
    API-->>C: 201 {id, status}

    C->>API: POST /ideas/{id}/score
    API->>DB: Create analysis_job (queued)
    API->>Q: enqueue scoring_job
    API-->>C: 202 {job_id, status=queued}

    W->>Q: consume job
    W->>DB: Update job (running)
    W->>G: generate_content(idea_payload, schema)
    G-->>W: JSON response

    alt Valid JSON
        W->>W: Validate with Pydantic
        W->>W: Guard: check critique constraints
        W->>DB: Save score, update status=done
    else Truncated/Invalid
        W->>G: Repair prompt (once)
        alt Repair succeeds
            W->>DB: Save score, status=done
        else Repair fails
            W->>DB: status=failed, error=LLM_SCHEMA_INVALID
        end
    end

    C->>API: GET /ideas/{id}
    API->>DB: Fetch idea + latest score
    API-->>C: 200 {idea, scores}
```

---

## 3) Pitch Training Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as FastAPI
    participant FS as Local Storage
    participant Q as Redis/RQ
    participant W as Worker
    participant DB as SQLite

    C->>API: POST /pitch-sessions
    API->>DB: Insert session (status=created)
    API-->>C: 201 {id, storage_key}

    C->>API: POST /pitch-sessions/{id}/upload-url
    API-->>C: 200 {upload_url, method=PUT}

    C->>API: PUT /storage/upload/{key} (video bytes)
    API->>FS: Write file atomically
    API->>DB: status=uploaded, run precheck
    API-->>C: 201 {bytes_written}

    C->>API: POST /pitch-sessions/{id}/start-analysis

    alt status=created
        API-->>C: 409 video_not_uploaded
    else status=uploaded
        API->>DB: Create job (queued)
        API->>Q: enqueue pitch_analysis_job
        API-->>C: 202 {job_id, status=queued}
    else status=queued/running
        API-->>C: 202 {job_id, status} (idempotent)
    else status=done/done_partial
        API-->>C: 200 {status, result_id}
    else status=failed
        alt force=true
            API->>DB: Reset job, re-enqueue
            API-->>C: 202 {job_id, status=queued}
        else force=false
            API-->>C: 409 already_failed_use_force
        end
    end

    W->>Q: consume job
    W->>DB: status=running, progress=0
    W->>FS: Read video

    Note over W: Stage 1: open_video
    W->>W: ffprobe duration
    W->>DB: progress=10, stage=open_video

    Note over W: Stage 2: extract_audio
    W->>W: ffmpeg → wav 16k mono + loudnorm
    W->>DB: progress=25, stage=extract_audio

    Note over W: Stage 3: volume_check
    W->>W: volumedetect → mean_db, max_db
    W->>DB: progress=30, stage=volume_check

    Note over W: Stage 4: transcribe
    W->>W: faster-whisper + VAD
    W->>DB: progress=50, stage=transcribe

    Note over W: Stage 5: compute_metrics
    W->>W: WPM, filler ratio
    W->>DB: progress=60, stage=compute_metrics

    Note over W: Stage 6: video_metrics
    W->>W: face detection, movement
    W->>DB: progress=75, stage=video_metrics

    Note over W: Stage 7: coaching (optional)
    W->>W: Build tips from metrics
    W->>DB: progress=90, stage=coaching

    Note over W: Stage 8: persist_result
    W->>DB: Save result, status=done/done_partial
    W->>DB: progress=100, stage=complete

    C->>API: GET /pitch-sessions/{id}/result
    API->>DB: Fetch session + result
    API-->>C: 200 {status, metrics, scores, tips, warnings}
```

---

## 4) Session State Machine

### 4.1 pitch_sessions.status

```mermaid
stateDiagram-v2
    [*] --> created: POST /pitch-sessions
    created --> uploaded: PUT video
    created --> failed: precheck fails
    uploaded --> queued: POST start-analysis
    queued --> running: worker starts
    running --> done: success (no warnings)
    running --> done_partial: success with warnings
    running --> failed: error
    failed --> queued: POST start-analysis?force=1
    done --> done: (terminal)
    done_partial --> queued: POST start-analysis?force=1
```

### 4.2 analysis_jobs.status

```mermaid
stateDiagram-v2
    [*] --> queued: job created
    queued --> running: worker consumes
    running --> done: success
    running --> failed: error
    failed --> queued: force retry resets
```

---

## 5) Error and Retry Flows

```mermaid
flowchart TD
    subgraph "Idea Scoring Errors"
        A1[Gemini returns MAX_TOKENS] --> A2{JSON valid?}
        A2 -->|No| A3[Try bracket repair]
        A3 --> A4{Repaired?}
        A4 -->|No| A5[Call repair prompt]
        A5 --> A6{Valid JSON?}
        A6 -->|No| A7[FAIL: LLM_SCHEMA_INVALID]
        A6 -->|Yes| A8[Validate schema]
        A4 -->|Yes| A8
        A2 -->|Yes| A8
        A8 --> A9{Schema valid?}
        A9 -->|No| A7
        A9 -->|Yes| A10[Guard: check critique]
        A10 --> A11{Praise detected?}
        A11 -->|Yes| A12[Retry with stricter prompt]
        A12 --> A13{Still praise?}
        A13 -->|Yes| A14[FAIL: LLM_OUTPUT_NON_COMPLIANT]
        A13 -->|No| A15[SUCCESS]
        A11 -->|No| A15
    end

    subgraph "Pitch Analysis Errors"
        B1[Stage fails] --> B2{Which stage?}
        B2 -->|open_video| B3[FAIL: VIDEO_NOT_FOUND]
        B2 -->|extract_audio| B4[FAIL: AUDIO_EXTRACT_FAILED]
        B2 -->|transcribe| B5{Video metrics OK?}
        B5 -->|Yes| B6[WARN: TRANSCRIPTION_EMPTY, status=done_partial]
        B5 -->|No| B7[FAIL: ANALYSIS_INCOMPLETE]
        B2 -->|video_metrics| B8{Transcript OK?}
        B8 -->|Yes| B9[WARN: VIDEO_DECODE_FAILED, status=done_partial]
        B8 -->|No| B7
    end
```

---

## 6) Database Schema Summary

### Tables

| Table            | Purpose          | Key Fields                                                                            |
| ---------------- | ---------------- | ------------------------------------------------------------------------------------- |
| `users`          | User accounts    | `clerk_user_id` (unique), `role`                                                      |
| `ideas`          | Startup ideas    | `user_id`, `payload_json`, `status`                                                   |
| `scores`         | Idea scores      | `idea_id`, `scores_json`, `overall`                                                   |
| `pitch_sessions` | Video sessions   | `user_id`, `storage_key`, `status`, `progress_percent`, `current_stage`, `error_code` |
| `analysis_jobs`  | Background jobs  | `entity_id`, `idempotency_key` (unique), `status`, `error`, `attempts`                |
| `pitch_results`  | Analysis results | `pitch_session_id` (unique), `metrics_json`, `scores_json`, `tips_json`               |
| `vc_firms`       | VC directory     | `sectors`, `stages`, `geos`, `ticket_min/max`                                         |
| `matches`        | Idea-VC matches  | `idea_id`, `vc_id`, `match_score`                                                     |

### Session Fields (Extended)

```sql
pitch_sessions:
  id, user_id, title, storage_key, content_type,
  duration_sec, status, progress_percent (0-100),
  current_stage (string), error_code, error_message,
  started_at, completed_at, created_at, updated_at
```

---

## 7) API Endpoints

### 7.1 Health Check

```
GET /health
Response 200:
{
  "status": "ok",
  "db_path": "/data/db/filterai.db",
  "storage_root": "/data/uploads",
  "worker_mode": "simple",
  "ai_mode": "stub",
  "critique_mode": "strict"
}
```

### 7.2 Ideas

```
POST /ideas
Request: { "title": "...", "problem": "...", ... }
Response 201: { "id": "uuid", "status": "pending" }

POST /ideas/{id}/score
Response 202: { "job_id": "uuid", "status": "queued" }

GET /ideas/{id}
Response 200: { "id": "...", "scores": [...], "status": "done" }
```

### 7.3 Pitch Sessions

```
POST /pitch-sessions
Request: { "title": "Pitch #1", "content_type": "video/mp4" }
Response 201: { "id": "uuid", "storage_key": "pitch/<id>/raw.mp4", "status": "created" }

POST /pitch-sessions/{id}/upload-url
Response 200: { "upload_url": "http://.../storage/upload/pitch/<id>/raw.mp4", "method": "PUT" }

PUT /storage/upload/{object_key}
Body: <video bytes>
Response 201: { "object_key": "...", "bytes_written": 12345 }

POST /pitch-sessions/{id}/start-analysis?force=0|1
Response 202: { "session_id": "...", "job_id": "...", "status": "queued" }
Response 409: { "detail": "video_not_uploaded" | "already_failed_use_force" }
Response 200: { "status": "done", "result_id": "..." }

GET /pitch-sessions/{id}
Response 200: { "id": "...", "status": "...", "progress_percent": 50, "current_stage": "transcribe" }

GET /pitch-sessions/{id}/result
Response 200: {
  "status": "done_partial",
  "metrics": { "words_per_minute": 145, ... },
  "scores": { "overall_pitch_score": 7.2, ... },
  "tips": ["..."],
  "warnings": [{ "code": "AUDIO_TOO_QUIET", "message": "..." }]
}
```

---

## 8) Background Jobs

| Job                  | Input                        | Output                         | Timeout |
| -------------------- | ---------------------------- | ------------------------------ | ------- |
| `scoring_job`        | `idea_id`, `job_id`          | Score in DB                    | 90s     |
| `pitch_analysis_job` | `pitch_session_id`, `job_id` | Result in DB + artifacts in FS | 300s    |
| `matching_job`       | `idea_id`, `job_id`          | Matches in DB                  | 60s     |

---

## 9) Configuration Reference

### Required Environment Variables

```env
# Auth (Clerk)
AUTH_MODE=clerk|dev
CLERK_JWKS_URL=https://.../.well-known/jwks.json
CLERK_ISSUER=https://clerk.example.com

# Database (SQLite - use absolute path!)
DATABASE_URL=sqlite+aiosqlite:////data/db/filterai.db

# Redis/Queue
REDIS_URL=redis://localhost:6379/0

# LLM (Gemini)
LLM_MODE=stub|real
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_MAX_OUTPUT_TOKENS=4096
GEMINI_TIMEOUT_S=90

# Storage (use absolute path!)
LOCAL_STORAGE_PATH=/data/uploads
PUBLIC_BASE_URL=http://localhost:8000

# Critique Mode
AI_CRITIQUE_MODE=strict|normal
```

### Sensible Defaults

| Variable                   | Default | Notes                          |
| -------------------------- | ------- | ------------------------------ |
| `GEMINI_MAX_OUTPUT_TOKENS` | 4096    | Increase to 6144 for repair    |
| `GEMINI_TEMPERATURE`       | 0.1     | Low for deterministic output   |
| `MAX_VIDEO_SECONDS`        | 420     | 7 minutes max                  |
| `MAX_UPLOAD_MB`            | 200     |                                |
| `FRAME_FPS`                | 12      | For video analysis             |
| `WHISPER_MODEL_PRIMARY`    | tiny    | Use `base` for better accuracy |

---

## 10) Operational Runbook

### Start Services

```bash
# Terminal 1: Redis
redis-server

# Terminal 2: API
cd server
source .venv/bin/activate
export DATABASE_URL="sqlite+aiosqlite:////absolute/path/data/db/filterai.db"
export LOCAL_STORAGE_PATH="/absolute/path/data/uploads"
uvicorn apps.api.app.main:app --reload --port 8000

# Terminal 3: Worker
cd server
source .venv/bin/activate
export DATABASE_URL="sqlite+aiosqlite:////absolute/path/data/db/filterai.db"
export LOCAL_STORAGE_PATH="/absolute/path/data/uploads"
python -m apps.worker.worker.main

# Terminal 4: Frontend
cd web
pnpm dev
```

### Manual Test Checklist

1. **Create pitch session**: POST `/pitch-sessions` → verify status=created
2. **Get upload URL**: POST `/pitch-sessions/{id}/upload-url` → verify URL format
3. **Upload video**: PUT video bytes → verify status=uploaded
4. **Start analysis**: POST `/pitch-sessions/{id}/start-analysis` → verify 202 + status=queued
5. **Poll status**: GET `/pitch-sessions/{id}` → watch progress_percent increase
6. **Get result**: GET `/pitch-sessions/{id}/result` → verify scores + warnings
7. **Test retry**: If failed, POST `?force=1` → verify re-enqueue

### Troubleshooting

| Issue                   | Check                                         |
| ----------------------- | --------------------------------------------- |
| "DB file not found"     | Use absolute path in `DATABASE_URL`           |
| "Storage path mismatch" | Use absolute path in `LOCAL_STORAGE_PATH`     |
| "Worker not processing" | Check Redis connection, SimpleWorker on macOS |
| "Gemini timeout"        | Increase `GEMINI_TIMEOUT_S`, check API key    |
| "Truncated JSON"        | Increase `GEMINI_MAX_OUTPUT_TOKENS`           |

---

## 11) Strict Critique-First Policy

FilterAI enforces "critique-first" AI outputs at three layers:

### Layer 1: System Prompt

```
You are an uncompromising venture investor.
NO praise words (great, awesome, excellent, zo'r, ajoyib).
Only identify weaknesses, risks, and fixes.
Be blunt. Never soften the message.
```

### Layer 2: Schema Constraints

- `top_weaknesses`: min 5, max 7 items
- `funding_killers`: min 3, max 5 items
- `validation_plan_7d`: exactly 7 days
- Each string: max 160 characters

### Layer 3: Post-Processing Guard

```python
BANNED_WORDS = ["great", "awesome", "excellent", "zo'r", "ajoyib", ...]

def guard_idea_output(output):
    # Remove items containing praise
    # Check minimum counts
    # Return (ok, cleaned, violations)
```

If guard fails, retry once with stricter prompt. If still fails, return `LLM_OUTPUT_NON_COMPLIANT`.
