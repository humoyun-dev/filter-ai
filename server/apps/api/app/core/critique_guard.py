from __future__ import annotations

import re
from typing import List, Tuple

from apps.api.app.integrations.llm.base import IdeaScoreOutput, PitchCoachTipsOutput, WeaknessItem

BANNED_WORDS = [
    "great",
    "awesome",
    "amazing",
    "excellent",
    "good job",
    "well done",
    "super",
    "fantastic",
    "zo'r",
    "zor",
    "ajoyib",
    "gap yo'q",
    "barakalla",
    "yaxshi ish",
]


def _contains_praise(text: str) -> bool:
    lower = text.lower()
    return any(word in lower for word in BANNED_WORDS)


def _filter_praise_from_list(items: List[str]) -> List[str]:
    return [i for i in items if not _contains_praise(i)]


def _filter_weaknesses(items: List[WeaknessItem]) -> List[WeaknessItem]:
    cleaned = []
    for w in items:
        combined = f"{w.issue} {w.evidence} {w.fix}".lower()
        if any(word in combined for word in BANNED_WORDS):
            continue
        cleaned.append(w)
    return cleaned


def guard_idea_output(output: IdeaScoreOutput) -> Tuple[bool, IdeaScoreOutput, List[str]]:
    violations: List[str] = []
    data = output.model_copy()

    data.top_weaknesses = _filter_weaknesses(list(data.top_weaknesses))
    data.funding_killers = _filter_praise_from_list(list(data.funding_killers))
    data.validation_plan_7d = list(data.validation_plan_7d)

    if len(data.top_weaknesses) < 5:
        violations.append("LLM_TOO_FEW_WEAKNESSES")
    if len(data.funding_killers) < 3:
        violations.append("LLM_TOO_FEW_FUNDING_KILLERS")
    if len(data.validation_plan_7d) < 7:
        violations.append("LLM_TOO_SHORT_PLAN")

    text_blob = str(data.model_dump()).lower()
    if any(word in text_blob for word in BANNED_WORDS):
        violations.append("LLM_PRAISE_DETECTED")

    return (len(violations) == 0), data, violations


def guard_pitch_output(output: PitchCoachTipsOutput) -> Tuple[bool, PitchCoachTipsOutput, List[str]]:
    violations: List[str] = []
    data = output.model_copy()
    data.top_issues = _filter_weaknesses(list(data.top_issues))
    data.pressure_questions = _filter_praise_from_list(list(data.pressure_questions))
    data.practice_plan_7d = list(data.practice_plan_7d)

    if len(data.top_issues) < 5:
        violations.append("LLM_TOO_FEW_ISSUES")
    if len(data.pressure_questions) < 5:
        violations.append("LLM_TOO_FEW_PRESSURE_QUESTIONS")
    if len(data.practice_plan_7d) < 7:
        violations.append("LLM_TOO_SHORT_PLAN")

    text_blob = str(data.model_dump()).lower()
    if any(word in text_blob for word in BANNED_WORDS):
        violations.append("LLM_PRAISE_DETECTED")

    return (len(violations) == 0), data, violations
