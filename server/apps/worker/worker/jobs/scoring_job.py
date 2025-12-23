import asyncio
import hashlib
import logging
from datetime import datetime

from sqlalchemy import select

from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, Idea, Score
from apps.api.app.integrations.llm.base import IdeaScoreOutput
from apps.api.app.integrations.llm.gemini import GeminiLLMClient
from apps.api.app.integrations.llm.stub import StubLLMClient
from apps.api.app.core.critique_guard import guard_idea_output
from apps.api.app.core.config import settings

logger = logging.getLogger(__name__)


def _clamp_rules(output: IdeaScoreOutput, idea_payload: dict) -> IdeaScoreOutput:
    payload = idea_payload or {}
    monetization = payload.get("monetization") or payload.get("revenue")
    team = payload.get("team") or {}
    competitors = payload.get("competitors")
    market = payload.get("market")
    if not market:
        output.dimensions.market.score = min(output.dimensions.market.score, 5.0)
    if not monetization:
        output.dimensions.investment.score = min(output.dimensions.investment.score, 6.0)
    if not team:
        output.dimensions.team.score = min(output.dimensions.team.score, 5.0)
    if not competitors and "competition unknown" not in output.dimensions.problem.risks:
        output.dimensions.problem.risks.append("competition unknown")
    return output


def _get_client():
    if settings.llm_mode == "stub":
        return StubLLMClient()
    return GeminiLLMClient()


async def _run_scoring(idea_id: str, job_id: str) -> None:
    logger.info(
        "Starting idea scoring job",
        extra={"idea_id": idea_id, "job_id": job_id, "ai_critique_mode": settings.ai_critique_mode},
    )
    client = _get_client()
    async with db_session.AsyncSessionLocal() as session:
        job = await session.get(AnalysisJob, job_id)
        if job:
            job.status = "running"
            job.attempts = (job.attempts or 0) + 1
            job.started_at = datetime.utcnow()
            await session.commit()
        idea = await session.get(Idea, idea_id)
        if not idea:
            if job:
                job.status = "failed"
                job.error = "Idea not found"
                job.finished_at = datetime.utcnow()
                await session.commit()
            return
        try:
            output: IdeaScoreOutput | None = None
            violations: list[str] = []
            for attempt in range(2):
                if settings.llm_mode == "stub" or not settings.gemini_timeout_s:
                    candidate = client.score_idea(idea.payload_json, retry=attempt > 0)
                else:
                    candidate = await asyncio.wait_for(
                        asyncio.to_thread(client.score_idea, idea.payload_json, attempt > 0),
                        timeout=settings.gemini_timeout_s,
                    )
                ok, cleaned, v = guard_idea_output(candidate)
                violations = v
                if ok:
                    output = cleaned
                    break
            if not output:
                raise RuntimeError("LLM_OUTPUT_NON_COMPLIANT: " + ",".join(violations))

            output = _clamp_rules(output, idea.payload_json)
            model_version = output.model_version
            ai_used = output.ai_used if output.ai_used is not None else settings.llm_mode != "stub"
            score_row = Score(
                idea_id=idea.id,
                model_version=model_version,
                prompt_hash=hashlib.sha256(str(idea.payload_json).encode()).hexdigest(),
                scores_json=output.model_dump(),
                overall=output.overall_score,
                ai_used=ai_used,
                ai_provider=output.ai_provider or (settings.llm_provider or "gemini"),
                ai_error_code=output.ai_error_code,
                ai_error_message=output.ai_error_message,
            )
            session.add(score_row)
            idea.sector_label = output.sector_label
            await session.commit()
            if job:
                job.status = "done"
                job.finished_at = datetime.utcnow()
                await session.commit()
        except asyncio.TimeoutError:
            logger.exception("Idea scoring timed out")
            if job:
                job.status = "failed"
                job.error = "LLM_TIMEOUT"
                job.finished_at = datetime.utcnow()
                await session.commit()
            raise
        except Exception as exc:  # noqa: BLE001
            logger.exception("Idea scoring failed")
            if job:
                job.status = "failed"
                job.error = str(exc)
                job.finished_at = datetime.utcnow()
                await session.commit()
            raise


def idea_scoring_job(idea_id: str, job_id: str) -> None:
    asyncio.run(_run_scoring(idea_id, job_id))
