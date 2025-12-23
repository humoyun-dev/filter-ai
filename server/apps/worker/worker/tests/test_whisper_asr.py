from pathlib import Path
from types import SimpleNamespace

from apps.worker.worker.ml.speech import whisper_asr


def test_transcribe_triggers_fallback_to_uz(monkeypatch, tmp_path, test_settings):
    """
    If the first pass returns an empty/short transcript or wrong language,
    we should run a second pass with VAD disabled and language forced to Uzbek.
    """

    calls = []

    def fake_run(audio_path: Path, model_name: str, language: str, vad: bool):
        calls.append({"language": language, "vad": vad})
        if len(calls) == 1:
            # Simulate bad detection (wrong language + no text)
            return [], "", {
                "language": "tr",
                "language_probability": 0.2,
                "speech_duration_sec": 0.5,
                "vad_removed_sec": 0.3,
            }
        # Second pass returns usable Uzbek transcript
        seg = SimpleNamespace(start=0.0, end=2.0, text="salom dunyo")
        return [seg], "salom dunyo", {
            "language": "uz",
            "language_probability": 0.9,
            "speech_duration_sec": 2.0,
            "vad_removed_sec": 0.0,
            "used_vad": False,
        }

    monkeypatch.setattr(whisper_asr, "_run_whisper", fake_run)
    monkeypatch.setattr(whisper_asr, "has_transcriber", lambda: True)

    audio_path = tmp_path / "audio.wav"
    audio_path.write_bytes(b"wav")

    segments, text, meta = whisper_asr.transcribe(audio_path)

    assert len(calls) == 2, "Fallback pass should run when first pass is empty/wrong language"
    assert calls[0]["vad"] is True
    assert calls[1]["vad"] is False
    assert calls[1]["language"] == "uz"
    assert text == "salom dunyo"
    assert meta["language"] == "uz"
    assert meta["tried"][-1]["language"] == "uz"
