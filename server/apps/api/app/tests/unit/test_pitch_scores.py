from apps.worker.worker.ml.scoring.pitch_score import (
    pace_score,
    clarity_score,
    gesture_score,
    posture_score,
    eye_contact_score,
    presence_score,
    overall_pitch_score,
)


def test_pace_score_mapping():
    assert pace_score(150) == 9.0  # ideal window
    assert pace_score(120) == 7.0  # slightly slow
    assert pace_score(95) == 5.0   # clearly slow
    assert pace_score(220) == 3.0  # far outside window


def test_clarity_score_penalties():
    base = clarity_score(0.01, 0)
    fillers_penalty = clarity_score(0.07, 0)
    pauses_penalty = clarity_score(0.01, 4)
    assert base > fillers_penalty
    assert base > pauses_penalty


def test_gesture_score_ranges():
    score = gesture_score(0.6, 0.1, 0.05)
    assert 0 <= score <= 10


def test_overall_score_weighting():
    balanced = {
        "pace_score": 8,
        "clarity_score": 8,
        "gesture_score": 7,
        "posture_score": 7,
        "eye_contact_score": 6,
        "presence_score": 7,
    }
    improved_clarity = balanced | {"clarity_score": 10}
    assert overall_pitch_score(improved_clarity) > overall_pitch_score(balanced)
