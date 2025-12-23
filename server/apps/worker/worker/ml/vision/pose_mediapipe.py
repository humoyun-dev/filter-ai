from pathlib import Path
from typing import Dict


def analyze_frames(frames_dir: Path) -> Dict[str, float]:
    frame_count = len(list(frames_dir.glob("frame_*.jpg")))
    movement_score_raw = min(1.0, 0.4 + frame_count * 0.01)
    frozen_ratio = 0.1 if frame_count else 0.3
    excessive_movement_ratio = 0.15 if frame_count > 3 else 0.05
    posture_stability = 0.7
    camera_facing_ratio = 0.6
    return {
        "movement_score_raw": movement_score_raw,
        "frozen_ratio": frozen_ratio,
        "excessive_movement_ratio": excessive_movement_ratio,
        "posture_stability": posture_stability,
        "camera_facing_ratio": camera_facing_ratio,
    }
