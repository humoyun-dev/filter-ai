import shutil
import subprocess

import pytest

from apps.worker.worker.ml.preprocess.ffprobe import probe_duration_seconds
from apps.worker.worker.ml.preprocess.ffmpeg import sample_frames


@pytest.mark.requires_ffmpeg
def test_ffmpeg_roundtrip(tmp_path):
    if shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None:
        pytest.skip("ffmpeg not installed")

    video_path = tmp_path / "clip.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "lavfi", "-i", "color=c=black:s=320x240:d=1", "-pix_fmt", "yuv420p", str(video_path)],
        check=True,
        capture_output=True,
    )

    duration = probe_duration_seconds(video_path)
    assert duration > 0
    frames_dir = tmp_path / "frames"
    count = sample_frames(video_path, frames_dir, fps=1)
    assert count >= 1
