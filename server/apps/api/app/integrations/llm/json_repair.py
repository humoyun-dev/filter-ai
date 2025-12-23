"""
JSON repair utilities for handling truncated LLM responses.
"""

import json
import logging
import re
from typing import Optional, Tuple

logger = logging.getLogger(__name__)


def try_extract_valid_json(text: str) -> Tuple[Optional[dict], str]:
    """
    Attempt to extract a valid JSON object from potentially truncated text.
    
    Returns:
        Tuple of (parsed_dict or None, error_message)
    """
    if not text or not text.strip():
        return None, "Empty response"
    
    text = text.strip()
    
    # First, try direct parsing
    try:
        return json.loads(text), ""
    except json.JSONDecodeError:
        pass
    
    # Try to find the largest balanced JSON object
    result = _extract_balanced_json(text)
    if result:
        try:
            return json.loads(result), ""
        except json.JSONDecodeError:
            pass
    
    # Try aggressive repair: close open brackets/braces
    repaired = _attempt_bracket_repair(text)
    if repaired:
        try:
            return json.loads(repaired), ""
        except json.JSONDecodeError as e:
            return None, f"Repair failed: {e}"
    
    return None, "Could not extract valid JSON"


def _extract_balanced_json(text: str) -> Optional[str]:
    """
    Try to find the largest balanced JSON object in text.
    """
    # Find the first { 
    start = text.find('{')
    if start == -1:
        return None
    
    # Track brackets
    depth = 0
    in_string = False
    escape_next = False
    last_valid_end = -1
    
    for i, char in enumerate(text[start:], start):
        if escape_next:
            escape_next = False
            continue
        
        if char == '\\' and in_string:
            escape_next = True
            continue
        
        if char == '"' and not escape_next:
            in_string = not in_string
            continue
        
        if in_string:
            continue
        
        if char == '{':
            depth += 1
        elif char == '}':
            depth -= 1
            if depth == 0:
                last_valid_end = i
                break
    
    if last_valid_end > start:
        return text[start:last_valid_end + 1]
    
    return None


def _attempt_bracket_repair(text: str) -> Optional[str]:
    """
    Attempt to repair truncated JSON by closing open brackets.
    """
    # Find the JSON start
    start = text.find('{')
    if start == -1:
        return None
    
    text = text[start:]
    
    # Count open brackets (ignoring those in strings)
    open_braces = 0
    open_brackets = 0
    in_string = False
    escape_next = False
    last_good_pos = 0
    
    for i, char in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        
        if char == '\\' and in_string:
            escape_next = True
            continue
        
        if char == '"' and not escape_next:
            in_string = not in_string
            continue
        
        if in_string:
            continue
        
        if char == '{':
            open_braces += 1
        elif char == '}':
            open_braces -= 1
            if open_braces >= 0:
                last_good_pos = i
        elif char == '[':
            open_brackets += 1
        elif char == ']':
            open_brackets -= 1
            if open_brackets >= 0:
                last_good_pos = i
    
    # If we're in the middle of a string, try to close it
    result = text
    if in_string:
        # Find the last complete key-value and truncate there
        # Look for last complete pattern like "key": "value" or "key": number
        result = _truncate_to_last_complete_value(text)
        if not result:
            return None
    
    # Recount after potential truncation
    open_braces = 0
    open_brackets = 0
    in_string = False
    escape_next = False
    
    for char in result:
        if escape_next:
            escape_next = False
            continue
        if char == '\\' and in_string:
            escape_next = True
            continue
        if char == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if char == '{':
            open_braces += 1
        elif char == '}':
            open_braces -= 1
        elif char == '[':
            open_brackets += 1
        elif char == ']':
            open_brackets -= 1
    
    # Close any open brackets
    result += ']' * open_brackets
    result += '}' * open_braces
    
    return result


def _truncate_to_last_complete_value(text: str) -> Optional[str]:
    """
    Truncate text to the last complete JSON value.
    """
    # Look for patterns that indicate end of a value
    # "value", number, true, false, null, }, ]
    
    # Find last complete string value or structural character
    patterns = [
        r'"\s*,',  # End of string value followed by comma
        r'"\s*}',  # End of string value followed by close brace
        r'"\s*]',  # End of string value followed by close bracket
        r'\d\s*,',  # End of number followed by comma
        r'\d\s*}',  # End of number followed by close brace
        r'\d\s*]',  # End of number followed by close bracket
        r'}\s*,',  # End of object followed by comma
        r']\s*,',  # End of array followed by comma
    ]
    
    last_pos = -1
    for pattern in patterns:
        for match in re.finditer(pattern, text):
            if match.end() > last_pos:
                last_pos = match.end()
    
    if last_pos > 0:
        return text[:last_pos]
    
    return None


def is_json_truncated(text: str, finish_reason: Optional[str] = None) -> bool:
    """
    Check if JSON appears to be truncated.
    """
    if finish_reason and "MAX_TOKENS" in str(finish_reason).upper():
        return True
    
    if not text:
        return True
    
    text = text.strip()
    
    # Quick check: does it end with a valid JSON terminator?
    if not text.endswith('}'):
        return True
    
    # Try to parse
    try:
        json.loads(text)
        return False
    except json.JSONDecodeError:
        return True
