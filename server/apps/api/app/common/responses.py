from typing import Any, Dict

def envelope(data: Any, request_id: str | None = None) -> Dict[str, Any]:
    return {"data": data, "request_id": request_id}


def paginated(items: list, limit: int, offset: int, total: int) -> Dict[str, Any]:
    return {"items": items, "limit": limit, "offset": offset, "total": total}
