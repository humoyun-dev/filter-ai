# Pitch ML Pipeline

## Inputs / Outputs
- Input: local video at `/data/uploads/pitch/<id>/raw.mp4`.
- Outputs: `metrics`, `scores`, `highlights`, `tips`; artifacts under `/data/uploads/pitch/<id>/audio.wav`, `frames/`, `artifacts/`.

## Stages
1. **Validate**: file exists, size <= `MAX_UPLOAD_MB`.
2. **Duration**: `ffprobe` (fallback stub) → `duration_sec` (fail if `> MAX_VIDEO_SECONDS`).
3. **Preprocess**: `ffmpeg` audio extract (mono 16k) + frame sampling (`FRAME_FPS`).
4. **Speech**: Whisper-lite stub → transcript, compute `words_per_minute`, `filler_ratio`, `long_pauses`.
5. **Vision**: MediaPipe-lite stub → `movement_score_raw`, `frozen_ratio`, `excessive_movement_ratio`, `posture_stability`, `camera_facing_ratio`.
6. **Scoring**: deterministic mapping to `pace/clarity/gesture/posture/eye_contact/presence/overall_pitch_score`.
7. **Highlights**: timeline events for pace, pauses, eye contact, gestures.
8. **Tips**: rule-based actionable tips (top 10 max).
9. **Persist**: upsert `pitch_results`, set `pitch_sessions.status` + `analysis_jobs.status`.

## Modes
- `ML_MODE=lite` (default): CPU-safe, stubbed metrics if heavy binaries missing; schema unchanged.
- `ML_MODE=full`: placeholder for future heavier analysis.

## Error codes
- Upload: `UPLOAD_INVALID_KEY`, `UPLOAD_TOO_LARGE`, `UPLOAD_UNSUPPORTED_TYPE`.
- Analysis: `VIDEO_NOT_FOUND`, `VIDEO_TOO_LONG`, `FFMPEG_FAILED`, `RESULT_PERSIST_FAILED`.

## Job lifecycle
- Job status: queued → running → done/failed.
- Idempotency key: `pitch_analysis:<pitch_id>:<storage_key>`.
- Artifacts stored under `/data/uploads/pitch/<id>/artifacts`.
