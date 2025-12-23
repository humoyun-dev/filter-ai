from typing import Dict, List


def speech_metrics(transcript: List[dict], duration_sec: float) -> Dict[str, float]:
    words = sum(len(seg.get("text", "").split()) for seg in transcript)
    words_per_minute = (words / duration_sec) * 60 if duration_sec else 0
    filler_words = ["um", "uh", "like"]
    filler_count = sum(sum(1 for w in seg.get("text", "").lower().split() if w in filler_words) for seg in transcript)
    filler_ratio = filler_count / max(words, 1)
    long_pauses = sum(1 for seg in transcript if seg.get("gap", 0) and seg["gap"] > 1.5)
    return {
        "words_per_minute": round(words_per_minute, 2),
        "filler_ratio": round(filler_ratio, 3),
        "long_pauses": long_pauses,
        "word_count": words,
    }
