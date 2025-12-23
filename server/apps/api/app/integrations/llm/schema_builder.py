"""
Build Gemini-compatible schemas from Pydantic models.

The google-genai SDK doesn't support $ref or $defs in schemas,
so we need to inline all nested types into a flat schema structure.
"""

from google.genai import types


def _dimension_score_schema() -> types.Schema:
    """Schema for a single dimension score."""
    return types.Schema(
        type="OBJECT",
        properties={
            "score": types.Schema(type="NUMBER"),
            "reasons": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "risks": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "next_steps": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
        },
        required=["score", "reasons", "risks", "next_steps"],
    )


def _dimensions_schema() -> types.Schema:
    """Schema for all dimensions."""
    return types.Schema(
        type="OBJECT",
        properties={
            "market": _dimension_score_schema(),
            "innovation": _dimension_score_schema(),
            "problem": _dimension_score_schema(),
            "team": _dimension_score_schema(),
            "investment": _dimension_score_schema(),
        },
        required=["market", "innovation", "problem", "team", "investment"],
    )


def _weakness_item_schema() -> types.Schema:
    return types.Schema(
        type="OBJECT",
        properties={
            "issue": types.Schema(type="STRING"),
            "evidence": types.Schema(type="STRING"),
            "fix": types.Schema(type="STRING"),
            "severity": types.Schema(type="INTEGER", description="Integer 1-5; use 3 if unsure"),
        },
        required=["issue", "evidence", "fix", "severity"],
    )


def _day_plan_schema() -> types.Schema:
    return types.Schema(
        type="OBJECT",
        properties={
            "day": types.Schema(type="INTEGER"),
            "focus": types.Schema(type="STRING"),
            "action": types.Schema(type="STRING"),
            "metric": types.Schema(type="STRING"),
        },
        required=["day", "focus", "action", "metric"],
    )


def build_idea_score_schema() -> types.Schema:
    """
    Build a Gemini-compatible schema for IdeaScoreOutput.
    
    This creates a flat schema without $ref or $defs that the
    google-genai SDK can properly serialize for the Gemini API.
    """
    return types.Schema(
        type="OBJECT",
        properties={
            "model_version": types.Schema(type="STRING"),
            "sector_label": types.Schema(type="STRING"),
            "overall_score": types.Schema(type="NUMBER"),
            "dimensions": _dimensions_schema(),
            "questions_to_validate": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "vc_search_hints": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
                description="Max 3 terse hints",
            ),
            "top_weaknesses": types.Schema(
                type="ARRAY",
                items=_weakness_item_schema(),
                description="Exactly 5 weaknesses with issue/evidence/fix/severity 1-5",
            ),
            "funding_killers": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "validation_plan_7d": types.Schema(
                type="ARRAY",
                items=_day_plan_schema(),
            ),
        },
        required=[
            "model_version",
            "sector_label", 
            "overall_score",
            "dimensions",
            "questions_to_validate",
            "vc_search_hints",
            "top_weaknesses",
            "funding_killers",
            "validation_plan_7d",
        ],
    )


def build_pitch_coach_schema() -> types.Schema:
    """
    Build a Gemini-compatible schema for PitchCoachTipsOutput.
    """
    return types.Schema(
        type="OBJECT",
        properties={
            "summary": types.Schema(type="STRING"),
            "top_issues": types.Schema(
                type="ARRAY",
                items=_weakness_item_schema(),
            ),
            "tips": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "practice_drills": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
            "measurable_targets": types.Schema(
                type="OBJECT",
                properties={
                    "pace_wpm_range_min": types.Schema(type="NUMBER"),
                    "pace_wpm_range_max": types.Schema(type="NUMBER"),
                    "filler_ratio_max": types.Schema(type="NUMBER"),
                    "eye_contact_min": types.Schema(type="NUMBER"),
                    "gesture_control_max": types.Schema(type="NUMBER"),
                    "long_pause_max": types.Schema(type="NUMBER"),
                },
            ),
            "practice_plan_7d": types.Schema(
                type="ARRAY",
                items=_day_plan_schema(),
            ),
            "pressure_questions": types.Schema(
                type="ARRAY",
                items=types.Schema(type="STRING"),
            ),
        },
        required=[
            "summary",
            "top_issues",
            "tips",
            "practice_drills",
            "measurable_targets",
            "practice_plan_7d",
            "pressure_questions",
        ],
    )
