import hashlib
from typing import Dict

from apps.api.app.integrations.llm.base import DayPlan, DimensionScore, Dimensions, IdeaScoreOutput, LLMClient, WeaknessItem


def _score_from_text(text: str, offset: int) -> float:
    digest = hashlib.sha256(f"{text}:{offset}".encode("utf-8")).hexdigest()
    val = int(digest[:8], 16) % 1000
    return round(4 + (val / 1000) * 6, 2)


class StubLLMClient(LLMClient):
    def score_idea(self, idea_payload: Dict, retry: bool = False) -> IdeaScoreOutput:
        title = idea_payload.get("title") or idea_payload.get("problem") or "idea"
        base_score = _score_from_text(title, 1)
        dimensions = Dimensions(
            market=DimensionScore(
                score=base_score, reasons=["Market size unclear, validate TAM/SAM."], risks=["Competition unknown"], next_steps=["Interview 5 users"]
            ),
            innovation=DimensionScore(
                score=_score_from_text(title, 2), reasons=["Differentiation not proven."], risks=["Needs moat"], next_steps=["Ship prototype"]
            ),
            problem=DimensionScore(
                score=_score_from_text(title, 3), reasons=["Pain not quantified."], risks=["Need validation"], next_steps=["Run surveys"]
            ),
            team=DimensionScore(
                score=_score_from_text(title, 4), reasons=["Team gaps in domain."], risks=["Hiring gaps"], next_steps=["Find domain expert"]
            ),
            investment=DimensionScore(
                score=_score_from_text(title, 5), reasons=["Unit economics TBD"], risks=["Monetization unclear"], next_steps=["Model pricing"]
            ),
        )
        overall = round(
            (
                dimensions.market.score
                + dimensions.innovation.score
                + dimensions.problem.score
                + dimensions.team.score
                + dimensions.investment.score
            )
            / 5,
            2,
        )
        weaknesses = [
            WeaknessItem(
                issue="Market proof missing",
                evidence="No user interviews cited",
                fix="Run 10 user calls with pain scoring",
                severity=4,
            ),
            WeaknessItem(
                issue="Monetization not defined",
                evidence="No pricing or model in payload",
                fix="Draft pricing page and test with 5 prospects",
                severity=4,
            ),
            WeaknessItem(
                issue="Team gaps",
                evidence="No domain expert listed",
                fix="Recruit advisor with domain credibility",
                severity=3,
            ),
            WeaknessItem(
                issue="Competition mapping weak",
                evidence="No competitor benchmarks provided",
                fix="Create competitive matrix with 5 players",
                severity=3,
            ),
            WeaknessItem(
                issue="Go-to-market unclear",
                evidence="No channel assumptions",
                fix="Test 2 acquisition channels with small budget",
                severity=3,
            ),
        ]
        funding_killers = [
            "No proof users will pay",
            "Unknown regulatory or compliance exposure",
            "Unit economics not modeled",
        ]
        validation_plan = [
            DayPlan(day=i + 1, focus=f"Day {i+1} critical validation", action="Run 2 user calls", metric="2 calls/day")
            for i in range(7)
        ]
        return IdeaScoreOutput(
            model_version="stub-idea-scorer-v2",
            sector_label="General",
            overall_score=overall,
            dimensions=dimensions,
            questions_to_validate=["What is CAC/LTV?", "Who are first 10 users?"],
            vc_search_hints=["seed", "generalist", "north america"],
            top_weaknesses=weaknesses,
            funding_killers=funding_killers,
            validation_plan_7d=validation_plan,
        )
