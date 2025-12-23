import logging
from typing import Any, Dict, List, Optional, Tuple

from google import genai
from google.genai import types

from apps.api.app.integrations.llm.base import IdeaScoreOutput, LLMClient, PitchCoachTipsOutput
from apps.api.app.integrations.llm.prompts import SYSTEM_PROMPT
from apps.api.app.integrations.llm.prompts_critique import (
    IDEA_SCORING_REPAIR_PROMPT,
    IDEA_SCORING_SYSTEM_PROMPT_STRICT,
    build_idea_prompt,
    build_repair_prompt,
)
from apps.api.app.integrations.llm.prompts_pitch import (
    PITCH_COACHING_SYSTEM_PROMPT,
    build_pitch_coaching_prompt,
)
from apps.api.app.integrations.llm.schema_builder import build_idea_score_schema, build_pitch_coach_schema
from apps.api.app.integrations.llm.json_repair import try_extract_valid_json, is_json_truncated
from apps.api.app.core.config import settings
from apps.api.app.integrations.llm.gemini_compat import call_generate_content

logger = logging.getLogger(__name__)

MODEL_VERSION = "gemini-idea-scorer-v3"
FALLBACK_MODEL_VERSION = "gemini-idea-fallback-v1"
MAX_STRING_LENGTH = 160
MAX_TASK_LENGTH = 120
MAX_DIMENSION_ITEMS = 3
MAX_WEAKNESSES = 5
MAX_HINT_ITEMS = 3
MAX_FUNDING_KILLERS = 3


def _primary_max_tokens() -> int:
    configured = settings.gemini_max_output_tokens or 1536
    return max(768, min(configured, 1536))


def _repair_max_tokens() -> int:
    configured = settings.gemini_max_output_tokens or 1536
    return max(512, min(configured, 1024))


def _clamp_float(value: Any, lower: float, upper: float, default: float) -> float:
    try:
        num = float(value)
    except (TypeError, ValueError):
        return default
    return max(lower, min(upper, num))


def _clamp_int(value: Any, lower: int, upper: int, default: int) -> int:
    try:
        num = int(value)
    except (TypeError, ValueError):
        return default
    return max(lower, min(upper, num))


def _trim_text(value: Any, limit: int = MAX_STRING_LENGTH) -> str:
    if isinstance(value, str):
        text = value
    elif value is not None:
        text = str(value)
    else:
        text = ""
    return text.strip()[:limit]


def _clean_str_list(values: Any, max_len: int, limit: int = MAX_STRING_LENGTH) -> List[str]:
    items: List[str] = []
    if isinstance(values, list):
        for raw in values:
            text = _trim_text(raw, limit)
            if text:
                items.append(text)
            if len(items) >= max_len:
                break
    return items[:max_len]


def _default_funding_killers() -> List[str]:
    return [
        "No evidence customers will pay",
        "Differentiation vs competition unclear",
        "Unit economics not modeled",
    ][:MAX_FUNDING_KILLERS]


def _default_questions() -> List[str]:
    return [
        "What proof shows the problem is painful?",
        "Why will users switch from current options?",
        "What early metric shows willingness to pay?",
    ][:MAX_HINT_ITEMS]


def _default_vc_hints() -> List[str]:
    return ["seed", "b2b", "early traction"][:MAX_HINT_ITEMS]


def _sanitize_dimensions(raw_dims: Any) -> Tuple[Dict[str, dict], List[str]]:
    notes = set()
    result: Dict[str, dict] = {}
    source = raw_dims if isinstance(raw_dims, dict) else {}
    for name in ["market", "innovation", "problem", "team", "investment"]:
        dim_data = source.get(name, {}) if isinstance(source, dict) else {}
        if not isinstance(dim_data, dict):
            dim_data = {}
        dim = {
            "score": _clamp_float(dim_data.get("score"), 0, 10, 1.0),
            "reasons": _clean_str_list(dim_data.get("reasons"), MAX_DIMENSION_ITEMS),
            "risks": _clean_str_list(dim_data.get("risks"), MAX_DIMENSION_ITEMS),
            "next_steps": _clean_str_list(dim_data.get("next_steps"), MAX_DIMENSION_ITEMS),
        }
        for key in ["reasons", "risks", "next_steps"]:
            if isinstance(dim_data.get(key), list) and len(dim_data[key]) > MAX_DIMENSION_ITEMS:
                notes.add("trimmed_dimension_lists")
        result[name] = dim
    return result, sorted(notes)


def _heuristic_weaknesses(idea_payload: Dict) -> List[dict]:
    payload = idea_payload or {}
    weaknesses: List[dict] = []

    def add(issue: str, evidence: str, fix: str, severity: int) -> None:
        weaknesses.append(
            {
                "issue": _trim_text(issue),
                "evidence": _trim_text(evidence),
                "fix": _trim_text(fix),
                "severity": _clamp_int(severity, 1, 5, 3),
            }
        )

    if not (payload.get("monetization") or payload.get("revenue")):
        add(
            "Monetization unclear",
            "No monetization or pricing details provided",
            "Draft a simple pricing sheet and test with 5 prospects",
            4,
        )
    if not payload.get("team"):
        add(
            "Team credibility not shown",
            "Team data missing or lacks domain experience",
            "Add a domain expert/advisor with relevant track record",
            3,
        )
    if not (payload.get("competition") or payload.get("competitors")):
        add(
            "Competition unmapped",
            "No competitor list or alternatives provided",
            "Map 3 competitors with feature/price gaps",
            3,
        )
    if not payload.get("traction"):
        add(
            "Traction unproven",
            "No traction metrics or user signals shared",
            "Collect 3 proof points from recent discovery calls",
            3,
        )
    if not payload.get("problem"):
        add(
            "Problem definition weak",
            "Problem statement missing or too vague",
            "Write a clear problem statement and quantify pain",
            3,
        )

    fallback = [
        (
            "Go-to-market unclear",
            "ICP or channels not described",
            "Pick 1 ICP and test 1 acquisition channel this week",
            3,
        ),
        (
            "Evidence missing",
            "Payload lacks specific evidence or metrics",
            "Add quotes/metrics from at least 5 interviews",
            3,
        ),
    ]
    for issue, evidence, fix, severity in fallback:
        if len(weaknesses) >= MAX_WEAKNESSES:
            break
        add(issue, evidence, fix, severity)

    if not weaknesses:
        add(
            "Insufficient detail",
            "LLM output missing weaknesses",
            "Provide concise issues with evidence and fixes",
            3,
        )

    while len(weaknesses) < MAX_WEAKNESSES:
        weaknesses.append(weaknesses[-1])

    return weaknesses[:MAX_WEAKNESSES]


def _sanitize_weaknesses(raw_weaknesses: Any, idea_payload: Dict) -> Tuple[List[dict], List[str]]:
    notes = set()
    cleaned: List[dict] = []
    if isinstance(raw_weaknesses, list):
        for item in raw_weaknesses:
            if not isinstance(item, dict):
                continue
            severity_raw = item.get("severity")
            severity = _clamp_int(severity_raw, 1, 5, 3)
            if severity_raw not in (None, severity):
                notes.add("severity_clamped")
            cleaned.append(
                {
                    "issue": _trim_text(item.get("issue")),
                    "evidence": _trim_text(item.get("evidence")),
                    "fix": _trim_text(item.get("fix")),
                    "severity": severity,
                }
            )
            if len(cleaned) >= MAX_WEAKNESSES:
                break
        if len(raw_weaknesses) > MAX_WEAKNESSES:
            notes.add("trimmed_weaknesses")
    if len(cleaned) < MAX_WEAKNESSES:
        padded = _heuristic_weaknesses(idea_payload)
        for item in padded:
            if len(cleaned) >= MAX_WEAKNESSES:
                break
            cleaned.append(item)
        notes.add("padded_weaknesses")
    return cleaned[:MAX_WEAKNESSES], sorted(notes)


def _default_validation_plan(weaknesses: List[dict]) -> List[dict]:
    focuses = [
        "Validate problem and ICP",
        "Test willingness to pay",
        "Map competition",
        "Prototype feedback",
        "Unit economics check",
        "Channel smoke test",
        "Summarize learnings",
    ]
    actions = [
        "Run 2 ICP calls on pain severity",
        "Share pricing sheet with 3 prospects",
        "Compare against 3 competitors",
        "Show clickable mock to 3 users",
        "Model simple unit economics for 1 use-case",
        "Test 1 acquisition channel with 10 outreaches",
        "Compile learning doc and next steps",
    ]
    metrics = [
        "2 calls",
        "3 pricing responses",
        "3 comparisons",
        "3 feedback notes",
        "Unit economics draft",
        "10 outreaches",
        "Summary doc",
    ]
    plan = []
    for idx in range(7):
        focus = focuses[idx] if idx < len(focuses) else "Validation work"
        action = actions[idx] if idx < len(actions) else "Run 2 user calls"
        metric = metrics[idx] if idx < len(metrics) else "Complete"
        plan.append(
            {
                "day": idx + 1,
                "focus": _trim_text(focus),
                "action": _trim_text(action, MAX_TASK_LENGTH),
                "metric": _trim_text(metric),
            }
        )
    return plan


def _sanitize_validation_plan(raw_plan: Any, weaknesses: List[dict]) -> Tuple[List[dict], List[str]]:
    notes = set()
    plan: List[dict] = []
    if isinstance(raw_plan, list):
        for idx, item in enumerate(raw_plan[:7]):
            if not isinstance(item, dict):
                continue
            plan.append(
                {
                    "day": _clamp_int(item.get("day"), 1, 7, idx + 1),
                    "focus": _trim_text(
                        item.get("focus") or (weaknesses[idx]["issue"] if idx < len(weaknesses) else "Validation focus")
                    ),
                    "action": _trim_text(item.get("action") or "Run 2 user calls", MAX_TASK_LENGTH),
                    "metric": _trim_text(item.get("metric") or "2 calls"),
                }
            )
    defaults = _default_validation_plan(weaknesses)
    while len(plan) < 7 and defaults:
        plan.append(defaults[len(plan)])
        notes.add("padded_plan")
    if len(plan) > 7:
        plan = plan[:7]
        notes.add("trimmed_plan")
    return plan, sorted(notes)


def sanitize_idea_score_payload(data: Dict, idea_payload: Optional[Dict] = None) -> Tuple[dict, List[str]]:
    payload = data or {}
    notes = set()

    dimensions, dimension_notes = _sanitize_dimensions(payload.get("dimensions"))
    notes.update(dimension_notes)

    weaknesses, weakness_notes = _sanitize_weaknesses(payload.get("top_weaknesses"), idea_payload or {})
    notes.update(weakness_notes)

    funding_killers = _clean_str_list(payload.get("funding_killers"), MAX_FUNDING_KILLERS)
    if len(funding_killers) < MAX_FUNDING_KILLERS:
        funding_killers += _default_funding_killers()[len(funding_killers) :]
        notes.add("padded_funding_killers")

    questions_to_validate = _clean_str_list(payload.get("questions_to_validate"), MAX_HINT_ITEMS)
    if not questions_to_validate:
        questions_to_validate = _default_questions()
        notes.add("padded_questions")

    vc_search_hints = _clean_str_list(payload.get("vc_search_hints"), MAX_HINT_ITEMS)
    if not vc_search_hints:
        vc_search_hints = _default_vc_hints()
        notes.add("padded_vc_hints")

    validation_plan_7d, plan_notes = _sanitize_validation_plan(payload.get("validation_plan_7d"), weaknesses)
    notes.update(plan_notes)

    overall_score = _clamp_float(payload.get("overall_score"), 0, 10, 1.0)
    if "overall_score" in payload and payload.get("overall_score") != overall_score:
        notes.add("score_clamped")

    sanitized = {
        "model_version": _trim_text(payload.get("model_version") or MODEL_VERSION),
        "sector_label": _trim_text(payload.get("sector_label") or "Undefined"),
        "overall_score": overall_score,
        "dimensions": dimensions,
        "questions_to_validate": questions_to_validate[:MAX_HINT_ITEMS],
        "vc_search_hints": vc_search_hints[:MAX_HINT_ITEMS],
        "top_weaknesses": weaknesses,
        "funding_killers": funding_killers[:MAX_FUNDING_KILLERS],
        "validation_plan_7d": validation_plan_7d,
    }

    return sanitized, sorted(notes)


# Schema hint for repair prompt
SCHEMA_HINT = """Required fields: model_version(str), sector_label(str), overall_score(0-10),
dimensions(market/innovation/problem/team/investment each with score/reasons/risks/next_steps max3 items),
questions_to_validate(list<=3), vc_search_hints(list<=3), top_weaknesses(5 items with issue/evidence/fix/severity 1-5),
funding_killers(3 strings), validation_plan_7d(7 items with day/focus/action/metric)"""


class GeminiLLMClient(LLMClient):
    def __init__(self) -> None:
        if not settings.gemini_api_key:
            raise ValueError("GEMINI_API_KEY missing")
        self.client = genai.Client(api_key=settings.gemini_api_key)

    def score_idea(self, idea_payload: Dict, retry: bool = False) -> IdeaScoreOutput:
        """
        Score an idea with automatic repair retry on truncation.
        """
        token_budget = _primary_max_tokens()
        ai_meta: Dict[str, Optional[str | bool]] = {
            "ai_used": True,
            "ai_provider": settings.llm_provider or "gemini",
            "ai_error_code": None,
            "ai_error_message": None,
        }
        logger.info(
            "Gemini config: max_output_tokens=%d (configured=%s), timeout=%d, model=%s, attempt=%d",
            token_budget,
            settings.gemini_max_output_tokens,
            settings.gemini_timeout_s,
            settings.gemini_model,
            2 if retry else 1,
        )
        
        # First attempt
        text, finish_reason = self._call_gemini(idea_payload, retry=retry, token_budget=token_budget)
        
        # Try to parse response
        result, error = self._try_parse_and_sanitize(text, finish_reason, idea_payload, ai_meta)
        if result:
            logger.info("Gemini response parsed successfully on first attempt")
            return result
        
        # If truncated or invalid, attempt repair
        logger.warning(
            "First attempt failed (finish_reason=%s, error=%s). Attempting repair...",
            finish_reason, error
        )
        
        repair_text, repair_finish_reason = self._call_repair(text, token_budget=_repair_max_tokens())
        if is_json_truncated(text, finish_reason):
            ai_meta["ai_error_code"] = ai_meta.get("ai_error_code") or "LLM_TRUNCATED"
        elif not ai_meta.get("ai_error_code"):
            ai_meta["ai_error_code"] = "LLM_REPAIR"
        
        result, repair_error = self._try_parse_and_sanitize(
            repair_text, repair_finish_reason, idea_payload, ai_meta
        )
        if result:
            ai_meta["ai_error_code"] = "LLM_REPAIRED"
            if repair_error and not ai_meta.get("ai_error_message"):
                ai_meta["ai_error_message"] = repair_error
            logger.info("Gemini response parsed successfully after repair")
            return self._apply_metadata(result, ai_meta)
        
        # Final failure
        fallback_error = repair_error or error or "Unable to parse Gemini response"
        logger.error(
            "Repair attempt failed. finish_reason=%s, error=%s, text_preview=%s",
            repair_finish_reason, fallback_error, (repair_text or "")[:300]
        )
        truncated = is_json_truncated(text, finish_reason) or is_json_truncated(repair_text, repair_finish_reason)
        fallback_code = ai_meta.get("ai_error_code") or ("LLM_TRUNCATED" if truncated else "LLM_SCHEMA_INVALID")
        return self._fallback_output(idea_payload, fallback_code, fallback_error, ai_meta)

    def _call_gemini(
        self, idea_payload: Dict, retry: bool = False, token_budget: Optional[int] = None
    ) -> Tuple[str, Optional[str]]:
        """Make a Gemini API call and return (text, finish_reason)."""
        payload_text = build_idea_prompt(idea_payload, retry=retry)
        system_prompt = (
            IDEA_SCORING_SYSTEM_PROMPT_STRICT if settings.ai_critique_mode == "strict" else SYSTEM_PROMPT
        )
        config = types.GenerateContentConfig(
            temperature=settings.gemini_temperature,
            max_output_tokens=token_budget or _primary_max_tokens(),
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_schema=build_idea_score_schema(),
        )
        response = call_generate_content(
            self.client,
            model=settings.gemini_model,
            contents=[payload_text],
            config=config,
            timeout_s=settings.gemini_timeout_s,
        )
        
        text = response.text or ""
        finish_reason = None
        
        if hasattr(response, "candidates") and response.candidates:
            candidate = response.candidates[0]
            finish_reason = str(getattr(candidate, "finish_reason", ""))
        
        logger.info("Gemini response: finish_reason=%s, length=%d", finish_reason, len(text))
        return text, finish_reason

    def _call_repair(self, partial_json: str, token_budget: Optional[int] = None) -> Tuple[str, Optional[str]]:
        """Call Gemini with repair prompt to fix truncated JSON."""
        repair_prompt = build_repair_prompt(partial_json, SCHEMA_HINT)
        
        repair_tokens = token_budget or _repair_max_tokens()
        config = types.GenerateContentConfig(
            temperature=0.0,  # Deterministic for repair
            max_output_tokens=repair_tokens,
            system_instruction=IDEA_SCORING_REPAIR_PROMPT,
            response_mime_type="application/json",
            response_schema=build_idea_score_schema(),
        )
        
        response = call_generate_content(
            self.client,
            model=settings.gemini_model,
            contents=[repair_prompt],
            config=config,
            timeout_s=settings.gemini_timeout_s,
        )
        
        text = response.text or ""
        finish_reason = None
        
        if hasattr(response, "candidates") and response.candidates:
            candidate = response.candidates[0]
            finish_reason = str(getattr(candidate, "finish_reason", ""))
        
        logger.info("Repair response: finish_reason=%s, length=%d", finish_reason, len(text))
        return text, finish_reason

    def _try_parse_and_sanitize(
        self,
        text: str,
        finish_reason: Optional[str],
        idea_payload: Dict,
        ai_meta: Dict[str, Optional[str | bool]],
    ) -> Tuple[Optional[IdeaScoreOutput], str]:
        """
        Try to parse and sanitize response text into IdeaScoreOutput.
        Returns (result, error_message).
        """
        if not text:
            ai_meta["ai_error_code"] = ai_meta.get("ai_error_code") or "LLM_EMPTY"
            ai_meta["ai_error_message"] = ai_meta.get("ai_error_message") or "Empty response"
            return None, "Empty response"

        truncated = is_json_truncated(text, finish_reason)
        parsed, parse_error = try_extract_valid_json(text)
        if not parsed:
            if truncated:
                ai_meta["ai_error_code"] = ai_meta.get("ai_error_code") or "LLM_TRUNCATED"
            if parse_error and not ai_meta.get("ai_error_message"):
                ai_meta["ai_error_message"] = parse_error
            return None, parse_error or "JSON parse failed"

        sanitized, notes = sanitize_idea_score_payload(parsed, idea_payload)
        if truncated and not ai_meta.get("ai_error_code"):
            ai_meta["ai_error_code"] = "LLM_TRUNCATED"
        if notes:
            ai_meta["ai_error_code"] = ai_meta.get("ai_error_code") or "LLM_SANITIZED"
            ai_meta["ai_error_message"] = ai_meta.get("ai_error_message") or "; ".join(sorted(set(notes)))

        try:
            output = IdeaScoreOutput.model_validate(sanitized)
            return self._apply_metadata(output, ai_meta), ""
        except Exception as exc:
            message = str(exc)
            ai_meta["ai_error_code"] = ai_meta.get("ai_error_code") or "LLM_SCHEMA_INVALID"
            ai_meta["ai_error_message"] = ai_meta.get("ai_error_message") or message
            return None, message

    def _apply_metadata(self, output: IdeaScoreOutput, ai_meta: Dict[str, Optional[str | bool]]) -> IdeaScoreOutput:
        return output.model_copy(
            update={
                "ai_used": True,
                "ai_provider": ai_meta.get("ai_provider") or "gemini",
                "ai_error_code": ai_meta.get("ai_error_code"),
                "ai_error_message": ai_meta.get("ai_error_message"),
            }
        )

    def _fallback_output(
        self,
        idea_payload: Dict,
        error_code: str,
        error_message: str,
        ai_meta: Dict[str, Optional[str | bool]],
    ) -> IdeaScoreOutput:
        base_payload = {
            "model_version": FALLBACK_MODEL_VERSION,
            "sector_label": "Undefined",
            "overall_score": 1.0,
        }
        sanitized, _ = sanitize_idea_score_payload(base_payload, idea_payload)
        ai_meta["ai_error_code"] = error_code
        ai_meta["ai_error_message"] = error_message
        return self._apply_metadata(IdeaScoreOutput.model_validate(sanitized), ai_meta)

    def coach_pitch(
        self,
        metrics: Dict,
        scores: Dict,
        transcript: Optional[str],
        warnings: List[Dict],
    ) -> PitchCoachTipsOutput:
        """
        Call Gemini to generate pitch coaching feedback.
        
        This is a critique-first analysis that focuses on weaknesses
        and actionable improvements.
        """
        prompt = build_pitch_coaching_prompt(metrics, scores, transcript, warnings)
        prompt_length = len(prompt)
        
        logger.info(
            "Gemini pitch coaching request start",
            extra={
                "session_id": metrics.get("session_id"),
                "prompt_length": prompt_length,
                "token_budget": _primary_max_tokens(),
                "model": settings.gemini_model,
            }
        )
        
        config = types.GenerateContentConfig(
            temperature=settings.gemini_temperature,
            max_output_tokens=_primary_max_tokens(),
            system_instruction=PITCH_COACHING_SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=build_pitch_coach_schema(),
        )
        
        response = call_generate_content(
            self.client,
            model=settings.gemini_model,
            contents=[prompt],
            config=config,
            timeout_s=settings.gemini_timeout_s,
        )
        
        text = response.text or ""
        finish_reason = None
        
        if hasattr(response, "candidates") and response.candidates:
            candidate = response.candidates[0]
            finish_reason = str(getattr(candidate, "finish_reason", ""))
        
        logger.info(
            "Gemini pitch coaching response",
            extra={
                "finish_reason": finish_reason,
                "response_length": len(text),
            }
        )
        
        # Parse response
        if not text:
            raise RuntimeError("GEMINI_EMPTY_RESPONSE")
        
        # Try direct parse
        try:
            return PitchCoachTipsOutput.model_validate_json(text)
        except Exception as e:
            # Try JSON extraction
            parsed, extract_error = try_extract_valid_json(text)
            if parsed:
                try:
                    return PitchCoachTipsOutput.model_validate(parsed)
                except Exception as ve:
                    logger.error(f"Pitch coaching schema validation failed: {ve}")
                    raise RuntimeError(f"GEMINI_SCHEMA_INVALID: {ve}")
            logger.error(f"Pitch coaching JSON parse failed: {e}, extract_error: {extract_error}")
            raise RuntimeError(f"GEMINI_PARSE_FAILED: {e}")
