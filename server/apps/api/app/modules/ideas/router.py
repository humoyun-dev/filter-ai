from datetime import datetime
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.common.pagination import parse_pagination
from apps.api.app.core.rate_limit import rate_limit_dependency
from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import AnalysisJob, Idea, Match, Score, User
from apps.api.app.db.session import get_session
from apps.api.app.integrations.queue import tasks
from apps.api.app.integrations.queue.client import get_queue


class IdeaPayload(BaseModel):
    title: str
    payload: dict
    stage: Optional[str] = None
    geo: Optional[str] = None


class IdeaResponse(BaseModel):
    id: str
    title: str
    payload: dict = Field(alias="payload_json")
    stage: Optional[str]
    geo: Optional[str]
    sector_label: Optional[str]
    status: str
    created_at: Optional[datetime]
    updated_at: Optional[datetime]

    model_config = {"from_attributes": True, "populate_by_name": True}


class IdeaWithExtras(BaseModel):
    idea: IdeaResponse
    latest_score: Optional[dict]
    matches: List[dict]


router = APIRouter(prefix="/ideas", tags=["ideas"])


@router.post("", response_model=IdeaResponse, status_code=status.HTTP_201_CREATED)
async def create_idea(
    payload: IdeaPayload,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> Idea:
    idea = Idea(
        user_id=user.id,
        title=payload.title,
        payload_json=payload.payload,
        stage=payload.stage,
        geo=payload.geo,
    )
    session.add(idea)
    await session.commit()
    await session.refresh(idea)
    return idea


@router.get("")
async def list_ideas(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    limit, offset = parse_pagination(limit, offset)
    result = await session.execute(
        select(Idea).where(Idea.user_id == user.id, Idea.deleted_at.is_(None)).order_by(Idea.created_at.desc()).limit(limit).offset(offset)
    )
    items = result.scalars().all()
    total_items = await session.scalar(
        select(func.count()).select_from(Idea).where(Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    return {
        "items": [IdeaResponse.model_validate(i).model_dump(by_alias=True) for i in items],
        "limit": limit,
        "offset": offset,
        "total": total_items,
    }


@router.get("/{idea_id}", response_model=IdeaWithExtras)
async def get_idea(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = result.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    score_res = await session.execute(
        select(Score).where(Score.idea_id == idea.id).order_by(Score.created_at.desc())
    )
    latest_score = score_res.scalars().first()
    matches_res = await session.execute(select(Match).where(Match.idea_id == idea.id))
    matches = matches_res.scalars().all()
    return IdeaWithExtras(
        idea=IdeaResponse.model_validate(idea),
        latest_score=latest_score.scores_json if latest_score else None,
        matches=[m.reasons_json | {"match_score": m.match_score, "vc_id": m.vc_id} for m in matches],
    )


@router.patch("/{idea_id}", response_model=IdeaResponse)
async def update_idea(
    idea_id: str,
    payload: dict,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> Idea:
    result = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = result.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    for field in ["title", "payload", "stage", "geo"]:
        key = "payload_json" if field == "payload" else field
        if field in payload:
            setattr(idea, key, payload[field])
    await session.commit()
    await session.refresh(idea)
    return idea


@router.delete("/{idea_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_idea(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
) -> None:
    result = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = result.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    idea.deleted_at = datetime.utcnow()
    await session.commit()


@router.post(
    "/{idea_id}/score",
    dependencies=[Depends(rate_limit_dependency("score"))],
    status_code=status.HTTP_202_ACCEPTED,
)
async def enqueue_score(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Idea).where(Idea.id == idea_id, Idea.user_id == user.id, Idea.deleted_at.is_(None))
    )
    idea = result.scalar_one_or_none()
    if not idea:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Idea not found")
    
    idempotency_key = f"idea_scoring:{idea.id}:{idea.updated_at}"
    
    # Check for existing job with same idempotency key first
    existing_job_res = await session.execute(
        select(AnalysisJob).where(AnalysisJob.idempotency_key == idempotency_key)
    )
    existing = existing_job_res.scalars().first()
    if existing:
        if existing.status == "failed":
            # Reset the failed job to retry
            existing.status = "queued"
            existing.error = None
            existing.attempts = 0
            await session.commit()
            queue = get_queue()
            from apps.worker.worker.jobs.scoring_job import idea_scoring_job
            queue.enqueue(idea_scoring_job, idea_id, existing.id)
            return {"job_id": existing.id, "status": "queued"}
        return {"job_id": existing.id, "status": existing.status}
    
    job = AnalysisJob(
        entity_type="idea",
        entity_id=idea.id,
        job_type="idea_scoring",
        idempotency_key=idempotency_key,
        status="queued",
    )
    session.add(job)
    await session.commit()
    await session.refresh(job)
    queue = get_queue()
    from apps.worker.worker.jobs.scoring_job import idea_scoring_job

    queue.enqueue(idea_scoring_job, idea_id, job.id)
    return {"job_id": job.id, "status": "queued"}


@router.get("/{idea_id}/score")
async def get_score(
    idea_id: str,
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Score).join(Idea, Score.idea_id == Idea.id).where(Idea.id == idea_id, Idea.user_id == user.id).order_by(Score.created_at.desc())
    )
    latest = result.scalars().first()
    job_res = await session.execute(
        select(AnalysisJob).where(AnalysisJob.entity_id == idea_id, AnalysisJob.job_type == "idea_scoring").order_by(AnalysisJob.created_at.desc())
    )
    job = job_res.scalars().first()
    status_val = job.status if job else ("done" if latest else "not_started")
    return {
        "status": status_val,
        "job_id": job.id if job else None,
        "latest_score": latest.scores_json if latest else None,
    }
