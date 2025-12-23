from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.core.rate_limit import rate_limit_dependency
from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import AnalysisJob, Idea, Match, User
from apps.api.app.db.session import get_session
from apps.api.app.integrations.queue.client import get_queue


router = APIRouter(prefix="/ideas", tags=["matching"])


@router.get("/{idea_id}/matches")
async def list_matches(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    idea_res = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = idea_res.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    res = await session.execute(select(Match).where(Match.idea_id == idea.id))
    matches = res.scalars().all()
    return {
        "items": [
            {
                "vc": {"id": m.vc_id},
                "match_score": m.match_score,
                "reasons": m.reasons_json.get("reasons", []) if isinstance(m.reasons_json, dict) else [],
            }
            for m in matches
        ]
    }


@router.post(
    "/{idea_id}/matches/refresh",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit_dependency("matches_refresh"))],
)
async def refresh_matches(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    idea_res = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = idea_res.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    idempotency_key = f"matching:{idea.id}"
    job_res = await session.execute(
        select(AnalysisJob).where(AnalysisJob.idempotency_key == idempotency_key)
    )
    existing = job_res.scalar_one_or_none()
    if existing:
        return {"job_id": existing.id, "status": existing.status}
    job = AnalysisJob(
        entity_type="idea",
        entity_id=idea.id,
        job_type="matching",
        idempotency_key=idempotency_key,
        status="queued",
    )
    session.add(job)
    await session.commit()
    await session.refresh(job)
    queue = get_queue()
    from apps.worker.worker.jobs.matching_job import matching_job

    queue.enqueue(matching_job, idea.id, job.id)
    return {"job_id": job.id, "status": "queued"}
