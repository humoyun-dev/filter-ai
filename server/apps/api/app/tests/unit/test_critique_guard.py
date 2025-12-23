import asyncio

import pytest

from apps.api.app.core.critique_guard import guard_idea_output, guard_pitch_output
from apps.api.app.integrations.llm.base import DayPlan, IdeaScoreOutput, PitchCoachTipsOutput, WeaknessItem
from apps.api.app.integrations.llm.stub import StubLLMClient


def _minimal_idea_output():
    weaknesses = [
        WeaknessItem(issue="w1", evidence="e1", fix="f1", severity=3),
        WeaknessItem(issue="w2", evidence="e2", fix="f2", severity=3),
        WeaknessItem(issue="w3", evidence="e3", fix="f3", severity=3),
        WeaknessItem(issue="w4", evidence="e4", fix="f4", severity=3),
        WeaknessItem(issue="w5", evidence="e5", fix="f5", severity=3),
    ]
    plan = [DayPlan(day=i + 1, focus="x", action="y", metric="z") for i in range(7)]
    return IdeaScoreOutput(
        model_version="test",
        sector_label="General",
        overall_score=5.0,
        dimensions={
            "market": {"score": 5, "reasons": [], "risks": [], "next_steps": []},
            "innovation": {"score": 5, "reasons": [], "risks": [], "next_steps": []},
            "problem": {"score": 5, "reasons": [], "risks": [], "next_steps": []},
            "team": {"score": 5, "reasons": [], "risks": [], "next_steps": []},
            "investment": {"score": 5, "reasons": [], "risks": [], "next_steps": []},
        },
        questions_to_validate=[],
        vc_search_hints=[],
        top_weaknesses=weaknesses,
        funding_killers=["a", "b", "c"],
        validation_plan_7d=plan,
    )


def test_guard_detects_praise_and_too_few():
    bad = _minimal_idea_output()
    bad.top_weaknesses[0].issue = "great job"
    bad.funding_killers = ["only1"]
    ok, cleaned, violations = guard_idea_output(bad)
    assert not ok
    assert "LLM_PRAISE_DETECTED" in violations or "LLM_TOO_FEW_FUNDING_KILLERS" in violations


def test_guard_passes_compliant_output():
    good = _minimal_idea_output()
    ok, cleaned, violations = guard_idea_output(good)
    assert ok
    assert not violations
    assert len(cleaned.top_weaknesses) >= 5


def test_stub_client_outputs_strict():
    client = StubLLMClient()
    out = client.score_idea({"title": "test"})
    ok, _, violations = guard_idea_output(out)
    text_blob = str(out.model_dump()).lower()
    assert "great" not in text_blob
    assert ok, f"violations: {violations}"


def test_guard_pitch_output():
    issues = [
        WeaknessItem(issue="pace", evidence="slow", fix="practice", severity=3) for _ in range(5)
    ]
    plan = [DayPlan(day=i + 1, focus="f", action="a", metric="m") for i in range(7)]
    pitch = PitchCoachTipsOutput(
        summary="critique",
        top_issues=issues,
        tips=["cut fillers"],
        practice_drills=[],
        measurable_targets={"pace_wpm_range_min": 140},
        practice_plan_7d=plan,
        pressure_questions=["q1", "q2", "q3", "q4", "q5"],
    )
    ok, _, violations = guard_pitch_output(pitch)
    assert ok
    assert not violations
