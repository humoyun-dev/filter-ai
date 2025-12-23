# FilterAI — Pitch Training Module

**Scope:** End-to-end documentation for the Pitch Training feature: video upload, analysis, coaching.

---

## 1) Overview

Pitch Training allows users to record or upload video pitches for AI-powered analysis. The system:

1. Extracts audio and runs speech-to-text
2. Analyzes video frames for body language
3. Computes metrics (WPM, filler words, eye contact)
4. Generates coaching tips (critique-first mode)

### System Context

```mermaid
flowchart LR
    UI[Frontend] -->|POST /pitch-sessions| API[FastAPI]
    UI -->|PUT /pitch-sessions/:id/upload| API
    UI -->|POST /pitch-sessions/:id/start-analysis| API
    UI -->|GET /pitch-sessions/:id| API

    API -->|enqueue| Q[(Redis + RQ)]
    W[Worker] -->|consume| Q
    W -->|read video| FS[(Local Storage)]
    W -->|transcription| ML[Whisper]
    W -->|body metrics| VISION[MediaPipe/dlib]
    W -->|update status| DB[(SQLite)]
    API -->|poll status| DB
```

---

## 2) Session Lifecycle

### 2.1 State Machine

```mermaid
stateDiagram-v2
    [*] --> created: POST /pitch-sessions
    created --> uploaded: PUT .../upload
    uploaded --> queued: POST .../start-analysis
    queued --> running: Worker picks job
    running --> done: Success
    running --> done_partial: Partial metrics
    running --> failed: Error

    failed --> queued: POST .../start-analysis (retry)
    done --> uploaded: PUT .../upload (re-upload)
    done_partial --> uploaded: PUT .../upload
```

### 2.2 Status Definitions

| Status         | Description                             | UI Action                     |
| -------------- | --------------------------------------- | ----------------------------- |
| `created`      | Session exists, no video                | Show Upload button            |
| `uploaded`     | Video received, not analyzed            | Show Start Analysis button    |
| `queued`       | Job in Redis queue                      | Show "Queued..." spinner      |
| `running`      | Worker processing                       | Show progress bar             |
| `done`         | Analysis complete, all metrics          | Show results                  |
| `done_partial` | Analysis complete, some metrics missing | Show results + warning banner |
| `failed`       | Error occurred                          | Show error + Retry button     |

### 2.3 Progress Tracking

```mermaid
flowchart TD
    A[running: 0%<br/>open_video] --> B[running: 15%<br/>extract_audio]
    B --> C[running: 30%<br/>volume_check]
    C --> D[running: 50%<br/>transcribe]
    D --> E[running: 65%<br/>speech_metrics]
    E --> F[running: 80%<br/>video_metrics]
    F --> G[running: 95%<br/>scoring]
    G --> H[done: 100%<br/>complete]
```

| Stage            | Progress | Description                 |
| ---------------- | -------- | --------------------------- |
| `open_video`     | 0%       | Validate video with ffprobe |
| `extract_audio`  | 15%      | Extract audio with ffmpeg   |
| `volume_check`   | 30%      | Check audio levels          |
| `transcribe`     | 50%      | Run faster-whisper          |
| `speech_metrics` | 65%      | Compute WPM, fillers        |
| `video_metrics`  | 80%      | Face detection, pose        |
| `scoring`        | 95%      | Generate final scores       |
| `complete`       | 100%     | Done                        |

## Audio pipeline (Uzbek-first)
- FFmpeg extracts mono 16 kHz WAV with bandpass + loudnorm filters; optional denoise via env flag.
- Audio stats computed (mean/peak dB, clip ratio, duration). Quiet/short/clipped audio add warnings; pipeline keeps running.
- STT uses faster-whisper (small by default) with Uzbek forced/preferred, VAD enabled; if transcript is weak or wrong language, it retries without VAD and then with fallback model (medium).
- Transcript metadata (language, confidence, speech duration, VAD removed sec, model/pass used) is stored with results and returned by `/pitch-sessions/{id}/result`.
- Debug: `AUDIO_DEBUG_KEEP_FILES=true` retains normalized WAV under `.local/debug_audio/<session>/` for inspection.

---

## 3) API Endpoints

### 3.1 Create Session

```http
POST /api/v1/pitch-sessions
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "title": "Series A Pitch"
}
```

**Response:** `201 Created`

```json
{
  "id": "uuid",
  "title": "Series A Pitch",
  "status": "created",
  "video_path": null,
  "result": null,
  "created_at": "2024-01-15T10:00:00Z"
}
```

### 3.2 Upload Video

```http
PUT /api/v1/pitch-sessions/{id}/upload
Authorization: Bearer <jwt>
Content-Type: multipart/form-data

video: <file>
```

**Validation:**

- Max size: 500MB
- Allowed: `.mp4`, `.mov`, `.webm`, `.avi`
- Duration: 10s - 600s (checked after upload)

**Response:** `200 OK`

```json
{
  "id": "uuid",
  "status": "uploaded",
  "video_path": "/data/uploads/{user_id}/{session_id}/video.mp4"
}
```

### 3.3 Start Analysis

```http
POST /api/v1/pitch-sessions/{id}/start-analysis
Authorization: Bearer <jwt>
```

**Idempotency Rules:**
| Current Status | Action |
|----------------|--------|
| `created` | 400 Bad Request (no video) |
| `uploaded` | Enqueue job → 202 Accepted |
| `queued` | Return existing → 202 Accepted |
| `running` | Return existing → 202 Accepted |
| `done` | 409 Conflict (already done) |
| `done_partial` | 409 Conflict (already done) |
| `failed` | Enqueue new job → 202 Accepted |

**Response:** `202 Accepted`

```json
{
  "id": "uuid",
  "status": "queued",
  "job_id": "rq-job-id"
}
```

### 3.4 Get Session

```http
GET /api/v1/pitch-sessions/{id}
Authorization: Bearer <jwt>
```

**Response (running):**

```json
{
  "id": "uuid",
  "status": "running",
  "progress_percent": 50,
  "current_stage": "transcribe",
  "result": null
}
```

**Response (done):**

```json
{
  "id": "uuid",
  "status": "done",
  "progress_percent": 100,
  "current_stage": "complete",
  "result": {
    "scores": { "delivery": 6.5, "structure": 7.0, "clarity": 5.5 },
    "metrics": {
      "duration_sec": 180,
      "wpm": 145,
      "filler_ratio": 0.04,
      "face_presence_ratio": 0.82,
      "movement_score": 3.2
    },
    "tips": [...],
    "warnings": []
  }
}
```

**Response (done_partial):**

```json
{
  "id": "uuid",
  "status": "done_partial",
  "result": {
    "scores": { "delivery": 6.5, "structure": null, "clarity": 5.5 },
    "metrics": {
      "wpm": null,
      "face_presence_ratio": 0.82
    },
    "tips": [...],
    "warnings": ["TRANSCRIPTION_EMPTY", "AUDIO_TOO_QUIET"]
  }
}
```

### 3.5 Delete Session

```http
DELETE /api/v1/pitch-sessions/{id}
Authorization: Bearer <jwt>
```

**Behavior:**

- Cancels running job (if any)
- Deletes video file
- Deletes DB record

---

## 4) Analysis Pipeline

### 4.1 Job Flow

```mermaid
flowchart TD
    START[Job Start] --> A[status=running<br/>stage=open_video]
    A --> A1{ffprobe OK?}
    A1 -->|No| FAIL1[VIDEO_NOT_FOUND]
    A1 -->|Yes| B[stage=extract_audio]

    B --> B1{ffmpeg OK?}
    B1 -->|No| WARN1[warning: AUDIO_EXTRACT_FAILED]
    B1 -->|Yes| C[stage=volume_check]

    C --> C1{mean_db > -40?}
    C1 -->|No| WARN2[warning: AUDIO_TOO_QUIET]
    C1 -->|Yes| D[stage=transcribe]

    D --> D1{whisper OK?}
    D1 -->|No| WARN3[warning: TRANSCRIPTION_EMPTY]
    D1 -->|Yes| E[stage=speech_metrics]

    WARN1 --> F
    WARN2 --> D
    WARN3 --> F

    E --> F[stage=video_metrics]
    F --> F1{frames OK?}
    F1 -->|No| WARN4[warning: VIDEO_DECODE_FAILED]
    F1 -->|Yes| G[stage=scoring]

    WARN4 --> G
    G --> H{any warnings?}
    H -->|Yes| PARTIAL[status=done_partial]
    H -->|No| DONE[status=done]

    FAIL1 --> FAILED[status=failed]
```

### 4.2 Stage Implementation

```python
STAGES = [
    ("open_video", 0),
    ("extract_audio", 15),
    ("volume_check", 30),
    ("transcribe", 50),
    ("speech_metrics", 65),
    ("video_metrics", 80),
    ("scoring", 95),
    ("complete", 100),
]

async def update_progress(session_id: str, stage: str, progress: int):
    await db.execute(
        update(PitchSession)
        .where(PitchSession.id == session_id)
        .values(current_stage=stage, progress_percent=progress)
    )
    await db.commit()
```

### 4.3 Partial Results Strategy

If a non-critical stage fails:

1. Add warning to `warnings[]`
2. Set affected metrics to `null`
3. Continue to next stage
4. Final status = `done_partial` if any warnings

**Critical vs Non-Critical:**
| Stage | Critical? | Failure Impact |
|-------|-----------|----------------|
| `open_video` | YES | Job fails |
| `extract_audio` | No | Skip audio metrics |
| `volume_check` | No | Warning only |
| `transcribe` | No | Skip speech metrics |
| `video_metrics` | No | Skip visual metrics |
| `scoring` | No | Use available metrics |

---

## 5) Metrics Computed

### 5.1 Audio/Speech Metrics

| Metric         | Source         | Computation                       |
| -------------- | -------------- | --------------------------------- |
| `duration_sec` | ffprobe        | Video duration                    |
| `mean_db`      | volumedetect   | Average volume                    |
| `max_db`       | volumedetect   | Peak volume                       |
| `transcript`   | faster-whisper | Full text                         |
| `word_count`   | Python         | len(words)                        |
| `wpm`          | Python         | words / (duration / 60)           |
| `filler_count` | regex          | Count of "um", "uh", "like", etc. |
| `filler_ratio` | Python         | fillers / words                   |
| `confidence`   | whisper        | Average segment confidence        |

### 5.2 Video Metrics

| Metric                | Source          | Computation                       |
| --------------------- | --------------- | --------------------------------- |
| `face_presence_ratio` | dlib/MediaPipe  | frames_with_face / total_frames   |
| `eye_contact_ratio`   | gaze estimation | frames_looking_camera / total     |
| `movement_score`      | pose delta      | Average limb displacement         |
| `posture_score`       | pose landmarks  | Shoulder alignment, head position |

### 5.3 Scoring (0-10 scales)

| Score      | Components                            |
| ---------- | ------------------------------------- |
| `delivery` | WPM, filler_ratio, volume consistency |
| `presence` | face_presence, eye_contact, posture   |
| `energy`   | movement_score, volume variation      |
| `clarity`  | WPM (optimal ~150), filler_ratio      |
| `overall`  | Weighted average                      |

---

## 6) Coaching Tips (Critique-First)

### 6.1 Generation Rules

Tips are generated from metrics using rule-based logic:

```python
def generate_tips(metrics: Metrics) -> List[str]:
    tips = []

    # WPM critique
    if metrics.wpm and metrics.wpm > 180:
        tips.append("Speaking too fast ({}wpm). Slow down to ~150wpm.".format(metrics.wpm))
    elif metrics.wpm and metrics.wpm < 120:
        tips.append("Speaking too slowly ({}wpm). Aim for ~150wpm.".format(metrics.wpm))

    # Filler critique
    if metrics.filler_ratio and metrics.filler_ratio > 0.03:
        tips.append("Too many filler words ({:.0%}). Practice pausing instead.".format(metrics.filler_ratio))

    # Eye contact critique
    if metrics.face_presence_ratio and metrics.face_presence_ratio < 0.7:
        tips.append("Camera presence low ({:.0%}). Look at the camera more.".format(metrics.face_presence_ratio))

    # Never add praise-only tips
    # Always include actionable improvement

    return tips
```

### 6.2 Practice Drills

```python
DRILLS = {
    "pacing": [
        "Record 30s with metronome at 150 BPM, one word per beat",
        "Practice 'power pauses' - 2 sec silence after key points",
    ],
    "fillers": [
        "Record yourself, replay, count fillers",
        "Practice: say 'next slide' instead of 'um'",
    ],
    "presence": [
        "Tape a smiley face next to camera lens, look at it",
        "Practice first 30s of pitch looking only at camera",
    ],
}
```

---

## 7) Error Handling

### 7.1 Error Codes

| Code                   | HTTP | Description                     |
| ---------------------- | ---- | ------------------------------- |
| `VIDEO_NOT_FOUND`      | 500  | Video file missing from storage |
| `VIDEO_TOO_SHORT`      | 400  | Duration < 10s                  |
| `VIDEO_TOO_LONG`       | 400  | Duration > 600s                 |
| `AUDIO_EXTRACT_FAILED` | -    | Warning only                    |
| `AUDIO_TOO_QUIET`      | -    | Warning only                    |
| `TRANSCRIPTION_EMPTY`  | -    | Warning only                    |
| `VIDEO_DECODE_FAILED`  | -    | Warning only                    |
| `JOB_TIMEOUT`          | 500  | Job exceeded 5min               |
| `WORKER_CRASHED`       | 500  | Worker process died             |

### 7.2 Retry Logic

```python
# RQ job configuration
job = queue.enqueue(
    run_pitch_analysis,
    session_id,
    job_timeout=300,  # 5 minutes
    result_ttl=3600,  # Keep result 1 hour
    failure_ttl=86400,  # Keep failure 24 hours
)
```

User can retry failed jobs via `POST /start-analysis` (idempotent for failed status).

---

## 8) Database Schema

```sql
CREATE TABLE pitch_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'created',
    progress_percent INTEGER DEFAULT 0,
    current_stage TEXT,
    video_path TEXT,
    result_json TEXT,
    error_code TEXT,
    error_message TEXT,
    job_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_pitch_sessions_user_status ON pitch_sessions(user_id, status);
```

---

## 9) Frontend Integration

### 9.1 Polling Strategy

```typescript
const { data: session } = useQuery({
  queryKey: ["pitch-session", id],
  queryFn: () => api.getPitchSession(id),
  refetchInterval: (query) => {
    const status = query.state.data?.status;
    if (status === "queued" || status === "running") return 2000;
    return false; // Stop polling when done/failed
  },
});
```

### 9.2 Button State Logic

```typescript
function getButtonState(status: string) {
  switch (status) {
    case "created":
      return { action: "upload", label: "Upload Video", disabled: false };
    case "uploaded":
    case "failed":
      return { action: "analyze", label: "Start Analysis", disabled: false };
    case "queued":
    case "running":
      return { action: null, label: "Processing...", disabled: true };
    case "done":
    case "done_partial":
      return { action: "view", label: "View Results", disabled: false };
  }
}
```

### 9.3 Warning Banner

```tsx
{
  session.status === "done_partial" && (
    <Alert variant="warning">
      <AlertTitle>Partial Results</AlertTitle>
      <AlertDescription>
        Some metrics could not be computed:
        {session.result.warnings.map((w) => (
          <li key={w}>{WARNING_MESSAGES[w]}</li>
        ))}
      </AlertDescription>
    </Alert>
  );
}
```

---

## 10) Testing

### 10.1 Unit Tests

```python
def test_stage_progression():
    """Each stage updates progress correctly"""

def test_partial_results_on_transcription_failure():
    """If whisper fails, video metrics still computed"""

def test_idempotent_start_analysis():
    """Starting twice returns same job, doesn't duplicate"""
```

### 10.2 Integration Tests

```python
async def test_full_pipeline(test_video, test_db):
    session = await create_session(test_db, "Test")
    await upload_video(session.id, test_video)
    await start_analysis(session.id)

    result = await poll_until_done(session.id, timeout=60)

    assert result.status in ("done", "done_partial")
    assert result.result.scores.overall >= 0
```

### 10.3 E2E Tests

```typescript
test("upload and analyze pitch", async ({ page }) => {
  await page.goto("/pitch-training");
  await page.click('[data-testid="new-session"]');
  await page.setInputFiles('input[type="file"]', "test-video.mp4");
  await page.click('[data-testid="start-analysis"]');

  await expect(page.locator('[data-testid="progress-bar"]')).toBeVisible();
  await expect(page.locator('[data-testid="results"]')).toBeVisible({
    timeout: 60000,
  });
});
```
