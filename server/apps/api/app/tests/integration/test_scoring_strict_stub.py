import pytest
from sqlalchemy import select

from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, Idea, Score, User
from apps.api.app.integrations.llm.base import IdeaScoreOutput
from apps.api.app.core.critique_guard import guard_idea_output
from apps.worker.worker.jobs.scoring_job import _run_scoring


@pytest.mark.asyncio
async def test_scoring_job_stub_produces_strict_output(test_settings):
    async with db_session.AsyncSessionLocal() as session:
        user = User(id="user1", clerk_user_id="clerk1", email="u@example.com", role="admin")
        session.add(user)
        await session.flush()
        idea = Idea(id="idea1", user_id=user.id, title="Test", payload_json={"title": "Test"})
        session.add(idea)
        job = AnalysisJob(id="job1", entity_type="idea", entity_id=idea.id, job_type="score")
        session.add(job)
        await session.commit()

    await _run_scoring("idea1", "job1")

    async with db_session.AsyncSessionLocal() as session:
        res = await session.execute(select(Score).where(Score.idea_id == "idea1"))
        row = res.scalars().first()
        assert row is not None
        output = IdeaScoreOutput.model_validate(row.scores_json)
        ok, _, violations = guard_idea_output(output)
        assert ok, f"violations: {violations}"
        assert len(output.top_weaknesses) >= 5
        assert len(output.funding_killers) >= 3
        text_blob = str(output.model_dump()).lower()
        assert "great" not in text_blob
