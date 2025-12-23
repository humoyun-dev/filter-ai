import asyncio

import pytest


@pytest.mark.asyncio
@pytest.mark.integration
async def test_pitch_flow_end_to_end(test_app):
    client = test_app
    create = await client.post("/pitch-sessions", json={"title": "Pitch #1", "content_type": "video/mp4"})
    assert create.status_code == 201
    payload = create.json()
    pitch_id = payload["id"]
    storage_key = payload["storage_key"]
    assert storage_key.startswith(f"pitch/{pitch_id}")

    upload_url_resp = await client.post(f"/pitch-sessions/{pitch_id}/upload-url")
    assert upload_url_resp.status_code == 200
    upload_url = upload_url_resp.json()["upload_url"]
    object_key = upload_url_resp.json()["object_key"]
    assert object_key == storage_key

    # Ensure no double slash bug (regression test for //storage/ issue)
    assert "//storage/" not in upload_url, f"Double slash in upload_url: {upload_url}"
    assert f"/storage/upload/pitch/{pitch_id}/" in upload_url

    put_resp = await client.put(
        upload_url.replace("http://test", ""),
        content=b"dummybytes",
        headers={"Content-Type": "video/mp4"},
    )
    assert put_resp.status_code == 201

    start = await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    assert start.status_code in (202, 200)
    job_id = start.json()["job_id"]

    second = await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    if second.status_code in (200, 202):
        assert second.json()["job_id"] == job_id
    else:
        assert second.status_code == 409

    for _ in range(5):
        result = await client.get(f"/pitch-sessions/{pitch_id}/result")
        data = result.json()
        if data["status"] == "done":
            break
        await asyncio.sleep(0.05)
    assert data["status"] == "done"
    metrics = data["metrics"]
    scores = data["scores"]
    assert {"duration_sec", "words_per_minute", "filler_ratio", "long_pauses", "camera_facing_ratio"} <= set(metrics.keys())
    assert {"pace_score", "clarity_score", "overall_pitch_score"} <= set(scores.keys())
    assert isinstance(data["tips"], list) and data["tips"]
    assert isinstance(data["highlights"], list) and any(h["type"] == "long_pause" for h in data["highlights"])

    session = await client.get(f"/pitch-sessions/{pitch_id}")
    assert session.json()["status"] == "done"


@pytest.mark.asyncio
@pytest.mark.integration
async def test_start_analysis_idempotency(test_app):
    """Test that start-analysis is idempotent - calling twice returns same job."""
    client = test_app
    
    # Create session
    create = await client.post("/pitch-sessions", json={"title": "Idempotency Test", "content_type": "video/mp4"})
    assert create.status_code == 201
    pitch_id = create.json()["id"]
    
    # Upload video
    upload_url_resp = await client.post(f"/pitch-sessions/{pitch_id}/upload-url")
    upload_url = upload_url_resp.json()["upload_url"]
    await client.put(
        upload_url.replace("http://test", ""),
        content=b"dummybytes",
        headers={"Content-Type": "video/mp4"},
    )
    
    # First start
    start1 = await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    assert start1.status_code == 202
    job_id1 = start1.json()["job_id"]
    
    # Second start (should return same job)
    start2 = await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    assert start2.status_code in (200, 202)
    job_id2 = start2.json()["job_id"]
    
    # Should be the same job
    assert job_id1 == job_id2


@pytest.mark.asyncio
@pytest.mark.integration
async def test_start_analysis_without_video(test_app):
    """Test that start-analysis fails if no video uploaded."""
    client = test_app
    
    # Create session without uploading
    create = await client.post("/pitch-sessions", json={"title": "No Video Test", "content_type": "video/mp4"})
    assert create.status_code == 201
    pitch_id = create.json()["id"]
    
    # Try to start without video
    start = await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    assert start.status_code == 409
    assert start.json()["detail"] == "video_not_uploaded"


@pytest.mark.asyncio
@pytest.mark.integration
async def test_progress_tracking(test_app):
    """Test that progress_percent and current_stage are returned."""
    client = test_app
    
    # Create and upload
    create = await client.post("/pitch-sessions", json={"title": "Progress Test", "content_type": "video/mp4"})
    pitch_id = create.json()["id"]
    
    upload_url_resp = await client.post(f"/pitch-sessions/{pitch_id}/upload-url")
    upload_url = upload_url_resp.json()["upload_url"]
    await client.put(
        upload_url.replace("http://test", ""),
        content=b"dummybytes",
        headers={"Content-Type": "video/mp4"},
    )
    
    # Start analysis
    await client.post(f"/pitch-sessions/{pitch_id}/start-analysis")
    
    # Check session includes progress fields
    session = await client.get(f"/pitch-sessions/{pitch_id}")
    data = session.json()
    assert "progress_percent" in data
    assert "current_stage" in data
    
    # Wait for completion
    for _ in range(10):
        result = await client.get(f"/pitch-sessions/{pitch_id}/result")
        if result.json()["status"] == "done":
            break
        await asyncio.sleep(0.05)
    
    # After completion, progress should be 100
    final_session = await client.get(f"/pitch-sessions/{pitch_id}")
    assert final_session.json()["progress_percent"] == 100


@pytest.mark.asyncio
@pytest.mark.integration  
async def test_health_endpoint(test_app):
    """Test the health endpoint returns status checks."""
    client = test_app
    
    health = await client.get("/health")
    assert health.status_code == 200
    data = health.json()
    
    assert "status" in data
    assert "db" in data
    assert "redis" in data
    assert "storage" in data
    assert "ai_critique_mode" in data
