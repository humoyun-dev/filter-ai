import asyncio
import logging
from datetime import datetime

from sqlalchemy import select

from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, Idea, Match, VCFirm

logger = logging.getLogger(__name__)


def _score_match(idea: Idea, vc: VCFirm) -> float:
    score = 0.0
    if vc.sectors and idea.sector_label and idea.sector_label in vc.sectors:
        score += 40
    if vc.stages and idea.stage and idea.stage in vc.stages:
        score += 25
    if vc.geos and idea.geo and idea.geo in vc.geos:
        score += 15
    if vc.ticket_min and vc.ticket_max:
        score += 10
    if vc.thesis and idea.title.lower() in (vc.thesis.lower()):
        score += 10
    return min(score, 100.0)


async def _run_matching(idea_id: str, job_id: str) -> None:
    async with db_session.AsyncSessionLocal() as session:
        job = await session.get(AnalysisJob, job_id)
        if job:
            job.status = "running"
            job.started_at = datetime.utcnow()
            job.attempts = (job.attempts or 0) + 1
            await session.commit()
        idea = await session.get(Idea, idea_id)
        if not idea:
            if job:
                job.status = "failed"
                job.error = "Idea not found"
                job.finished_at = datetime.utcnow()
                await session.commit()
            return
        res = await session.execute(select(VCFirm))
        vcs = res.scalars().all()
        matches = []
        for vc in vcs:
            match_score = _score_match(idea, vc)
            if match_score <= 0:
                continue
            reasons = []
            if vc.sectors and idea.sector_label in vc.sectors:
                reasons.append(f"Sector match: {idea.sector_label}")
            if vc.stages and idea.stage in vc.stages:
                reasons.append(f"Stage match: {idea.stage}")
            if vc.geos and idea.geo in vc.geos:
                reasons.append(f"Geo match: {idea.geo}")
            matches.append((vc, match_score, reasons))
        matches = sorted(matches, key=lambda m: m[1], reverse=True)[:20]
        for vc, match_score, reasons in matches:
            existing_res = await session.execute(
                select(Match).where(Match.idea_id == idea.id, Match.vc_id == vc.id)
            )
            existing = existing_res.scalars().one_or_none()
            data = {"reasons": reasons}
            if existing:
                existing.match_score = match_score
                existing.reasons_json = data
            else:
                session.add(
                    Match(
                        idea_id=idea.id,
                        vc_id=vc.id,
                        match_score=match_score,
                        reasons_json=data,
                    )
                )
        await session.commit()
        if job:
            job.status = "done"
            job.finished_at = datetime.utcnow()
            await session.commit()


def matching_job(idea_id: str, job_id: str) -> None:
    asyncio.run(_run_matching(idea_id, job_id))
