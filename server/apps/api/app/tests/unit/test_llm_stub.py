from apps.api.app.integrations.llm.stub import StubLLMClient
from apps.api.app.integrations.llm.validators import validate_idea_score


def test_stub_llm_schema_valid():
    client = StubLLMClient()
    output = client.score_idea({"title": "Test idea"})
    assert output.model_version.startswith("stub")
    assert 0 <= output.overall_score <= 10
    assert output.dimensions.market.score >= 0
    assert len(output.top_weaknesses) >= 5
    assert len(output.funding_killers) >= 3
    assert len(output.validation_plan_7d) >= 7
    assert "great" not in str(output.model_dump()).lower()
    # Compact constraints
    assert len(output.top_weaknesses) <= 7
    assert len(output.funding_killers) <= 5
    assert len(output.validation_plan_7d) == 7
    for w in output.top_weaknesses:
        assert len(w.issue) <= 160
        assert len(w.evidence) <= 160
        assert len(w.fix) <= 160
    for k in output.funding_killers:
        assert len(k) <= 160
    for day in output.validation_plan_7d:
        assert len(day.action) <= 120


def test_stub_llm_deterministic_and_validates():
    client = StubLLMClient()
    payload = {"title": "Consistent idea"}
    first = client.score_idea(payload)
    second = client.score_idea(payload)
    assert first.model_dump() == second.model_dump()

    validated = validate_idea_score(first.model_dump_json())
    assert validated.overall_score == first.overall_score
    assert set(validated.dimensions.model_dump().keys()) == {"market", "innovation", "problem", "team", "investment"}
    assert len(validated.top_weaknesses) >= 5
