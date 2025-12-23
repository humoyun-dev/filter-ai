from pathlib import Path
from typing import Callable

import pytest

from apps.api.app.core import config
from apps.api.app.db import session as db_session
from apps.api.app.db.base import Base
from apps.api.app.integrations.queue import client as queue_client
from apps.api.app.integrations.storage import local as storage_local
from apps.worker.worker.jobs import pitch_analysis_job as pitch_job_module


@pytest.fixture
async def test_settings(monkeypatch, tmp_path):
    """Inject a temp DB/storage + dev/stub modes for each test."""
    db_path = tmp_path / "test.db"
    uploads = tmp_path / "uploads"
    env_overrides = {
        "AUTH_MODE": "dev",
        "LLM_MODE": "stub",
        "ML_MODE": "stub",
        "QUEUE_MODE": "inline",
        "TESTING": "true",
        "DATABASE_URL": f"sqlite+aiosqlite:///{db_path}",
        "LOCAL_STORAGE_PATH": str(uploads),
        "PUBLIC_BASE_URL": "http://test",
    }
    for key, value in env_overrides.items():
        monkeypatch.setenv(key, str(value))

    cfg = config.settings
    original = cfg.model_copy(deep=True)
    cfg.auth_mode = "dev"
    cfg.llm_mode = "stub"
    cfg.ml_mode = "lite"
    cfg.queue_mode = "inline"
    cfg.testing = True
    cfg.database_url = env_overrides["DATABASE_URL"]
    cfg.local_storage_path = env_overrides["LOCAL_STORAGE_PATH"]
    cfg.public_base_url = env_overrides["PUBLIC_BASE_URL"]
    cfg.request_rate_limit = 10_000

    db_session.init_engine(cfg.database_url)
    async with db_session.engine.begin() as conn:  # type: ignore[arg-type]
        await conn.run_sync(Base.metadata.create_all)

    storage_root = Path(cfg.local_storage_path)
    storage_root.mkdir(parents=True, exist_ok=True)
    storage_local.storage_provider.base_path = storage_root

    queue_client._queue = None
    queue_client._redis_conn = None
    queue_client.settings = cfg  # type: ignore[attr-defined]

    yield cfg

    if db_session.engine:
        await db_session.engine.dispose()
    storage_local.storage_provider.base_path = Path(original.local_storage_path)
    queue_client._queue = None
    queue_client._redis_conn = None
    for key, value in original.model_dump().items():
        setattr(cfg, key, value)


@pytest.fixture
def sync_queue(monkeypatch):
    """Force the inline queue implementation (threaded) for predictable tests."""
    queue = queue_client.InlineQueue()
    monkeypatch.setattr(queue_client, "_queue", queue)
    return queue


@pytest.fixture
def stub_pitch_pipeline(monkeypatch):
    """Stub heavy ML/ffmpeg steps with deterministic outputs."""

    def fake_probe(_path: Path) -> float:
        return 20.0

    def fake_extract(input_path: Path, output_path: Path) -> None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_bytes(b"wav-bytes")

    def fake_sample(input_path: Path, frames_dir: Path, fps: int = 12) -> int:
        frames_dir.mkdir(parents=True, exist_ok=True)
        for idx in range(3):
            (frames_dir / f"frame_{idx+1:06d}.jpg").write_bytes(b"frame")
        return 3

    def fake_transcribe(_audio_path: Path):
        text_block = " ".join(["pitch"] * 20)  # 20 words per segment
        segments = [
            {"text": text_block, "start": 0.0, "end": 6.0, "gap": 2.0},
            {"text": text_block, "start": 6.0, "end": 12.0, "gap": 2.1},
            {"text": text_block, "start": 12.0, "end": 20.0, "gap": 2.2},
        ]
        return segments, " ".join(seg["text"] for seg in segments), {"language": "en", "language_probability": 0.9}

    def fake_analyze(_frames_dir: Path, fps: int = 12):
        return {
            "movement_score_raw": 0.55,
            "frozen_ratio": 0.12,
            "excessive_movement_ratio": 0.22,
            "posture_stability": 0.72,
            "camera_facing_ratio": 0.61,
        }

    def fake_volume(_path: Path):
        return {"mean_volume": -12.0, "max_volume": -6.0}

    monkeypatch.setattr(pitch_job_module, "probe_duration_seconds", fake_probe)
    monkeypatch.setattr(pitch_job_module, "extract_audio", fake_extract)
    monkeypatch.setattr(pitch_job_module, "sample_frames", fake_sample)
    monkeypatch.setattr(pitch_job_module, "transcribe", fake_transcribe)
    monkeypatch.setattr(pitch_job_module, "analyze_video_frames", fake_analyze)
    monkeypatch.setattr(pitch_job_module, "detect_volume", fake_volume)
    monkeypatch.setattr(pitch_job_module, "has_ffmpeg", lambda: True)
    monkeypatch.setattr(pitch_job_module, "has_opencv", lambda: True)
    monkeypatch.setattr(pitch_job_module, "has_transcriber", lambda: True)

    return {
        "probe": fake_probe,
        "extract": fake_extract,
        "sample": fake_sample,
        "transcribe": fake_transcribe,
        "analyze": fake_analyze,
        "volume": fake_volume,
    }
