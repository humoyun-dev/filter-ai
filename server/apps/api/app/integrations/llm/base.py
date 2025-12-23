from abc import ABC, abstractmethod
from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class DimensionScore(BaseModel):
    score: float = Field(ge=0, le=10)
    reasons: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    next_steps: List[str] = Field(default_factory=list)


class Dimensions(BaseModel):
    market: DimensionScore
    innovation: DimensionScore
    problem: DimensionScore
    team: DimensionScore
    investment: DimensionScore


class WeaknessItem(BaseModel):
    issue: str
    evidence: str
    fix: str
    severity: int = Field(ge=1, le=5)


class DayPlan(BaseModel):
    day: int = Field(ge=1, le=7)
    focus: str
    action: str
    metric: str


class IdeaScoreOutput(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    model_version: str
    sector_label: str
    overall_score: float = Field(ge=0, le=10)
    dimensions: Dimensions
    questions_to_validate: List[str] = Field(default_factory=list)
    vc_search_hints: List[str] = Field(default_factory=list)
    top_weaknesses: List[WeaknessItem] = Field(min_length=5)
    funding_killers: List[str] = Field(min_length=3)
    validation_plan_7d: List[DayPlan] = Field(min_length=7)
    ai_used: Optional[bool] = None
    ai_provider: Optional[str] = None
    ai_error_code: Optional[str] = None
    ai_error_message: Optional[str] = None


class PitchCoachTipsOutput(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    summary: str
    top_issues: List[WeaknessItem] = Field(min_length=5)
    tips: List[str] = Field(default_factory=list)
    practice_drills: List[str] = Field(default_factory=list)
    measurable_targets: Dict[str, float] = Field(default_factory=dict)
    practice_plan_7d: List[DayPlan] = Field(min_length=7)
    pressure_questions: List[str] = Field(min_length=5)


class LLMClient(ABC):
    @abstractmethod
    def score_idea(self, idea_payload: Dict, retry: bool = False) -> IdeaScoreOutput:
        raise NotImplementedError

    def coach_pitch(self, metrics_payload: Dict) -> Optional[PitchCoachTipsOutput]:
        return None
