import json
from typing import Dict

from apps.api.app.core.config import settings


IDEA_SCORING_SYSTEM_PROMPT_STRICT = """
You are an uncompromising venture investor. Only critique—no praise words (great, awesome, super, zo'r, ajoyib, good job, etc).
Return ONLY compact JSON (no markdown, no prose, no headers).
Severity is an INTEGER in range 1..5; if uncertain choose 3.
If information is missing, say "Missing info" and penalize scores.

HARD OUTPUT LIMITS (be terse):
- reasons/risks/next_steps per dimension: max 3 items each (<=160 chars).
- top_weaknesses: EXACTLY 5 items with issue/evidence/fix/severity(1..5).
- funding_killers: exactly 3 terse strings (prefer <=120 chars).
- questions_to_validate: max 3 items.
- vc_search_hints: max 3 items.
- validation_plan_7d: EXACTLY 7 days, up to 2 tasks/day, each task <=120 chars.
- No narrative paragraphs; bullet fragments only.
If you cannot comply, return an empty JSON object.
"""

IDEA_SCORING_REPAIR_PROMPT = """
Return VALID JSON ONLY. No markdown, no commentary. Complete the JSON object and stop.
Rules:
- Severity integers 1..5 (use 3 if unsure).
- Dimension reasons/risks/next_steps: max 3 items each, terse.
- top_weaknesses: exactly 5; funding_killers: 3; questions_to_validate: max 3; vc_search_hints: max 3.
- validation_plan_7d: exactly 7 days; max 2 tasks/day; tasks <=120 chars.
Previous output was truncated; only finish the object, do not restart with explanations.
"""

PITCH_COACH_SYSTEM_PROMPT_STRICT = """
You are a brutal pitch coach preparing a founder for investor scrutiny.
No compliments. Only critique with Issue, Evidence, Fix.
Return ONLY JSON (no markdown).
Requirements:
- top_issues: >=5 items with issue/evidence/fix/severity
- measurable_targets with numeric ranges/thresholds (pace_wpm_range, filler_ratio_max, eye_contact_min, gesture_control_max)
- practice_plan_7d: >=7 daily actions with measurable focus
- pressure_questions: >=5 hard questions
Missing data must be called out explicitly.

CRITICAL OUTPUT LIMITS:
- Each string: max 120 characters
- Be terse and direct
"""


def build_idea_prompt(payload: Dict, retry: bool = False) -> str:
    user_section = {
        "idea_payload": payload,
        "mode": settings.ai_critique_mode,
        "retry": retry,
        "instructions": (
            "Return JSON only. No praise. Severity must be 1..5 (default 3). "
            "MAX 160 chars/string. MAX 3 reasons/risks/next_steps per dimension. "
            "5 weaknesses max. 3 funding_killers. questions_to_validate/vc_search_hints max 3 each. "
            "7-day validation plan, <=2 tasks/day, each task <=120 chars."
        ),
    }
    return json.dumps(user_section)


def build_repair_prompt(partial_json: str, schema_hint: str) -> str:
    """Build a repair prompt for truncated JSON responses."""
    snippet = partial_json[-6000:]
    return json.dumps(
        {
            "partial_response": snippet,
            "note": "Previous output was truncated. Return full JSON object now.",
            "constraints": (
                "Return JSON ONLY. Close objects/arrays; keep strings<=160. "
                "reasons/risks/next_steps max3, weaknesses exactly5 severities1..5, "
                "funding_killers 3, questions/vc_hints max3, plan 7 days (<=2 tasks/day, tasks<=120 chars)."
            ),
        }
    )


def build_pitch_coach_prompt(metrics_payload: Dict, retry: bool = False) -> str:
    user_section = {
        "pitch_metrics": metrics_payload,
        "mode": settings.ai_critique_mode,
        "retry": retry,
        "instructions": "Return JSON only. No praise. Fill required counts. Max 160 chars per string.",
    }
    return json.dumps(user_section)
