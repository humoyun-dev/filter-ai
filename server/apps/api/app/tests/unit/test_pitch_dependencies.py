import asyncio
from pathlib import Path

import pytest

from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, PitchSession, User
from apps.worker.worker.jobs.pitch_analysis_job import _run_pitch_analysis


@pytest.mark.asyncio
async def test_pitch_analysis_fails_when_ffmpeg_missing(monkeypatch, test_settings, tmp_path):
    base_path = Path(test_settings.local_storage_path)
    base_path.mkdir(parents=True, exist_ok=True)
    video = base_path / "pitch" / "p1" / "raw.mp4"
    video.parent.mkdir(parents=True, exist_ok=True)
    video.write_bytes(b"dummy")

    async with db_session.AsyncSessionLocal() as session:
        user = User(id="u1", clerk_user_id="c1", email="a@b.com", role="admin")
        session.add(user)
        await session.flush()
        ps = PitchSession(id="p1", user_id=user.id, storage_key="pitch/p1/raw.mp4", status="uploaded")
        session.add(ps)
        job = AnalysisJob(id="j1", entity_type="pitch", entity_id=ps.id, job_type="pitch_analysis")
        session.add(job)
        await session.commit()

    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_ffmpeg", lambda: False)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_opencv", lambda: True)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_transcriber", lambda: True)
    test_settings.ml_mode = "lite"

    with pytest.raises(RuntimeError):
        await _run_pitch_analysis("p1", "j1")

    async with db_session.AsyncSessionLocal() as session:
        ps_row = await session.get(PitchSession, "p1")
        job_row = await session.get(AnalysisJob, "j1")
        assert ps_row.status == "failed"
        assert job_row.error == "ANALYSIS_DEPENDENCY_MISSING"


@pytest.mark.asyncio
async def test_pitch_analysis_transcription_empty(monkeypatch, test_settings, tmp_path):
    base_path = Path(test_settings.local_storage_path)
    base_path.mkdir(parents=True, exist_ok=True)
    video = base_path / "pitch" / "p2" / "raw.mp4"
    video.parent.mkdir(parents=True, exist_ok=True)
    video.write_bytes(b"dummy")

    async with db_session.AsyncSessionLocal() as session:
        user = User(id="u2", clerk_user_id="c2", email="a@b.com", role="admin")
        session.add(user)
        await session.flush()
        ps = PitchSession(id="p2", user_id=user.id, storage_key="pitch/p2/raw.mp4", status="uploaded")
        session.add(ps)
        job = AnalysisJob(id="j2", entity_type="pitch", entity_id=ps.id, job_type="pitch_analysis")
        session.add(job)
        await session.commit()

    # Bypass heavy deps
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_ffmpeg", lambda: True)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_opencv", lambda: True)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.has_transcriber", lambda: True)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.extract_audio", lambda *args, **kwargs: None)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.sample_frames", lambda *args, **kwargs: None)
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.analyze_video_frames", lambda *args, **kwargs: {"movement_score_raw":0.1,"frozen_ratio":0.1,"excessive_movement_ratio":0.1,"posture_stability":0.8,"camera_facing_ratio":0.7})
    monkeypatch.setattr("apps.worker.worker.jobs.pitch_analysis_job.transcribe", lambda _path: ([], ""))
    test_settings.ml_mode = "lite"

    with pytest.raises(RuntimeError):
        await _run_pitch_analysis("p2", "j2")

    async with db_session.AsyncSessionLocal() as session:
        ps_row = await session.get(PitchSession, "p2")
        job_row = await session.get(AnalysisJob, "j2")
        assert ps_row.status == "failed"
        assert job_row.error == "TRANSCRIPTION_EMPTY"
