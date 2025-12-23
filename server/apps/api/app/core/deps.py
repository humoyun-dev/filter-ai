import importlib.util
import shutil
import subprocess


def has_ffmpeg() -> bool:
    cmd = shutil.which("ffmpeg")
    if not cmd:
        return False
    try:
        subprocess.run([cmd, "-version"], check=True, capture_output=True)
        return True
    except Exception:
        return False


def has_opencv() -> bool:
    return importlib.util.find_spec("cv2") is not None


def has_transcriber() -> bool:
    # Prefer faster_whisper; allow openai-whisper fallback
    return bool(
        importlib.util.find_spec("faster_whisper")
        or importlib.util.find_spec("whisper")
    )
