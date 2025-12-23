from __future__ import annotations

from pathlib import Path
from typing import Dict

from apps.api.app.core.deps import has_opencv


def analyze_video_frames(video_path: Path, fps: int = 12) -> Dict[str, float]:
    if not has_opencv():
        raise RuntimeError("ANALYSIS_DEPENDENCY_MISSING")

    import cv2  # type: ignore
    import numpy as np  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError("VIDEO_DECODE_FAILED")

    native_fps = cap.get(cv2.CAP_PROP_FPS) or fps
    frame_interval = max(int(native_fps // fps), 1)
    frame_idx = 0
    processed = 0
    frozen_frames = 0
    movement_scores = []
    face_frames = 0

    last_frame = None
    face_detector = None
    try:
        face_detector = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    except Exception:
        face_detector = None

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % frame_interval != 0:
            frame_idx += 1
            continue
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray_small = cv2.resize(gray, (320, 180))
        if last_frame is not None:
            diff = cv2.absdiff(last_frame, gray_small)
            score = float(np.mean(diff)) / 255.0
            movement_scores.append(score)
            if score < 0.01:
                frozen_frames += 1
        last_frame = gray_small
        processed += 1

        if face_detector is not None:
            faces = face_detector.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(60, 60))
            if len(faces) > 0:
                face_frames += 1

        frame_idx += 1

    cap.release()

    if processed == 0:
        raise RuntimeError("VIDEO_DECODE_FAILED")

    movement_score_raw = min(1.0, (sum(movement_scores) / len(movement_scores)) * 3) if movement_scores else 0.0
    frozen_ratio = frozen_frames / processed
    camera_facing_ratio = face_frames / processed if processed else 0.0
    excessive_movement_ratio = min(1.0, movement_score_raw * 1.2)
    posture_stability = max(0.0, 1.0 - movement_score_raw)

    return {
        "movement_score_raw": movement_score_raw,
        "frozen_ratio": frozen_ratio,
        "excessive_movement_ratio": excessive_movement_ratio,
        "posture_stability": posture_stability,
        "camera_facing_ratio": camera_facing_ratio,
    }
