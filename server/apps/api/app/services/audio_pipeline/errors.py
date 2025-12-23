from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class AudioPipelineError(Exception):
    code: str
    message: str
    hints: List[str] = field(default_factory=list)
    metadata: Optional[dict] = None

    def __str__(self) -> str:  # pragma: no cover - dataclass representation is enough
        return f"{self.code}: {self.message}"

    def to_warning(self) -> dict:
        warn = {"code": self.code, "message": self.message}
        if self.hints:
            warn["hints"] = self.hints
        if self.metadata:
            warn["meta"] = self.metadata
        return warn
