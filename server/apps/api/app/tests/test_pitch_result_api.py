import pytest
from sqlalchemy import select

from apps.api.app.db import session as db_session
from apps.api.app.db.models import PitchResult, PitchSession, User
from apps.api.app.modules.pitch_training.router import get_pitch_result


@pytest.mark.asyncio
async def test_pitch_result_response_includes_transcript(test_settings):
    async with db_session.AsyncSessionLocal() as session:  # type: ignore[attr-defined]
        user = User(clerk_user_id="api-user")
        session.add(user)
        await session.flush()
        pitch = PitchSession(
            id="pitch-api-1",
            user_id=user.id,
            storage_key="pitch/pitch-api-1/raw.mp4",
            status="done",
        )
        session.add(pitch)
        await session.flush()
        result_row = PitchResult(
            pitch_session_id=pitch.id,
            metrics_json={"duration_sec": 10},
            scores_json={"overall_pitch_score": 7.5},
            tips_json={"tips": [], "highlights": [], "warnings": []},
            transcript_text="hello world transcript",
            transcript_language="en",
            transcript_confidence=0.9,
            speech_duration_sec=9.5,
            vad_removed_sec=0.2,
        )
        session.add(result_row)
        await session.commit()

        payload = await get_pitch_result(session_id=pitch.id, session=session, user=user)
        assert payload["transcript"]["text"] == "hello world transcript"
        assert payload["transcript"]["language"] == "en"
        assert payload["transcript"]["confidence"] == 0.9
        assert payload["transcript"]["speech_duration_sec"] == 9.5
