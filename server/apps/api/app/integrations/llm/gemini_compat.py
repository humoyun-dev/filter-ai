from __future__ import annotations

from typing import Any, Dict

# Keys that are NOT supported by google-genai generate_content
UNSUPPORTED_KEYS = frozenset({"request_options", "timeout", "timeout_s"})


def strip_unsupported_kwargs(kwargs: Dict[str, Any]) -> Dict[str, Any]:
    """
    Remove keys that are not supported by the google-genai SDK.
    This ensures forward/backward compatibility across SDK versions.
    """
    return {k: v for k, v in kwargs.items() if k not in UNSUPPORTED_KEYS}


def call_generate_content(
    client: Any,
    *,
    model: str,
    contents: Any,
    config: Any,
    **extra_kwargs: Any,
) -> Any:
    """
    Compatibility wrapper for google-genai generate_content.

    - Strips unsupported kwargs like request_options (not supported in current SDK)
    - Timeout should be handled externally via asyncio.wait_for in async contexts
    """
    kwargs: Dict[str, Any] = {"model": model, "contents": contents, "config": config}
    kwargs.update(extra_kwargs)
    
    # Strip any unsupported keys
    kwargs = strip_unsupported_kwargs(kwargs)
    
    return client.models.generate_content(**kwargs)
