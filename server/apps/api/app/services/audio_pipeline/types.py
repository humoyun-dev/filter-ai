from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class AudioStats:
    duration_sec: Optional[float] = None
    mean_volume_db: Optional[float] = None
    peak_volume_db: Optional[float] = None
    clip_ratio: Optional[float] = None
    codec: Optional[str] = None
    source: Optional[str] = None


@dataclass
class TranscriptResult:
    text: str
    language: Optional[str]
    confidence: Optional[float]
    speech_duration_sec: Optional[float]
    vad_removed_sec: Optional[float]
    model_used: Optional[str]
    pass_used: int
    segments: List[dict] = field(default_factory=list)
    warnings: List[dict] = field(default_factory=list)


@dataclass
class PipelineWarning:
    code: str
    message: str
    hints: List[str] = field(default_factory=list)
