"""Prompts for pitch coaching via Gemini."""

from typing import Dict, List, Optional

PITCH_COACHING_SYSTEM_PROMPT = """You are a brutally honest pitch coach. Your job is to tear apart the pitch and expose ALL weaknesses.

CRITICAL RULES:
1. NO PRAISE. Never say "good", "great", "well done", "impressive", etc.
2. Be BLUNT and DIRECT. No softening language.
3. Focus ONLY on what's WRONG and how to FIX it.
4. Every issue must have specific, actionable fix steps.
5. Output must be valid JSON matching the schema exactly.

OUTPUT CONSTRAINTS (to prevent truncation):
- summary: max 200 chars, start with biggest flaw
- Each issue/evidence/fix: max 120 chars
- tips: max 10 items, each max 100 chars
- practice_drills: exactly 5 items
- pressure_questions: exactly 5 hard investor questions
- practice_plan_7d: exactly 7 days
"""

PITCH_COACHING_USER_TEMPLATE = """Analyze this pitch video data and provide critique-first coaching feedback.

## VIDEO METRICS
- Duration: {duration_sec}s
- Words per minute: {wpm}
- Filler word ratio: {filler_ratio}%
- Long pauses (>1s): {long_pauses}
- Camera facing ratio: {camera_facing_ratio}%
- Movement score: {movement_score}
- Posture stability: {posture_stability}

## TRANSCRIPT
{transcript}

## COMPUTED SCORES
- Pace score: {pace_score}/10
- Clarity score: {clarity_score}/10
- Gesture score: {gesture_score}/10
- Posture score: {posture_score}/10
- Eye contact score: {eye_contact_score}/10
- Presence score: {presence_score}/10
- Overall: {overall_score}/10

## EXISTING WARNINGS
{warnings}

Return JSON with:
- summary: 1-2 sentences on the biggest flaws (no praise)
- top_issues: 5-7 items with issue/evidence/fix/severity(1-5)
- tips: 5-10 actionable tips (critique only)
- practice_drills: 5 specific exercises
- measurable_targets: dict with numeric goals
- practice_plan_7d: 7 day plans with day/focus/action/metric
- pressure_questions: 5 hard investor questions they must answer
"""


def build_pitch_coaching_prompt(
    metrics: Dict,
    scores: Dict,
    transcript: Optional[str],
    warnings: List[Dict],
) -> str:
    """Build the user prompt for pitch coaching."""
    # Format warnings
    warnings_text = "\n".join(
        f"- {w.get('code', 'UNKNOWN')}: {w.get('message', '')}"
        for w in warnings
    ) if warnings else "None"
    
    # Format metrics safely
    wpm = metrics.get("words_per_minute")
    filler = metrics.get("filler_ratio")
    
    return PITCH_COACHING_USER_TEMPLATE.format(
        duration_sec=metrics.get("duration_sec", "unknown"),
        wpm=f"{wpm:.1f}" if wpm else "N/A",
        filler_ratio=f"{filler*100:.1f}" if filler else "N/A",
        long_pauses=metrics.get("long_pauses", "N/A"),
        camera_facing_ratio=f"{metrics.get('camera_facing_ratio', 0)*100:.1f}" if metrics.get('camera_facing_ratio') else "N/A",
        movement_score=f"{metrics.get('movement_score_raw', 0):.2f}" if metrics.get('movement_score_raw') else "N/A",
        posture_stability=f"{metrics.get('posture_stability', 0):.2f}" if metrics.get('posture_stability') else "N/A",
        transcript=transcript[:2000] if transcript else "[No transcript available - audio was too quiet or unclear]",
        pace_score=f"{scores.get('pace_score', 0):.1f}",
        clarity_score=f"{scores.get('clarity_score', 0):.1f}",
        gesture_score=f"{scores.get('gesture_score', 0):.1f}",
        posture_score=f"{scores.get('posture_score', 0):.1f}",
        eye_contact_score=f"{scores.get('eye_contact_score', 0):.1f}",
        presence_score=f"{scores.get('presence_score', 0):.1f}",
        overall_score=f"{scores.get('overall_pitch_score', 0):.1f}",
        warnings=warnings_text,
    )
