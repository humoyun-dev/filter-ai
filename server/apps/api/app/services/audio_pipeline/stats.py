import json
import subprocess
from pathlib import Path

from apps.api.app.core.config import settings
from .errors import AudioPipelineError
from .types import AudioStats


def analyze_audio(wav_path: Path) -> tuple[AudioStats, list[dict]]:
    """
    Compute duration, loudness, and clipping ratio using ffprobe/ffmpeg astats.
    Returns (AudioStats, warnings list)
    """
    warnings: list[dict] = []
    if not wav_path.exists():
        raise AudioPipelineError("AUDIO_NOT_FOUND", f"Audio file missing: {wav_path}")

    # Duration
    proc = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "json",
            str(wav_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        raise AudioPipelineError("AUDIO_PROBE_FAILED", proc.stderr or "ffprobe failed")
    duration = None
    try:
        data = json.loads(proc.stdout or "{}")
        duration = float(data.get("format", {}).get("duration")) if data else None
    except Exception:
        duration = None

    # Loudness / clipping via astats
    astats_proc = subprocess.run(
        ["ffmpeg", "-i", str(wav_path), "-af", "astats=metadata=1:reset=1", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    if astats_proc.returncode != 0:
        raise AudioPipelineError("AUDIO_STATS_FAILED", astats_proc.stderr or "ffmpeg astats failed")

    mean_db = peak_db = None
    clips = 0
    total_samples = None
    for line in astats_proc.stderr.splitlines():
        if "Overall RMS level" in line and mean_db is None:
            try:
                mean_db = float(line.split("Overall RMS level:")[1].split(" dB")[0].strip())
            except Exception:
                pass
        if "Overall max level" in line and peak_db is None:
            try:
                peak_db = float(line.split("Overall max level:")[1].split(" dB")[0].strip())
            except Exception:
                pass
        if "Number of clipped samples" in line:
            try:
                clips = int(line.split(":")[1].strip())
            except Exception:
                clips = clips or 0
        if "Total samples" in line and total_samples is None:
            try:
                total_samples = int(line.split(":")[1].strip())
            except Exception:
                total_samples = None

    clip_ratio = None
    if total_samples and total_samples > 0:
        clip_ratio = clips / total_samples

    stats = AudioStats(
        duration_sec=duration,
        mean_volume_db=mean_db,
        peak_volume_db=peak_db,
        clip_ratio=clip_ratio,
    )

    # Quality warnings (non-fatal)
    if duration and duration < settings.min_audio_duration_sec:
        warnings.append(
            {
                "code": "AUDIO_TOO_SHORT",
                "message": f"Audio shorter than {settings.min_audio_duration_sec}s",
            }
        )
    if mean_db is not None and peak_db is not None:
        if mean_db < settings.audio_too_quiet_mean_db and peak_db < settings.audio_too_quiet_peak_db:
            warnings.append(
                {
                    "code": "AUDIO_TOO_QUIET",
                    "message": "Audio is very quiet; raise mic gain or move closer.",
                    "mean_db": mean_db,
                    "peak_db": peak_db,
                }
            )
        if peak_db > settings.audio_clip_threshold_db and clip_ratio and clip_ratio > settings.audio_max_clip_ratio:
            warnings.append(
                {
                    "code": "AUDIO_CLIPPED",
                    "message": "Audio appears clipped/distorted; lower input gain.",
                    "peak_db": peak_db,
                    "clip_ratio": clip_ratio,
                }
            )

    return stats, warnings
