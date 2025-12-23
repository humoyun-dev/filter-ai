from pathlib import Path

from apps.api.app.services.audio_pipeline import stt


def test_transcribe_fallback_runs_without_vad(monkeypatch, tmp_path, test_settings):
    calls = []

    def fake_run(audio_path: Path, model_name: str, language: str | None, vad: bool):
        calls.append({"language": language, "vad": vad, "model": model_name})
        if len(calls) == 1:
            return [], "", {"language": "tr", "language_probability": 0.2, "speech_duration_sec": 0.5}
        return [], "salom dunyo", {
            "language": "uz",
            "language_probability": 0.9,
            "speech_duration_sec": 2.0,
            "vad_duration": 0.0,
        }

    monkeypatch.setattr(stt, "_run_whisper", fake_run)
    monkeypatch.setattr(stt, "has_transcriber", lambda: True)

    audio_path = tmp_path / "audio.wav"
    audio_path.write_bytes(b"wav")

    res = stt.transcribe_uzbek_first(audio_path)

    assert len(calls) >= 2
    assert calls[0]["vad"] is True
    assert calls[1]["vad"] is False
    assert calls[-1]["language"] == "uz"
    assert res.text == "salom dunyo"
    assert res.language == "uz"
    assert res.pass_used >= 2
