"""Unit tests for upload URL generation to prevent double-slash bug."""

import pytest


def build_upload_url(public_base_url: str, storage_key: str) -> str:
    """
    Reproduce the upload_url generation logic from pitch_training/router.py.
    This ensures no double slashes regardless of trailing slash in base URL.
    """
    base_url = public_base_url.rstrip("/")
    object_key = storage_key.lstrip("/")
    return f"{base_url}/storage/upload/{object_key}"


class TestUploadUrlGeneration:
    @pytest.mark.parametrize(
        "base_url,storage_key,expected",
        [
            # Normal case: no trailing slash
            (
                "http://localhost:8000",
                "pitch/abc123/raw.mp4",
                "http://localhost:8000/storage/upload/pitch/abc123/raw.mp4",
            ),
            # Trailing slash in base URL (the bug scenario)
            (
                "http://localhost:8000/",
                "pitch/abc123/raw.mp4",
                "http://localhost:8000/storage/upload/pitch/abc123/raw.mp4",
            ),
            # Multiple trailing slashes
            (
                "http://localhost:8000///",
                "pitch/abc123/raw.mov",
                "http://localhost:8000/storage/upload/pitch/abc123/raw.mov",
            ),
            # Leading slash in storage_key
            (
                "http://localhost:8000",
                "/pitch/abc123/raw.webm",
                "http://localhost:8000/storage/upload/pitch/abc123/raw.webm",
            ),
            # Both trailing and leading slashes
            (
                "http://localhost:8000/",
                "/pitch/abc123/raw.mp4",
                "http://localhost:8000/storage/upload/pitch/abc123/raw.mp4",
            ),
        ],
    )
    def test_no_double_slashes_in_upload_url(self, base_url: str, storage_key: str, expected: str):
        result = build_upload_url(base_url, storage_key)
        assert result == expected
        assert "//storage/" not in result, f"Double slash found in: {result}"
        assert "/storage/upload/" in result

    def test_upload_url_contains_expected_path_components(self):
        result = build_upload_url("http://example.com", "pitch/session-id/raw.mp4")
        assert result.startswith("http://example.com/storage/upload/pitch/")
        assert "session-id" in result
        assert result.endswith("raw.mp4")
