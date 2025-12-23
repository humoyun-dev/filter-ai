import pytest


@pytest.mark.asyncio
@pytest.mark.integration
async def test_idea_scoring_flow(test_app):
    client = test_app
    create = await client.post(
        "/ideas",
        json={
            "title": "AI tutor",
            "payload": {"problem": "Students need help", "solution": "AI tutor"},
            "stage": "idea",
            "geo": "US",
        },
    )
    assert create.status_code == 201
    idea_id = create.json()["id"]

    enqueue = await client.post(f"/ideas/{idea_id}/score")
    assert enqueue.status_code in (200, 202)
    job_id = enqueue.json()["job_id"]

    enqueue_again = await client.post(f"/ideas/{idea_id}/score")
    assert enqueue_again.json()["job_id"] == job_id

    score = await client.get(f"/ideas/{idea_id}/score")
    data = score.json()
    assert data["latest_score"] is not None
    latest = data["latest_score"]
    assert data["status"] == "done"
    assert 0 <= latest["overall_score"] <= 10
    assert set(latest["dimensions"].keys()) == {
        "market",
        "innovation",
        "problem",
        "team",
        "investment",
    }
