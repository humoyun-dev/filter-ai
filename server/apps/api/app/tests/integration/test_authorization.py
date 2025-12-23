import pytest


@pytest.mark.asyncio
@pytest.mark.integration
async def test_user_cannot_access_other_users_resources(test_app):
    client = test_app
    headers_a = {"X-Test-User": "user-a"}
    headers_b = {"X-Test-User": "user-b"}

    idea_resp = await client.post(
        "/ideas",
        json={
            "title": "Hidden idea",
            "payload": {"problem": "p", "solution": "s"},
            "stage": "idea",
            "geo": "US",
        },
        headers=headers_a,
    )
    idea_id = idea_resp.json()["id"]
    forbidden_idea = await client.get(f"/ideas/{idea_id}", headers=headers_b)
    assert forbidden_idea.status_code == 404

    pitch_resp = await client.post(
        "/pitch-sessions", json={"title": "Private pitch", "content_type": "video/mp4"}, headers=headers_a
    )
    pitch_id = pitch_resp.json()["id"]
    forbidden_pitch = await client.get(f"/pitch-sessions/{pitch_id}", headers=headers_b)
    assert forbidden_pitch.status_code == 404
    forbidden_result = await client.get(f"/pitch-sessions/{pitch_id}/result", headers=headers_b)
    assert forbidden_result.status_code == 404
