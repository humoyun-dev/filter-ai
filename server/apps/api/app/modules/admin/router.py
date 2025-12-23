from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.core.security import require_admin
from apps.api.app.db.models import AnalysisJob, AuditLog, VCFirm
from apps.api.app.db.session import get_session

router = APIRouter(prefix="/admin", tags=["admin"])


class VCCreate(BaseModel):
    name: str
    thesis: Optional[str] = None
    sectors: list[str] = []
    stages: list[str] = []
    geos: list[str] = []
    ticket_min: Optional[int] = None
    ticket_max: Optional[int] = None
    url: Optional[str] = None


class VCPatch(BaseModel):
    name: Optional[str] = None
    thesis: Optional[str] = None
    sectors: Optional[list[str]] = None
    stages: Optional[list[str]] = None
    geos: Optional[list[str]] = None
    ticket_min: Optional[int] = None
    ticket_max: Optional[int] = None
    url: Optional[str] = None


@router.post("/vcs", status_code=status.HTTP_201_CREATED)
async def create_vc(
    payload: VCCreate,
    session: AsyncSession = Depends(get_session),
    _admin=Depends(require_admin),
):
    vc = VCFirm(
        name=payload.name,
        thesis=payload.thesis,
        sectors=payload.sectors,
        stages=payload.stages,
        geos=payload.geos,
        ticket_min=payload.ticket_min,
        ticket_max=payload.ticket_max,
        url=payload.url,
    )
    session.add(vc)
    await session.commit()
    await session.refresh(vc)
    return {"id": vc.id, "name": vc.name}


@router.patch("/vcs/{vc_id}")
async def patch_vc(
    vc_id: str,
    payload: VCPatch,
    session: AsyncSession = Depends(get_session),
    _admin=Depends(require_admin),
):
    res = await session.execute(select(VCFirm).where(VCFirm.id == vc_id))
    vc = res.scalar_one_or_none()
    if not vc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="VC not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(vc, field, value)
    await session.commit()
    return {"id": vc.id}


@router.delete("/vcs/{vc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vc(
    vc_id: str,
    session: AsyncSession = Depends(get_session),
    _admin=Depends(require_admin),
):
    res = await session.execute(select(VCFirm).where(VCFirm.id == vc_id))
    vc = res.scalar_one_or_none()
    if not vc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    await session.delete(vc)
    await session.commit()


@router.get("/jobs")
async def list_jobs(
    status_filter: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
    _admin=Depends(require_admin),
):
    query = select(AnalysisJob).order_by(AnalysisJob.created_at.desc()).limit(limit).offset(offset)
    if status_filter:
        query = query.where(AnalysisJob.status == status_filter)
    res = await session.execute(query)
    jobs = res.scalars().all()
    return {
        "items": [
            {
                "id": j.id,
                "entity_type": j.entity_type,
                "entity_id": j.entity_id,
                "status": j.status,
                "job_type": j.job_type,
                "error": j.error,
            }
            for j in jobs
        ],
        "limit": limit,
        "offset": offset,
    }


@router.get("/audit-logs")
async def list_audit_logs(
    limit: int = 50,
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
    _admin=Depends(require_admin),
):
    res = await session.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)
    )
    logs = res.scalars().all()
    return {"items": [l.meta_json or {} for l in logs], "limit": limit, "offset": offset}
