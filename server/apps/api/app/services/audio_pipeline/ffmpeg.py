import json
import subprocess
from pathlib import Path
from typing import Optional

from apps.api.app.core.config import settings
from .errors import AudioPipelineError


def _run_ffmpeg(args: list[str], timeout: int = 120) -> subprocess.CompletedProcess:
    proc = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        stderr = proc.stderr.strip() if proc.stderr else ""
        raise AudioPipelineError("AUDIO_DECODE_FAILED", stderr or "ffmpeg command failed")
    return proc


def probe_audio_stream(video_path: Path) -> dict:
    """Return audio stream info if present, else empty dict."""
    if not video_path.exists():
        raise AudioPipelineError("VIDEO_NOT_FOUND", f"Video not found: {video_path}")
    proc = _run_ffmpeg(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_streams",
            "-select_streams",
            "a",
            "-of",
            "json",
            str(video_path),
        ]
    )
    data = json.loads(proc.stdout or "{}")
    streams = data.get("streams") or []
    return streams[0] if streams else {}


def extract_normalized_audio(video_path: Path, output_wav: Path) -> None:
    """
    Extract mono PCM wav with loudnorm + bandpass filters.
    Optional denoise via afftdn.
    """
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    filters = [
        f"highpass=f={settings.audio_highpass_hz}",
        f"lowpass=f={settings.audio_lowpass_hz}",
        "aresample=async=1",
    ]
    if settings.audio_normalize:
        filters.append(
            f"loudnorm=I={settings.audio_loudnorm_i}:TP={settings.audio_loudnorm_tp}:LRA={settings.audio_loudnorm_lra}"
        )
    if settings.audio_denoise:
        filters.append("afftdn=nf=-25")
    filter_str = ",".join(filters)

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-ac",
        str(settings.audio_channels),
        "-ar",
        str(settings.audio_sample_rate),
        "-af",
        filter_str,
        str(output_wav),
    ]
    try:
        _run_ffmpeg(cmd, timeout=180)
    except subprocess.TimeoutExpired:
        raise AudioPipelineError("AUDIO_DECODE_TIMEOUT", "ffmpeg audio extraction timed out")

    if not output_wav.exists() or output_wav.stat().st_size == 0:
        raise AudioPipelineError("AUDIO_EXTRACT_FAILED", "ffmpeg produced empty audio file")


def save_debug_artifact(path: Path, content: str) -> None:
    if not settings.audio_debug_keep_files:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)
