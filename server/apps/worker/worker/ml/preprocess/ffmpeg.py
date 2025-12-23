import subprocess
from pathlib import Path


def extract_audio(input_path: Path, output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-af",
            "aresample=async=1,loudnorm=I=-16:TP=-1.5:LRA=11",
            str(output_path),
        ],
        capture_output=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode() if proc.stderr else "ffmpeg audio extract failed")
    if not output_path.exists() or output_path.stat().st_size == 0:
        raise RuntimeError("ffmpeg produced empty audio file")


def detect_volume(input_path: Path) -> dict:
    """Run ffmpeg volumedetect to estimate loudness (mean/max dB)."""
    proc = subprocess.run(
        ["ffmpeg", "-i", str(input_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr or "ffmpeg volumedetect failed")
    mean_db = None
    max_db = None
    for line in proc.stderr.splitlines():
        if "mean_volume" in line:
            try:
                mean_db = float(line.split("mean_volume:")[1].split(" dB")[0].strip())
            except Exception:
                continue
        if "max_volume" in line:
            try:
                max_db = float(line.split("max_volume:")[1].split(" dB")[0].strip())
            except Exception:
                continue
    return {"mean_volume": mean_db, "max_volume": max_db}


def sample_frames(input_path: Path, frames_dir: Path, fps: int = 12) -> int:
    frames_dir.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        ["ffmpeg", "-y", "-i", str(input_path), "-vf", f"fps={fps}", str(frames_dir / "frame_%06d.jpg")],
        capture_output=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode() if proc.stderr else "ffmpeg frame extraction failed")
    return len(list(frames_dir.glob("frame_*.jpg")))
