from typing import Dict


def pace_score(wpm: float) -> float:
    if 130 <= wpm <= 170:
        return 9.0
    if 110 <= wpm < 130 or 170 < wpm <= 190:
        return 7.0
    if 90 <= wpm < 110 or 190 < wpm <= 210:
        return 5.0
    return 3.0


def clarity_score(filler_ratio: float, long_pauses: int) -> float:
    score = 8.0
    if filler_ratio > 0.06:
        score -= 2.0
    elif filler_ratio > 0.03:
        score -= 1.0
    if long_pauses > 3:
        score -= 2.0
    elif long_pauses > 1:
        score -= 1.0
    return max(0.0, min(10.0, score))


def gesture_score(movement_score_raw: float, frozen_ratio: float, excessive_movement_ratio: float) -> float:
    score = movement_score_raw * 10
    if frozen_ratio > 0.35:
        score -= 2.0
    if excessive_movement_ratio > 0.2:
        score -= 2.0
    return max(0.0, min(10.0, score))


def posture_score(posture_stability: float) -> float:
    return max(0.0, min(10.0, posture_stability * 10))


def eye_contact_score(camera_facing_ratio: float) -> float:
    if camera_facing_ratio > 0.65:
        return 9.0
    if camera_facing_ratio >= 0.45:
        return 7.0
    return 5.0


def presence_score(gesture: float, posture: float, eye: float) -> float:
    return max(0.0, min(10.0, 0.4 * gesture + 0.3 * posture + 0.3 * eye))


def overall_pitch_score(scores: Dict[str, float]) -> float:
    return round(
        scores["pace_score"] * 0.20
        + scores["clarity_score"] * 0.25
        + scores["gesture_score"] * 0.15
        + scores["posture_score"] * 0.15
        + scores["eye_contact_score"] * 0.15
        + scores["presence_score"] * 0.10,
        2,
    )


def apply_quality_gates(metrics: Dict[str, float], scores: Dict[str, float], warnings: list) -> Dict[str, float]:
    """Clamp scores based on data quality and return scores with overall + confidence."""
    wpm = metrics.get("words_per_minute") or 0
    duration = metrics.get("duration_sec") or 0
    speech_dur = metrics.get("speech_duration_sec") or 0
    transcript_text = metrics.get("transcript_text") or ""
    frozen_ratio = metrics.get("frozen_ratio") or 0
    eye_ratio = metrics.get("camera_facing_ratio") or 0

    not_enough_speech = (not transcript_text) or speech_dur < 10 or wpm < 60 or duration < 20
    if frozen_ratio > 0.75:
        scores["presence_score"] = min(scores.get("presence_score", 0), 4.0)
        scores["posture_score"] = min(scores.get("posture_score", 0), 6.0)
        scores["gesture_score"] = min(scores.get("gesture_score", 0), 3.0)
    # Cap eye contact when only rough proxy
    scores["eye_contact_score"] = min(scores.get("eye_contact_score", 0), 6.0)

    if not_enough_speech:
        warnings.append(
            {
                "code": "NOT_ENOUGH_SPEECH",
                "message": "Not enough speech detected (need 30–60s continuous speech with clear audio).",
            }
        )
        scores["pace_score"] = 0.0
        scores["clarity_score"] = 0.0
        scores["presence_score"] = min(scores.get("presence_score", 0), 3.0)
        scores["gesture_score"] = min(scores.get("gesture_score", 0), 3.0)
        scores["posture_score"] = min(scores.get("posture_score", 0), 6.0)
        scores["eye_contact_score"] = min(scores.get("eye_contact_score", 0), 6.0)

    speech_conf = 0.0 if not_enough_speech else min(1.0, speech_dur / 60.0)
    video_conf = 0.5 if metrics.get("camera_facing_ratio") is not None else 0.0
    total_weight = speech_conf + video_conf
    overall_confidence = total_weight

    if total_weight < 0.6:
        warnings.append(
            {"code": "LOW_CONFIDENCE", "message": "Confidence too low to provide a reliable overall score."}
        )
        scores["overall_pitch_score"] = None
        scores["overall_confidence"] = overall_confidence
        return scores

    scores["overall_confidence"] = overall_confidence
    scores["overall_pitch_score"] = overall_pitch_score(scores)
    return scores
