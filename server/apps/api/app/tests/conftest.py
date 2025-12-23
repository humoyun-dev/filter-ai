import pytest
from fastapi import Depends, Request
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from apps.api.app.core.config import settings
from apps.api.app.core.security import get_current_user
from apps.api.app.db.models import User
from apps.api.app.db.session import get_session
from apps.api.app.main import create_app


@pytest.fixture
async def test_app(test_settings, sync_queue, stub_pitch_pipeline):
    app = create_app()

    async def override_current_user(request: Request, session=Depends(get_session)) -> User:
        clerk_user_id = request.headers.get("X-Test-User", settings.dev_dummy_user_id)
        role = request.headers.get("X-Test-Role", settings.dev_dummy_user_role)
        result = await session.execute(select(User).where(User.clerk_user_id == clerk_user_id))
        user = result.scalar_one_or_none()
        if not user:
            user = User(clerk_user_id=clerk_user_id, role=role)
            session.add(user)
            await session.commit()
            await session.refresh(user)
        request.state.user_id = user.id
        return user

    app.dependency_overrides[get_current_user] = override_current_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()
