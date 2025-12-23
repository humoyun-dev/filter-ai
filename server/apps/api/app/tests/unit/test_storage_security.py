from pathlib import Path

import pytest

from apps.api.app.integrations.storage.local import LocalStorage


def test_storage_rejects_path_traversal(tmp_path):
    storage = LocalStorage(tmp_path)
    for bad in ("../etc/passwd", "/abs/path", "pitch\\evil", "other/raw.mp4"):
        with pytest.raises(ValueError):
            storage.validate_object_key(bad)

    safe = storage.validate_object_key("pitch/123/raw.mp4")
    resolved = storage.get_path(safe)
    assert str(resolved).startswith(str(Path(tmp_path).resolve()))


def test_storage_enforces_size_limit(tmp_path):
    storage = LocalStorage(tmp_path)
    with pytest.raises(ValueError):
        storage.write_object("pitch/123/raw.mp4", b"x" * 11, max_bytes=10)
