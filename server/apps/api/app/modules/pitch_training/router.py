import logging
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Path, Request, status, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import desc

from apps.api.app.core.config import settings
from apps.api.app.core.rate_limit import rate_limit_dependency
from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import AnalysisJob, PitchResult, PitchSession, User, generate_uuid
from apps.api.app.db.session import get_session
from apps.api.app.integrations.queue.client import get_queue
from apps.api.app.integrations.storage.local import storage_provider
from apps.worker.worker.ml.preprocess.ffprobe import probe_duration_seconds
from apps.worker.worker.ml.preprocess.ffmpeg import detect_volume


class PitchSessionCreate(BaseModel):
    title: str | None = None
    content_type: str | None = None


class PitchSessionResponse(BaseModel):
    id: str
    storage_key: str
    status: str
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


router = APIRouter(prefix="", tags=["pitch-training"])


@router.get("/pitch-sessions")
async def list_pitch_sessions(
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.user_id == user.id).order_by(PitchSession.created_at.desc())
    )
    items = result.scalars().all()
    return {
        "items": [
            {
                "id": ps.id,
                "status": ps.status,
                "progress_percent": ps.progress_percent,
                "current_stage": ps.current_stage,
                "storage_key": ps.storage_key,
                "duration_sec": ps.duration_sec,
                "error_code": ps.error_code,
                "error_message": ps.error_message,
                "job_id": ps.job_id,
                "created_at": ps.created_at,
                "updated_at": ps.updated_at,
            }
            for ps in items
        ]
    }


@router.post("/pitch-sessions", response_model=PitchSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_pitch_session(
    payload: PitchSessionCreate,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    session_id = generate_uuid()
    ext = "mp4"
    if payload.content_type and "webm" in payload.content_type:
        ext = "webm"
    if payload.content_type and "quicktime" in payload.content_type:
        ext = "mov"
    storage_key = f"pitch/{session_id}/raw.{ext}"
    pitch_session = PitchSession(
        id=session_id,
        user_id=user.id,
        title=payload.title,
        storage_key=storage_key,
        content_type=payload.content_type,
        status="created",
    )
    session.add(pitch_session)
    await session.commit()
    await session.refresh(pitch_session)
    return pitch_session


@router.post("/pitch-sessions/{session_id}/upload-url")
async def get_upload_url(
    session_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.id == session_id, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Pitch session not found")
    # Normalize: strip trailing slash from base URL and leading slash from storage_key
    base_url = str(settings.public_base_url).rstrip("/")
    object_key = pitch_session.storage_key.lstrip("/")
    upload_url = f"{base_url}/storage/upload/{object_key}"
    logging.info(f"Generated upload_url: object_key={object_key}, upload_url={upload_url}")
    return {
        "object_key": pitch_session.storage_key,
        "upload_url": upload_url,
        "method": "PUT",
        "headers": {"Content-Type": pitch_session.content_type or "application/octet-stream"},
        "max_upload_mb": settings.max_upload_mb,
    }


@router.put(
    "/storage/upload/{object_key:path}",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_dependency("upload"))],
)
async def upload_object(
    request: Request,
    object_key: str = Path(...),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    try:
        safe_key = storage_provider.validate_object_key(object_key)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=str(exc))
    body = await request.body()
    content_type = request.headers.get("Content-Type", "")
    allowed_types = {"video/mp4", "video/webm", "video/quicktime"}
    if content_type and content_type not in allowed_types:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="UPLOAD_UNSUPPORTED_TYPE")
    max_bytes = settings.max_upload_mb * 1024 * 1024
    try:
        _, bytes_written = storage_provider.write_object(safe_key, body, max_bytes)
    except ValueError as exc:
        code = str(exc)
        status_code = status.HTTP_400_BAD_REQUEST if "INVALID" in code else status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
        raise HTTPException(status_code, detail=code)
    # update pitch session
    result = await session.execute(
        select(PitchSession).where(PitchSession.storage_key == safe_key, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Pitch session not found")
    pitch_session.status = "uploaded"
    pitch_session.content_type = content_type or pitch_session.content_type
    await session.commit()
    return {"object_key": safe_key, "bytes_written": bytes_written}


def _enqueue_pitch_job(pitch_session_id: str, job_id: str | None, queue):
    from apps.worker.worker.jobs.pitch_analysis_job import pitch_analysis_job

    queue.enqueue(pitch_analysis_job, pitch_session_id, job_id)


@router.post(
    "/pitch-sessions/{session_id}/start-analysis",
    dependencies=[Depends(rate_limit_dependency("start_analysis"))],
)
async def start_analysis(
    session_id: str,
    force: bool = Query(default=False),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.id == session_id, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Pitch session not found")

    def response_payload(ps: PitchSession, job: AnalysisJob | None, status_code: int):
        return {
            "session_id": ps.id,
            "status": ps.status,
            "progress_percent": ps.progress_percent,
            "current_stage": ps.current_stage,
            "job_id": ps.job_id or (job.id if job else None),
            "can_retry": ps.status in {"failed", "done_partial"},
            "error_code": ps.error_code or (job.error if job and job.status == "failed" else None),
            "error_message": ps.error_message or (job.error if job and job.status == "failed" else None),
        }, status_code

    # Validate: must have video uploaded first
    if pitch_session.status == "created":
        raise HTTPException(status.HTTP_409_CONFLICT, detail="video_not_uploaded")

    # Already done: return 200 with current state (no re-analysis without re-upload)
    if pitch_session.status in {"done", "done_partial"}:
        existing_res = await session.execute(
            select(AnalysisJob).where(AnalysisJob.entity_id == pitch_session.id, AnalysisJob.entity_type == "pitch")
        )
        job = existing_res.scalars().first()
        payload, code = response_payload(pitch_session, job, status.HTTP_200_OK)
        return payload

    # Already queued or running: return 202 (idempotent, don't duplicate)
    if pitch_session.status in {"queued", "running"}:
        existing_res = await session.execute(
            select(AnalysisJob).where(AnalysisJob.entity_id == pitch_session.id, AnalysisJob.entity_type == "pitch")
        )
        job = existing_res.scalars().first()
        payload, code = response_payload(pitch_session, job, status.HTTP_202_ACCEPTED)
        return payload

    # Failed: require force=true to retry
    if pitch_session.status == "failed" and not force:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="already_failed_use_force")

    # Ready to start (uploaded or forced retry)
    queue = get_queue()
    idempotency_key = f"pitch_analysis:{pitch_session.id}:{pitch_session.storage_key}"

    # Check for existing job with this key
    existing_res = await session.execute(select(AnalysisJob).where(AnalysisJob.idempotency_key == idempotency_key))
    existing = existing_res.scalar_one_or_none()

    if existing and existing.status in {"queued", "running"} and not force:
        # Job already in flight
        payload, code = response_payload(pitch_session, existing, status.HTTP_202_ACCEPTED)
        return payload

    # Create new job
    job = AnalysisJob(
        entity_type="pitch",
        entity_id=pitch_session.id,
        job_type="pitch_analysis",
        idempotency_key=idempotency_key if not force else f"{idempotency_key}:{datetime.utcnow().isoformat()}",
        status="queued",
    )
    session.add(job)
    
    # Update session state
    pitch_session.status = "queued"
    pitch_session.progress_percent = 0
    pitch_session.current_stage = None
    pitch_session.error_code = None
    pitch_session.error_message = None
    pitch_session.job_id = job.id
    await session.commit()
    await session.refresh(job)

    _enqueue_pitch_job(pitch_session.id, job.id, queue)
    payload, code = response_payload(pitch_session, job, status.HTTP_202_ACCEPTED)
    return payload


@router.get("/pitch-sessions/{session_id}")
async def get_pitch_session(
    session_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.id == session_id, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    return {
        "id": pitch_session.id,
        "status": pitch_session.status,
        "progress_percent": pitch_session.progress_percent,
        "current_stage": pitch_session.current_stage,
        "storage_key": pitch_session.storage_key,
        "duration_sec": pitch_session.duration_sec,
        "error_code": pitch_session.error_code,
        "error_message": pitch_session.error_message,
        "job_id": pitch_session.job_id,
        "updated_at": pitch_session.updated_at,
    }


@router.get("/pitch-sessions/{session_id}/result")
async def get_pitch_result(
    session_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.id == session_id, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    res = await session.execute(select(PitchResult).where(PitchResult.pitch_session_id == pitch_session.id))
    pitch_result = res.scalar_one_or_none()
    if not pitch_result:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="result_not_ready")
    job_res = await session.execute(
        select(AnalysisJob)
        .where(AnalysisJob.entity_id == pitch_session.id, AnalysisJob.entity_type == "pitch")
        .order_by(desc(AnalysisJob.created_at))
    )
    job = job_res.scalars().first()
    error_code = job.error if job and job.status == "failed" else None
    error_message = job.error if job and job.status == "failed" else None
    started_at = job.started_at if job else None
    finished_at = job.finished_at if job else None
    warnings = (pitch_result.tips_json or {}).get("warnings", []) if pitch_result else []
    transcript_text = pitch_result.transcript_text if pitch_result else None
    transcript_language = pitch_result.transcript_language if pitch_result else None
    transcript_confidence = pitch_result.transcript_confidence if pitch_result else None
    transcript_status = (pitch_result.metrics_json or {}).get("transcript_status") if pitch_result else None
    speech_duration = pitch_result.speech_duration_sec if pitch_result else None
    vad_removed = pitch_result.vad_removed_sec if pitch_result else None
    volume = None
    if pitch_result and pitch_result.metrics_json:
        volume = {
            "mean_volume_db": pitch_result.metrics_json.get("mean_volume_db"),
            "max_volume_db": pitch_result.metrics_json.get("max_volume_db"),
            "duration_sec": pitch_result.metrics_json.get("duration_sec"),
        }
    return {
        "status": pitch_session.status,
        "metrics": pitch_result.metrics_json if pitch_result else None,
        "scores": pitch_result.scores_json if pitch_result else None,
        "highlights": pitch_result.tips_json.get("highlights", []) if pitch_result else None,
        "tips": pitch_result.tips_json.get("tips", []) if pitch_result else None,
        "warnings": warnings,
        "transcript": {
            "text": transcript_text or "",
            "language": transcript_language,
            "confidence": transcript_confidence,
            "speech_duration_sec": speech_duration,
            "vad_removed_sec": vad_removed,
            "status": transcript_status,
        },
        "volume": volume,
        "error_code": error_code,
        "error_message": error_message,
        "started_at": started_at,
        "completed_at": finished_at,
    }


@router.get("/pitch-sessions/{session_id}/precheck")
async def get_pitch_precheck(
    session_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(PitchSession).where(PitchSession.id == session_id, PitchSession.user_id == user.id)
    )
    pitch_session = result.scalar_one_or_none()
    if not pitch_session:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    base_path = Path(settings.local_storage_path)
    video_path = base_path.joinpath(pitch_session.storage_key)
    if not video_path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="VIDEO_NOT_FOUND")
    try:
        duration = probe_duration_seconds(video_path)
    except Exception:
        duration = 0.0
    try:
        vol_stats = detect_volume(video_path)
    except Exception:
        vol_stats = {"mean_volume": None, "max_volume": None}
    mean_db = vol_stats.get("mean_volume")
    quiet = mean_db is not None and mean_db < -35
    return {
        "mean_volume_db": mean_db,
        "max_volume_db": vol_stats.get("max_volume"),
        "duration_sec": duration,
        "is_quiet": quiet,
    }
