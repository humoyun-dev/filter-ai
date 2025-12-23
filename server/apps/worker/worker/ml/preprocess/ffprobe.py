import subprocess
from pathlib import Path


def probe_duration_seconds(path: Path) -> float:
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            capture_output=True,
            text=True,
            check=True,
        )
        return float(result.stdout.strip())
    except Exception:
        # Fallback approximate duration based on file size (very rough)
        size_mb = path.stat().st_size / (1024 * 1024)
        return max(30.0, size_mb * 2 + 30)
