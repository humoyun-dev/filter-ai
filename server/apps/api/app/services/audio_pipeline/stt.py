from pathlib import Path
from typing import List, Optional, Tuple

from apps.api.app.core.config import settings
from apps.api.app.core.deps import has_transcriber
from .errors import AudioPipelineError
from .types import TranscriptResult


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


def _run_whisper(audio_path: Path, model_name: str, language: Optional[str], vad: bool):
    from faster_whisper import WhisperModel  # type: ignore

    model = WhisperModel(
        model_name,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )
    segments, info = model.transcribe(
        str(audio_path),
        beam_size=settings.whisper_beam_size,
        best_of=settings.whisper_best_of,
        temperature=settings.whisper_temperature,
        vad_filter=vad,
        vad_parameters={"min_silence_duration_ms": 400},
        language=language,
        condition_on_previous_text=settings.whisper_condition_on_prev,
    )
    seg_list, text = _convert_segments(segments)
    speech_duration = sum((s.end - s.start) for s in segments) if segments else None
    meta = {
        "language": getattr(info, "language", language),
        "language_probability": getattr(info, "language_probability", None),
        "model": model_name,
        "segment_count": len(seg_list),
        "word_count": sum(len(s["text"].split()) for s in seg_list),
        "speech_duration_sec": speech_duration,
        "vad_removed_sec": getattr(info, "vad_duration", None),
        "used_vad": vad,
    }
    return seg_list, text, meta


def _choose_language(preferred: Optional[str]) -> Optional[str]:
    mode = settings.transcribe_language_mode
    if mode == "force":
        return preferred or settings.transcribe_language_default
    if mode == "prefer":
        return preferred or settings.transcribe_language_default
    # auto
    return None


def _is_weak(text: str, word_count: int) -> bool:
    return not text or len(text) < settings.min_transcript_chars or word_count < 5


def transcribe_uzbek_first(audio_path: Path, preferred_language: Optional[str] = None) -> TranscriptResult:
    """
    Uzbek-first, multi-pass transcription with VAD fallback and optional model fallback.
    Returns TranscriptResult; raises AudioPipelineError on hard failures.
    """
    if settings.ml_mode == "stub":
        return TranscriptResult(
            text="salom bu sinov nutqi",
            language="uz",
            confidence=1.0,
            speech_duration_sec=5.0,
            vad_removed_sec=0.0,
            model_used="stub",
            pass_used=0,
            segments=[
                {"text": "salom", "start": 0.0, "end": 1.0},
                {"text": "bu sinov nutqi", "start": 1.0, "end": 5.0},
            ],
        )

    if not has_transcriber():
        raise AudioPipelineError("ANALYSIS_DEPENDENCY_MISSING", "faster-whisper not installed")

    warnings: List[dict] = []
    lang_pref = preferred_language or settings.transcribe_language_default
    language = _choose_language(lang_pref)

    passes: List[Tuple[List[dict], str, dict, str, bool]] = []
    try:
        segs, text, meta = _run_whisper(audio_path, settings.whisper_model_primary, language, settings.vad_enabled)
        passes.append((segs, text, meta, settings.whisper_model_primary, settings.vad_enabled))
    except Exception as exc:  # pragma: no cover - depends on external binary
        raise AudioPipelineError("STT_FAILED", str(exc))

    # Fallback conditions
    chosen = passes[0]
    segs, text, meta, model_used, vad_used = chosen
    weak = _is_weak(text, meta.get("word_count", 0))
    wrong_lang = meta.get("language") not in {lang_pref, "uz"} and meta.get("language_probability", 0) < 0.7

    if (weak or wrong_lang) and settings.vad_fallback:
        try:
            segs2, text2, meta2 = _run_whisper(audio_path, settings.whisper_model_primary, "uz", False)
            passes.append((segs2, text2, meta2, settings.whisper_model_primary, False))
            if len(text2) > len(text):
                segs, text, meta, model_used, vad_used = passes[-1]
                weak = _is_weak(text, meta.get("word_count", 0))
        except Exception:
            warnings.append({"code": "STT_VAD_FALLBACK_FAILED", "message": "VAD-off retry failed"})

    if weak and settings.whisper_model_fallback:
        try:
            segs3, text3, meta3 = _run_whisper(audio_path, settings.whisper_model_fallback, "uz", False)
            passes.append((segs3, text3, meta3, settings.whisper_model_fallback, False))
            if len(text3) > len(text):
                segs, text, meta, model_used, vad_used = passes[-1]
                weak = _is_weak(text, meta.get("word_count", 0))
        except Exception:
            warnings.append({"code": "STT_MODEL_FALLBACK_FAILED", "message": "Fallback model failed"})

    if weak:
        warnings.append(
            {
                "code": "STT_LOW_CONFIDENCE",
                "message": "Transcript is very short/low confidence. Speak longer and closer to mic.",
            }
        )

    return TranscriptResult(
        text=text or "",
        language=meta.get("language"),
        confidence=meta.get("language_probability"),
        speech_duration_sec=meta.get("speech_duration_sec"),
        vad_removed_sec=meta.get("vad_removed_sec"),
        model_used=model_used,
        pass_used=len(passes),
        segments=segs,
        warnings=warnings,
    )
