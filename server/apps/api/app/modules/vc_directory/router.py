from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.common.pagination import parse_pagination
from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import VCFirm
from apps.api.app.db.session import get_session

router = APIRouter(prefix="/vcs", tags=["vcs"])


@router.get("")
async def list_vcs(
    sector: Optional[str] = Query(None),
    stage: Optional[str] = Query(None),
    geo: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(get_session),
    _user=Depends(get_current_user),
):
    limit, offset = parse_pagination(limit, offset)
    query = select(VCFirm)
    if sector:
        query = query.where(VCFirm.sectors.is_not(None))
    if stage:
        query = query.where(VCFirm.stages.is_not(None))
    if geo:
        query = query.where(VCFirm.geos.is_not(None))
    if q:
        query = query.where(VCFirm.name.ilike(f"%{q}%"))
    query = query.limit(limit).offset(offset)
    res = await session.execute(query)
    items = res.scalars().all()
    total_res = await session.execute(select(VCFirm))
    total = len(total_res.scalars().all())
    return {
        "items": [
            {
                "id": i.id,
                "name": i.name,
                "sectors": i.sectors or [],
                "stages": i.stages or [],
                "geos": i.geos or [],
                "ticket_min": i.ticket_min,
                "ticket_max": i.ticket_max,
                "url": i.url,
            }
            for i in items
        ],
        "limit": limit,
        "offset": offset,
        "total": total,
    }
