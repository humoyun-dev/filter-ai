from typing import Dict, List


def build_highlights(metrics: Dict[str, float]) -> List[Dict]:
    highlights: List[Dict] = []
    wpm = metrics.get("words_per_minute") or 0
    long_pauses = metrics.get("long_pauses") or 0
    camera_ratio = metrics.get("camera_facing_ratio") or 0
    frozen_ratio = metrics.get("frozen_ratio") or 0
    movement_ratio = metrics.get("excessive_movement_ratio") or 0

    if wpm > 190:
        highlights.append({"t_start": 0.0, "t_end": 5.0, "type": "pace_too_fast", "note": "Gap juda tezlashgan"})
    if wpm < 110:
        highlights.append({"t_start": 0.0, "t_end": 5.0, "type": "pace_too_slow", "note": "Gap sekinlashgan"})
    if long_pauses > 2:
        highlights.append({"t_start": 10.0, "t_end": 12.0, "type": "long_pause", "note": "Uzun pauza kuzatildi"})
    if camera_ratio < 0.45:
        highlights.append({"t_start": 20.0, "t_end": 25.0, "type": "low_eye_contact", "note": "Kameraga qarash past"})
    if frozen_ratio > 0.35:
        highlights.append({"t_start": 30.0, "t_end": 35.0, "type": "frozen_gestures", "note": "Gestlar juda sust"})
    if movement_ratio > 0.2:
        highlights.append({"t_start": 40.0, "t_end": 45.0, "type": "excessive_movement", "note": "Harakatlar juda ko'p"})
    return highlights
