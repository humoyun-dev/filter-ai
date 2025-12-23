from pathlib import Path
from typing import Dict, List, Tuple

from apps.api.app.core.config import settings
from apps.api.app.core.deps import has_transcriber


def _convert_segments(segments) -> Tuple[List[dict], str]:
    results: List[dict] = []
    prev_end = 0.0
    for seg in segments:
        start = float(seg.start)
        end = float(seg.end)
        gap = max(0.0, start - prev_end)
        results.append({"text": seg.text.strip(), "start": start, "end": end, "gap": gap})
        prev_end = end
    full_text = " ".join([r["text"] for r in results]).strip()
    return results, full_text


def _run_whisper(audio_path: Path, model_name: str, language: str, vad: bool):
    from faster_whisper import WhisperModel  # type: ignore

    model = WhisperModel(
        model_name,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )
    segments, info = model.transcribe(
        str(audio_path),
        beam_size=5,
        best_of=5,
        temperature=0.0,
        vad_filter=vad,
        vad_parameters={"min_silence_duration_ms": 400},
        language=language,
        condition_on_previous_text=True,
    )
    seg_list, text = _convert_segments(segments)
    speech_duration = sum((s.end - s.start) for s in segments)
    meta = {
        "language": getattr(info, "language", language) or language,
        "language_probability": getattr(info, "language_probability", None),
        "model": model_name,
        "segment_count": len(seg_list),
        "word_count": sum(len(s["text"].split()) for s in seg_list),
        "speech_duration_sec": speech_duration,
        "vad_removed_sec": getattr(info, "vad_duration", None),
        "used_vad": vad,
    }
    return seg_list, text, meta


def transcribe(audio_path: Path) -> Tuple[List[dict], str, Dict]:
    """Two-pass transcription, Uzbek-first, with VAD fallback."""
    if settings.ml_mode == "stub":
        transcript = [
            {"text": "Hello this is a practice pitch", "start": 0.0, "end": 5.0},
            {"text": "We are building an AI product", "start": 5.0, "end": 12.0},
            {"text": "Thank you", "start": 12.0, "end": 15.0},
        ]
        full_text = " ".join([seg["text"] for seg in transcript])
        return transcript, full_text, {
            "language": "uz",
            "language_probability": 1.0,
            "model": "stub",
            "speech_duration_sec": 15.0,
            "vad_removed_sec": 0.0,
        }

    if not has_transcriber():
        raise RuntimeError("ANALYSIS_DEPENDENCY_MISSING")

    language = settings.transcribe_language or "uz"
    tried_models = []
    # Pass 1: VAD enabled (if configured)
    segments, full_text, meta = _run_whisper(
        audio_path,
        settings.whisper_model,
        language,
        vad=settings.vad_enabled,
    )
    tried_models.append(
        {
            "model": settings.whisper_model,
            "language": language,
            "vad": settings.vad_enabled,
            "text_len": len(full_text or ""),
        }
    )

    short_text = not full_text or len(full_text) < 20
    wrong_lang = meta.get("language") not in {language, "uz"}

    # Pass 2 fallback: disable VAD and force Uzbek if needed
    if (short_text or wrong_lang) and not settings.vad_fallback_disabled:
        fallback_segments, fallback_text, fallback_meta = _run_whisper(
            audio_path,
            settings.whisper_model,
            language="uz",
            vad=False,
        )
        tried_models.append(
            {
                "model": settings.whisper_model,
                "language": "uz",
                "vad": False,
                "text_len": len(fallback_text or ""),
            }
        )
        if fallback_text and len(fallback_text) > len(full_text):
            segments, full_text, meta = fallback_segments, fallback_text, fallback_meta

    meta["tried"] = tried_models
    meta.setdefault("language", language)
    meta.setdefault("language_probability", 1.0 if meta.get("language") == language else None)
    return segments, full_text, meta
