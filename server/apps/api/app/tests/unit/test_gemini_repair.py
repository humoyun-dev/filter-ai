import json

import pytest

from apps.api.app.integrations.llm.base import IdeaScoreOutput
from apps.api.app.integrations.llm.gemini import GeminiLLMClient


def _valid_output_json() -> str:
    dims = {
        key: {"score": 5, "reasons": ["a"], "risks": ["b"], "next_steps": ["c"]}
        for key in ["market", "innovation", "problem", "team", "investment"]
    }
    weaknesses = [
        {"issue": f"w{i}", "evidence": "e", "fix": "f", "severity": 3} for i in range(5)
    ]
    plan = [{"day": i + 1, "focus": "f", "action": "a", "metric": "m"} for i in range(7)]
    data = {
        "model_version": "m",
        "sector_label": "s",
        "overall_score": 5,
        "dimensions": dims,
        "questions_to_validate": [],
        "vc_search_hints": [],
        "top_weaknesses": weaknesses,
        "funding_killers": ["k1", "k2", "k3"],
        "validation_plan_7d": plan,
    }
    return json.dumps(data)


def test_truncated_response_triggers_repair(monkeypatch):
    # Avoid real init / network
    monkeypatch.setattr(GeminiLLMClient, "__init__", lambda self: None)
    client = GeminiLLMClient()

    call_counts = {"repair": 0}

    def fake_call_gemini(_payload, retry=False, token_budget=None):
        return ("", "MAX_TOKENS")

    def fake_call_repair(partial, token_budget=None):
        call_counts["repair"] += 1
        return (_valid_output_json(), None)

    client._call_gemini = fake_call_gemini  # type: ignore[attr-defined]
    client._call_repair = fake_call_repair  # type: ignore[attr-defined]

    result = client.score_idea({"title": "test"})
    assert call_counts["repair"] == 1
    assert isinstance(result, IdeaScoreOutput)
    assert result.model_version == "m"
    assert result.ai_error_code == "LLM_REPAIRED"
