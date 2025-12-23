import pytest

from apps.api.app.integrations.llm.base import IdeaScoreOutput
from apps.api.app.integrations.llm.gemini import GeminiLLMClient, sanitize_idea_score_payload


def _base_payload() -> dict:
    dims = {
        key: {"score": 5, "reasons": ["a"], "risks": ["b"], "next_steps": ["c"]}
        for key in ["market", "innovation", "problem", "team", "investment"]
    }
    weaknesses = [
        {"issue": f"w{i}", "evidence": "e", "fix": "f", "severity": 3} for i in range(5)
    ]
    plan = [{"day": i + 1, "focus": "f", "action": "a", "metric": "m"} for i in range(7)]
    return {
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


def test_severity_clamping():
    payload = _base_payload()
    payload["top_weaknesses"][0]["severity"] = 10

    sanitized, notes = sanitize_idea_score_payload(payload, {})

    assert sanitized["top_weaknesses"][0]["severity"] == 5
    assert "severity_clamped" in notes
    IdeaScoreOutput.model_validate(sanitized)


def test_array_trimming():
    payload = _base_payload()
    payload["dimensions"]["market"]["reasons"] = [f"r{i}" for i in range(6)]
    payload["top_weaknesses"].append({"issue": "extra", "evidence": "e", "fix": "f", "severity": 3})

    sanitized, notes = sanitize_idea_score_payload(payload, {})

    assert len(sanitized["dimensions"]["market"]["reasons"]) == 3
    assert len(sanitized["top_weaknesses"]) == 5
    assert "trimmed_dimension_lists" in notes
    assert "trimmed_weaknesses" in notes
    IdeaScoreOutput.model_validate(sanitized)


def test_truncated_json_repair_fallback(monkeypatch):
    monkeypatch.setattr(GeminiLLMClient, "__init__", lambda self: None)
    client = GeminiLLMClient()

    client._call_gemini = lambda payload, retry=False, token_budget=None: ('{"model_version":', "MAX_TOKENS")  # type: ignore[attr-defined]
    client._call_repair = lambda partial, token_budget=None: ("", "MAX_TOKENS")  # type: ignore[attr-defined]

    output = client.score_idea({"title": "fallback idea"})

    assert isinstance(output, IdeaScoreOutput)
    assert output.ai_error_code == "LLM_TRUNCATED"
    assert output.overall_score == 1.0
    assert output.sector_label == "Undefined"
    assert len(output.top_weaknesses) == 5
    assert output.ai_error_message
