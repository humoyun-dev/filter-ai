from typing import Tuple

def parse_pagination(limit: int = 20, offset: int = 0, max_limit: int = 100) -> Tuple[int, int]:
    limit = min(max_limit, max(1, limit))
    offset = max(0, offset)
    return limit, offset
