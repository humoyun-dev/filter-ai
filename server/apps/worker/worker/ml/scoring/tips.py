from typing import Dict, List

from apps.api.app.integrations.llm.base import DayPlan, PitchCoachTipsOutput, WeaknessItem


def generate_tips(metrics: Dict[str, float]) -> List[str]:
    tips: List[str] = []
    wpm = metrics.get("words_per_minute")
    filler_ratio = metrics.get("filler_ratio")
    long_pauses = metrics.get("long_pauses")
    camera_facing_ratio = metrics.get("camera_facing_ratio")
    frozen_ratio = metrics.get("frozen_ratio")
    excessive_movement_ratio = metrics.get("excessive_movement_ratio")

    if wpm is not None and (wpm < 130 or wpm > 170):
        tips.append("Tezlikni 130–170 WPM oralig‘ida ushlang.")
    if filler_ratio is not None and filler_ratio > 0.06:
        tips.append("Filler so‘zlarni kamaytiring (maqsad: <3%).")
    if long_pauses is not None and long_pauses > 3:
        tips.append("Pauzalarni qisqartiring: gaplar orasini 0.5–1.0s.")
    if camera_facing_ratio is not None and camera_facing_ratio < 0.55:
        tips.append("Kameraga qarash ulushini 60%+ ga chiqarishga harakat qiling.")
    if frozen_ratio is not None and frozen_ratio > 0.35:
        tips.append("Qo‘l gestlarini biroz jonlantiring (tabiiy, sekin).")
    if excessive_movement_ratio is not None and excessive_movement_ratio > 0.2:
        tips.append("Harakatlarni kamaytiring: ko‘p tebranmasdan, aniq gesture ishlating.")
    if not tips:
        tips.append("Barqaror ritm va aniq artikulyatsiyani saqlang.")
    return tips[:10]


def build_pitch_coach_output(metrics: Dict[str, float], scores: Dict[str, float]) -> PitchCoachTipsOutput:
    wpm = metrics.get("words_per_minute")
    filler_ratio = metrics.get("filler_ratio")
    long_pauses = metrics.get("long_pauses")
    camera_facing_ratio = metrics.get("camera_facing_ratio")
    frozen_ratio = metrics.get("frozen_ratio")
    excessive_movement_ratio = metrics.get("excessive_movement_ratio")

    issues: List[WeaknessItem] = []
    if wpm is not None and (wpm < 130 or wpm > 170):
        issues.append(
            WeaknessItem(
                issue="Pace off-target",
                evidence=f"WPM={round(wpm,1)} outside 130-170",
                fix="Rehearse with metronome to 150 WPM and record daily",
                severity=4,
            )
        )
    if filler_ratio is not None and filler_ratio > 0.03:
        issues.append(
            WeaknessItem(
                issue="Too many filler words",
                evidence=f"Filler ratio {round(filler_ratio*100,1)}%",
                fix="Script transitions; pause silently instead of using fillers",
                severity=4,
            )
        )
    if long_pauses is not None and long_pauses > 3:
        issues.append(
            WeaknessItem(
                issue="Long pauses",
                evidence=f"{long_pauses} pauses >1s",
                fix="Practice 90s summary with 0.5s gaps, record and review",
                severity=3,
            )
        )
    if camera_facing_ratio is not None and camera_facing_ratio < 0.6:
        issues.append(
            WeaknessItem(
                issue="Weak eye contact",
                evidence=f"Camera facing {round(camera_facing_ratio*100,1)}%",
                fix="Place cue cards near lens; rehearse 3 takes focused on lens",
                severity=3,
            )
        )
    if frozen_ratio is not None and frozen_ratio > 0.35:
        issues.append(
            WeaknessItem(
                issue="Stiff gestures",
                evidence=f"Frozen frames {round(frozen_ratio*100,1)}%",
                fix="Add 1-2 intentional hand gestures per paragraph",
                severity=2,
            )
        )
    if excessive_movement_ratio is not None and excessive_movement_ratio > 0.2:
        issues.append(
            WeaknessItem(
                issue="Excessive movement",
                evidence=f"Movement ratio {round(excessive_movement_ratio*100,1)}%",
                fix="Anchor feet; limit torso sway; rehearse in front of mirror",
                severity=2,
            )
        )
    while len(issues) < 5:
        issues.append(
            WeaknessItem(
                issue="Story clarity risk",
                evidence="Missing explicit problem-solution arc",
                fix="Rewrite opener with problem, impact, proof in 3 sentences",
                severity=3,
            )
        )

    measurable_targets = {
        "pace_wpm_range_min": 140,
        "pace_wpm_range_max": 160,
        "filler_ratio_max": 0.03,
        "eye_contact_min": 0.6,
        "gesture_control_max": 0.25,
        "long_pause_max": 3,
    }

    practice_plan = [
        DayPlan(day=1, focus="Pace", action="Record 3 takes at 150 WPM", metric="<=160 WPM"),
        DayPlan(day=2, focus="Filler reduction", action="Script transitions, 3 takes", metric="<3% filler"),
        DayPlan(day=3, focus="Eye contact", action="Practice with lens marker", metric=">60% lens facing"),
        DayPlan(day=4, focus="Gestures", action="Add 2 gestures per section", metric="<25% frozen frames"),
        DayPlan(day=5, focus="Story arc", action="90s pitch with clear arc", metric="No missing sections"),
        DayPlan(day=6, focus="Pressure Q&A", action="Answer 5 hard questions", metric="No fillers in answers"),
        DayPlan(day=7, focus="Full run", action="Record full pitch + Q&A", metric="All targets met"),
    ]

    pressure_questions = [
        "What is the hardest evidence that users will pay?",
        "Why will you win against the top 3 competitors?",
        "What is your path to $1M ARR?",
        "What regulatory or compliance risks exist?",
        "How do you acquire first 50 paying customers?",
    ]

    return PitchCoachTipsOutput(
        summary="Critique-first pitch review",
        top_issues=issues,
        tips=generate_tips(metrics),
        practice_drills=[],
        measurable_targets=measurable_targets,
        practice_plan_7d=practice_plan,
        pressure_questions=pressure_questions,
    )
