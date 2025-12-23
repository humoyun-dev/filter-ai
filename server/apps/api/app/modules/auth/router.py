from fastapi import APIRouter, Depends
from pydantic import BaseModel

from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import User


class MeResponse(BaseModel):
    id: str
    clerk_user_id: str
    email: str | None = None
    role: str
    created_at: str | None = None

    class Config:
        from_attributes = True


router = APIRouter(prefix="", tags=["auth"])


@router.get("/me", response_model=MeResponse)
async def get_me(user: User = Depends(get_current_user)) -> MeResponse:
    return MeResponse.model_validate(user)
