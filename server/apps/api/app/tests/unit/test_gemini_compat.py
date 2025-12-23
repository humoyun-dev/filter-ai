import pytest

from apps.api.app.integrations.llm.gemini_compat import (
    call_generate_content,
    strip_unsupported_kwargs,
    UNSUPPORTED_KEYS,
)


class _FakeModels:
    def __init__(self):
        self.calls = []

    def generate_content(self, **kwargs):
        self.calls.append(kwargs)
        return {"ok": True}


class _FakeClient:
    def __init__(self):
        self.models = _FakeModels()


def test_strip_unsupported_kwargs_removes_request_options():
    """Ensure request_options is ALWAYS stripped from kwargs."""
    kwargs = {
        "model": "gemini-2.5-flash",
        "contents": ["test"],
        "config": {},
        "request_options": {"timeout": 30},
    }
    result = strip_unsupported_kwargs(kwargs)
    assert "request_options" not in result
    assert result["model"] == "gemini-2.5-flash"
    assert result["contents"] == ["test"]


def test_strip_unsupported_kwargs_removes_timeout_keys():
    """Ensure timeout and timeout_s are stripped."""
    kwargs = {
        "model": "test",
        "timeout": 30,
        "timeout_s": 60,
    }
    result = strip_unsupported_kwargs(kwargs)
    assert "timeout" not in result
    assert "timeout_s" not in result
    assert result["model"] == "test"


def test_call_generate_content_never_forwards_request_options():
    """Critical test: request_options must NEVER reach generate_content."""
    client = _FakeClient()
    res = call_generate_content(
        client,
        model="gemini-2.5-flash",
        contents=["hi"],
        config={"cfg": True},
        request_options={"timeout": 1.5},  # This should be stripped
    )
    assert res == {"ok": True}
    # Verify request_options was NOT passed to the underlying call
    assert "request_options" not in client.models.calls[0]
    assert client.models.calls[0]["model"] == "gemini-2.5-flash"


def test_call_generate_content_strips_timeout_s():
    """Ensure timeout_s kwarg is stripped."""
    client = _FakeClient()
    res = call_generate_content(
        client,
        model="g",
        contents=["hi"],
        config={"cfg": True},
        timeout_s=2.0,  # This should be stripped
    )
    assert res == {"ok": True}
    assert "timeout_s" not in client.models.calls[0]
    assert "request_options" not in client.models.calls[0]


def test_call_generate_content_passes_valid_kwargs():
    """Ensure valid kwargs are passed through."""
    client = _FakeClient()
    res = call_generate_content(
        client,
        model="gemini-2.5-flash",
        contents=["test content"],
        config={"temperature": 0.7},
    )
    assert res == {"ok": True}
    call_kwargs = client.models.calls[0]
    assert call_kwargs["model"] == "gemini-2.5-flash"
    assert call_kwargs["contents"] == ["test content"]
    assert call_kwargs["config"] == {"temperature": 0.7}
