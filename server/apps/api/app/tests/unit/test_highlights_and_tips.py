from apps.worker.worker.ml.scoring.highlights import build_highlights
from apps.worker.worker.ml.scoring.tips import generate_tips


def test_highlights_from_metrics():
    metrics = {
        "words_per_minute": 90,
        "long_pauses": 4,
        "camera_facing_ratio": 0.4,
        "frozen_ratio": 0.4,
        "excessive_movement_ratio": 0.25,
    }
    highlights = build_highlights(metrics)
    types = {h["type"] for h in highlights}
    assert {"pace_too_slow", "long_pause", "low_eye_contact", "frozen_gestures", "excessive_movement"} <= types


def test_tip_rules():
    metrics = {
        "words_per_minute": 90,
        "filler_ratio": 0.07,
        "long_pauses": 5,
        "camera_facing_ratio": 0.3,
        "frozen_ratio": 0.4,
        "excessive_movement_ratio": 0.25,
    }
    tips = generate_tips(metrics)
    assert len(tips) >= 4
    assert any("WPM" in tip or "Tezlik" in tip for tip in tips)
    assert any("60%+" in tip for tip in tips)
