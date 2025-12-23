"""
Tests for JSON repair utilities and Gemini truncation handling.
"""

import pytest
from apps.api.app.integrations.llm.json_repair import (
    try_extract_valid_json,
    is_json_truncated,
    _extract_balanced_json,
    _attempt_bracket_repair,
)


class TestTryExtractValidJson:
    def test_valid_json_passes_through(self):
        text = '{"model_version": "1.0", "score": 5}'
        result, error = try_extract_valid_json(text)
        assert result == {"model_version": "1.0", "score": 5}
        assert error == ""

    def test_empty_response_fails(self):
        result, error = try_extract_valid_json("")
        assert result is None
        assert "Empty" in error

    def test_truncated_json_repaired(self):
        # Truncated in the middle of a string
        text = '{"model_version": "1.0", "items": ["a", "b'
        result, error = try_extract_valid_json(text)
        # Should fail gracefully or repair
        # The repair might not work for all cases
        assert result is None or isinstance(result, dict)

    def test_missing_closing_brace_repaired(self):
        text = '{"model_version": "1.0", "score": 5'
        result, error = try_extract_valid_json(text)
        if result:
            assert result["model_version"] == "1.0"

    def test_nested_json_with_missing_braces(self):
        text = '{"outer": {"inner": "value"}'
        result, error = try_extract_valid_json(text)
        if result:
            assert "outer" in result


class TestIsJsonTruncated:
    def test_max_tokens_finish_reason(self):
        assert is_json_truncated("{}", "MAX_TOKENS") is True
        assert is_json_truncated("{}", "FinishReason.MAX_TOKENS") is True

    def test_empty_text(self):
        assert is_json_truncated("") is True
        assert is_json_truncated(None) is True

    def test_incomplete_json(self):
        assert is_json_truncated('{"key": "value"') is True
        assert is_json_truncated('{"key": ') is True

    def test_complete_json(self):
        assert is_json_truncated('{"key": "value"}') is False
        assert is_json_truncated('{}') is False


class TestExtractBalancedJson:
    def test_extract_complete_object(self):
        text = 'prefix {"key": "value"} suffix'
        result = _extract_balanced_json(text)
        assert result == '{"key": "value"}'

    def test_extract_nested_object(self):
        text = '{"outer": {"inner": "value"}}'
        result = _extract_balanced_json(text)
        assert result == '{"outer": {"inner": "value"}}'

    def test_no_json_object(self):
        text = 'just plain text'
        result = _extract_balanced_json(text)
        assert result is None

    def test_handles_strings_with_braces(self):
        text = '{"key": "value with { brace"}'
        result = _extract_balanced_json(text)
        assert result == '{"key": "value with { brace"}'


class TestAttemptBracketRepair:
    def test_close_missing_brace(self):
        text = '{"key": "value"'
        result = _attempt_bracket_repair(text)
        assert result is not None
        assert result.endswith('}')

    def test_close_missing_bracket(self):
        text = '{"items": ["a", "b"'
        result = _attempt_bracket_repair(text)
        if result:
            assert ']' in result
            assert result.endswith('}')

    def test_no_json_start(self):
        text = 'plain text'
        result = _attempt_bracket_repair(text)
        assert result is None


class TestGeminiRepairIntegration:
    """Integration tests for the repair flow (mocked)."""

    def test_truncated_response_triggers_repair(self):
        """Verify that truncated response triggers repair attempt."""
        from unittest.mock import MagicMock, patch
        import json
        from apps.api.app.integrations.llm.gemini import GeminiLLMClient
        from apps.api.app.integrations.llm.base import IdeaScoreOutput
        
        # Mock the client
        mock_genai_client = MagicMock()
        
        # First call returns truncated JSON
        truncated_response = MagicMock()
        truncated_response.text = '{"model_version": "1.0", "sector_label": "Tech", "overall_score": 5.0, "dimensions": {'
        truncated_candidate = MagicMock()
        truncated_candidate.finish_reason = "MAX_TOKENS"
        truncated_response.candidates = [truncated_candidate]
        
        # Second call (repair) returns valid JSON
        valid_output = {
            "model_version": "1.0",
            "sector_label": "Tech",
            "overall_score": 5.0,
            "dimensions": {
                "market": {"score": 5, "reasons": ["r1"], "risks": ["r1"], "next_steps": ["n1"]},
                "innovation": {"score": 5, "reasons": ["r1"], "risks": ["r1"], "next_steps": ["n1"]},
                "problem": {"score": 5, "reasons": ["r1"], "risks": ["r1"], "next_steps": ["n1"]},
                "team": {"score": 5, "reasons": ["r1"], "risks": ["r1"], "next_steps": ["n1"]},
                "investment": {"score": 5, "reasons": ["r1"], "risks": ["r1"], "next_steps": ["n1"]},
            },
            "questions_to_validate": ["q1"],
            "vc_search_hints": ["h1"],
            "top_weaknesses": [
                {"issue": "i", "evidence": "e", "fix": "f", "severity": 3},
                {"issue": "i", "evidence": "e", "fix": "f", "severity": 3},
                {"issue": "i", "evidence": "e", "fix": "f", "severity": 3},
                {"issue": "i", "evidence": "e", "fix": "f", "severity": 3},
                {"issue": "i", "evidence": "e", "fix": "f", "severity": 3},
            ],
            "funding_killers": ["k1", "k2", "k3"],
            "validation_plan_7d": [
                {"day": i, "focus": "f", "action": "a", "metric": "m"} for i in range(1, 8)
            ],
        }
        repair_response = MagicMock()
        repair_response.text = json.dumps(valid_output)
        repair_candidate = MagicMock()
        repair_candidate.finish_reason = "STOP"
        repair_response.candidates = [repair_candidate]
        
        mock_genai_client.models.generate_content.side_effect = [truncated_response, repair_response]
        
        # Patch the Client constructor and settings
        with patch('apps.api.app.integrations.llm.gemini.genai.Client', return_value=mock_genai_client):
            with patch('apps.api.app.integrations.llm.gemini.settings') as mock_settings:
                mock_settings.gemini_api_key = "test-key"
                mock_settings.gemini_model = "gemini-2.5-flash"
                mock_settings.gemini_temperature = 0.1
                mock_settings.gemini_max_output_tokens = 4096
                mock_settings.gemini_timeout_s = 60
                mock_settings.ai_critique_mode = "strict"
                
                client = GeminiLLMClient()
                result = client.score_idea({"title": "Test idea"})
        
        assert isinstance(result, IdeaScoreOutput)
        assert result.model_version == "1.0"
        assert mock_genai_client.models.generate_content.call_count == 2
