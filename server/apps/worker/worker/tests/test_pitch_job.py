import asyncio
from pathlib import Path

import pytest
from sqlalchemy import select

from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, PitchResult, PitchSession, User
from apps.worker.worker.jobs.pitch_analysis_job import pitch_analysis_job
from apps.worker.worker.jobs import pitch_analysis_job as pitch_job_module


async def _seed_pitch(pitch_id: str, job_id: str, storage_key: str) -> None:
    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        user = User(clerk_user_id="worker_user")
        session.add(user)
        await session.flush()
        pitch = PitchSession(id=pitch_id, user_id=user.id, storage_key=storage_key, status="uploaded")
        job = AnalysisJob(
            id=job_id,
            entity_type="pitch",
            entity_id=pitch_id,
            job_type="pitch_analysis",
            status="queued",
        )
        session.add_all([pitch, job])
        await session.commit()


@pytest.mark.asyncio
async def test_pitch_analysis_job_runs_with_stubs(test_settings, stub_pitch_pipeline):
    pitch_id = "p1"
    job_id = "j1"
    base_path = Path(test_settings.local_storage_path)
    video_path = base_path / f"pitch/{pitch_id}/raw.mp4"
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"0" * 1024)
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        result = (
            await session.execute(select(PitchResult).where(PitchResult.pitch_session_id == pitch_id))
        ).scalar_one()
        assert job_row.status == "done"
        assert pitch_row.status in {"done", "done_partial"}
        assert result.metrics_json["duration_sec"] == pytest.approx(20.0)
        assert "overall_pitch_score" in result.scores_json
        assert result.tips_json["tips"]
        assert result.tips_json["highlights"]
        assert result.transcript_text
        assert result.transcript_language == "en"


@pytest.mark.asyncio
async def test_pitch_analysis_job_fails_when_too_long(test_settings, stub_pitch_pipeline, monkeypatch):
    monkeypatch.setattr(
        pitch_job_module, "probe_duration_seconds", lambda _path: test_settings.max_video_seconds + 5
    )
    pitch_id = "p2"
    job_id = "j2"
    base_path = Path(test_settings.local_storage_path)
    video_path = base_path / f"pitch/{pitch_id}/raw.mp4"
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"0" * 1024)
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    with pytest.raises(RuntimeError):
        await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        assert job_row.status == "failed"
        assert job_row.error == "VIDEO_TOO_LONG"
        assert pitch_row.status == "failed"


@pytest.mark.asyncio
async def test_pitch_analysis_job_fails_on_missing_file(test_settings, stub_pitch_pipeline):
    pitch_id = "p3"
    job_id = "j3"
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    with pytest.raises(RuntimeError):
        await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        assert job_row.status == "failed"
        assert job_row.error == "VIDEO_NOT_FOUND"
        assert pitch_row.status == "failed"


@pytest.mark.asyncio
async def test_pitch_analysis_job_fails_on_ffmpeg_error(test_settings, stub_pitch_pipeline, monkeypatch):
    def _boom(*_args, **_kwargs):
        raise RuntimeError("ffmpeg exploded")

    monkeypatch.setattr(pitch_job_module, "extract_audio", _boom)
    pitch_id = "p4"
    job_id = "j4"
    base_path = Path(test_settings.local_storage_path)
    video_path = base_path / f"pitch/{pitch_id}/raw.mp4"
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"0" * 1024)
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    with pytest.raises(RuntimeError):
        await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        assert job_row.status == "failed"
        assert "AUDIO_EXTRACT_FAILED" in (job_row.error or "")
        assert pitch_row.status == "failed"


@pytest.mark.asyncio
async def test_pitch_analysis_job_fails_on_quiet_audio(test_settings, stub_pitch_pipeline, monkeypatch):
    monkeypatch.setattr(
        pitch_job_module, "detect_volume", lambda _path: {"mean_volume": -45.0, "max_volume": -40.0}
    )
    pitch_id = "p5"
    job_id = "j5"
    base_path = Path(test_settings.local_storage_path)
    video_path = base_path / f"pitch/{pitch_id}/raw.mp4"
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"0" * 1024)
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        result = (
            await session.execute(select(PitchResult).where(PitchResult.pitch_session_id == pitch_id))
        ).scalar_one()
        assert job_row.status == "done"
        assert pitch_row.status == "done_partial"
        warnings = result.tips_json.get("warnings", [])
        codes = [w.get("code") for w in warnings]
        assert "AUDIO_TOO_QUIET" in codes


@pytest.mark.asyncio
async def test_pitch_analysis_partial_when_transcript_empty(test_settings, stub_pitch_pipeline, monkeypatch):
    def empty_transcribe(_audio_path: Path):
        return [], "", {"language": "en", "language_probability": 0.1}

    def fake_volume(_path: Path):
        return {"mean_volume": -10.0, "max_volume": -5.0}

    monkeypatch.setattr(pitch_job_module, "transcribe", empty_transcribe)
    monkeypatch.setattr(pitch_job_module, "detect_volume", fake_volume)
    pitch_id = "p6"
    job_id = "j6"
    base_path = Path(test_settings.local_storage_path)
    video_path = base_path / f"pitch/{pitch_id}/raw.mp4"
    video_path.parent.mkdir(parents=True, exist_ok=True)
    video_path.write_bytes(b"0" * 1024)
    await _seed_pitch(pitch_id, job_id, f"pitch/{pitch_id}/raw.mp4")

    await asyncio.to_thread(pitch_analysis_job, pitch_id, job_id)

    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        job_row = await session.get(AnalysisJob, job_id)
        pitch_row = await session.get(PitchSession, pitch_id)
        result = (
            await session.execute(select(PitchResult).where(PitchResult.pitch_session_id == pitch_id))
        ).scalar_one()
        assert job_row.status == "done"
        assert pitch_row.status == "done_partial"
        assert result.tips_json["warnings"]
        codes = [w.get("code") for w in result.tips_json["warnings"]]
        assert "TRANSCRIPTION_EMPTY" in codes
