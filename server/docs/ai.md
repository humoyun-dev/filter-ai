# FilterAI — AI Integrations Architecture

**Scope:** AI-related integrations only:

1. External LLM via **Gemini API** (model: `gemini-2.5-flash`)
2. Local ML for Pitch Training (FFmpeg + Whisper + MediaPipe)
3. Critique-first enforcement, reliability, and testing

---

## 1) AI Components & Boundaries

### 1.1 Component Diagram

```mermaid
flowchart LR
    UI[Client] --> API[FastAPI]
    API -->|enqueue jobs| Q[(Redis + RQ)]
    W[Worker] -->|consume| Q

    W -->|LLM call| GEMINI[Gemini API<br/>gemini-2.5-flash]
    W -->|local inference| LOCALML[FFmpeg + Whisper + MediaPipe]

    W --> DB[(SQLite)]
    W --> FS[(Local Storage<br/>/data/uploads)]
    API --> DB
```

**Key Rule:** All AI execution (Gemini + ML) happens in **Worker**, never in API.

### 1.2 Responsibilities

| Component    | AI Responsibilities                                                 |
| ------------ | ------------------------------------------------------------------- |
| **API**      | Validate input, enqueue jobs, return status. NO AI calls.           |
| **Worker**   | Call Gemini, run Whisper/MediaPipe, validate output, guard critique |
| **Gemini**   | Idea scoring (mandatory), pitch coaching (optional)                 |
| **Local ML** | Video analysis: transcription, pose, face metrics                   |

---

## 2) Gemini Integration

### 2.1 Model Configuration

| Config            | Value                    | Env Override               |
| ----------------- | ------------------------ | -------------------------- |
| Model             | `gemini-2.5-flash`       | `GEMINI_MODEL`             |
| Temperature       | 0.1                      | `GEMINI_TEMPERATURE`       |
| Max Output Tokens | 4096 (6144 for repair)   | `GEMINI_MAX_OUTPUT_TOKENS` |
| Timeout           | 90s                      | `GEMINI_TIMEOUT_S`         |
| Response Format   | JSON (structured output) | Fixed                      |

### 2.2 SDK Usage

```python
from google import genai
from google.genai import types

client = genai.Client(api_key=settings.gemini_api_key)

config = types.GenerateContentConfig(
    temperature=0.1,
    max_output_tokens=4096,
    system_instruction=SYSTEM_PROMPT,
    response_mime_type="application/json",
    response_schema=build_idea_score_schema(),
)

response = client.models.generate_content(
    model="gemini-2.5-flash",
    contents=[payload_text],
    config=config,
)
```

### 2.3 Structured Output Schema

Gemini structured outputs require a flat schema (no `$ref` or `$defs`). We build schemas programmatically:

```python
def build_idea_score_schema() -> types.Schema:
    return types.Schema(
        type="OBJECT",
        properties={
            "model_version": types.Schema(type="STRING"),
            "overall_score": types.Schema(type="NUMBER"),
            "dimensions": _dimensions_schema(),
            "top_weaknesses": types.Schema(
                type="ARRAY",
                items=_weakness_item_schema(),
            ),
            # ...
        },
        required=["model_version", "overall_score", ...],
    )
```

---

## 3) Strict Critique-First Mode

### 3.1 Three-Layer Enforcement

```mermaid
flowchart TD
    A[LLM Response] --> B{Layer 1: Prompt}
    B -->|System instruction<br/>bans praise| C{Layer 2: Schema}
    C -->|Min counts:<br/>5+ weaknesses<br/>3+ killers| D{Layer 3: Guard}
    D -->|Scan for banned words<br/>Check counts| E{Pass?}
    E -->|No| F[Retry with stricter prompt]
    F --> G{Pass?}
    G -->|No| H[FAIL: LLM_OUTPUT_NON_COMPLIANT]
    G -->|Yes| I[SUCCESS]
    E -->|Yes| I
```

### 3.2 Layer 1: System Prompt

```python
IDEA_SCORING_SYSTEM_PROMPT_STRICT = """
You are an uncompromising venture investor.
Absolutely NO praise words (great, awesome, super, zo'r, ajoyib, well done).
Your only job: identify weaknesses, evidence, and fixes. Be blunt.
Output MUST be pure JSON matching the schema. No markdown, no prose.

CRITICAL OUTPUT LIMITS (to prevent truncation):
- Each string field: max 120 characters
- reasons/risks/next_steps per dimension: max 3 items each
- top_weaknesses: exactly 5-7 items
- funding_killers: exactly 3-5 items (max 80 chars each)
- validation_plan_7d: exactly 7 days, max 2 actions per day
- No narrative paragraphs, only compact bullet-like strings
"""
```

### 3.3 Layer 2: Schema Constraints

| Field                   | Constraint             |
| ----------------------- | ---------------------- |
| `top_weaknesses`        | min 5, max 7 items     |
| `funding_killers`       | min 3, max 5 items     |
| `validation_plan_7d`    | exactly 7 days         |
| `questions_to_validate` | max 5 items            |
| `vc_search_hints`       | max 5 items            |
| Each string             | max 120-160 characters |

### 3.4 Layer 3: Post-Processing Guard

```python
BANNED_WORDS = [
    "great", "awesome", "amazing", "excellent", "good job", "well done",
    "super", "fantastic", "zo'r", "ajoyib", "barakalla", "yaxshi ish"
]

def guard_idea_output(output: IdeaScoreOutput) -> Tuple[bool, IdeaScoreOutput, List[str]]:
    violations = []

    # Filter items containing praise
    output.top_weaknesses = [w for w in output.top_weaknesses if not contains_praise(w)]
    output.funding_killers = [k for k in output.funding_killers if not contains_praise(k)]

    # Check minimum counts
    if len(output.top_weaknesses) < 5:
        violations.append("LLM_TOO_FEW_WEAKNESSES")
    if len(output.funding_killers) < 3:
        violations.append("LLM_TOO_FEW_FUNDING_KILLERS")
    if len(output.validation_plan_7d) < 7:
        violations.append("LLM_TOO_SHORT_PLAN")

    # Scan full output for praise
    if any(word in str(output).lower() for word in BANNED_WORDS):
        violations.append("LLM_PRAISE_DETECTED")

    return (len(violations) == 0), output, violations
```

---

## 4) JSON Truncation & Repair

### 4.1 Problem

Gemini may return `finish_reason=MAX_TOKENS` with truncated JSON:

```json
{"model_version": "1.0", "overall_score": 7.5, "dimensions": {"market": {"score": 6,
```

### 4.2 Solution: Multi-Stage Repair

```mermaid
flowchart TD
    A[Response Text] --> B{Valid JSON?}
    B -->|Yes| C[Validate Schema]
    B -->|No| D[Try Bracket Repair]
    D --> E{Repaired?}
    E -->|Yes| C
    E -->|No| F[Call Repair Prompt]
    F --> G{Valid JSON?}
    G -->|Yes| C
    G -->|No| H[FAIL: LLM_SCHEMA_INVALID]
    C --> I{Schema Valid?}
    I -->|Yes| J[SUCCESS]
    I -->|No| H
```

### 4.3 Bracket Repair

```python
def try_extract_valid_json(text: str) -> Tuple[Optional[dict], str]:
    # 1. Try direct parse
    try:
        return json.loads(text), ""
    except json.JSONDecodeError:
        pass

    # 2. Find balanced braces
    result = extract_balanced_json(text)
    if result:
        try:
            return json.loads(result), ""
        except json.JSONDecodeError:
            pass

    # 3. Close open brackets
    repaired = attempt_bracket_repair(text)
    if repaired:
        try:
            return json.loads(repaired), ""
        except json.JSONDecodeError as e:
            return None, f"Repair failed: {e}"

    return None, "Could not extract valid JSON"
```

### 4.4 Repair Prompt

```python
IDEA_SCORING_REPAIR_PROMPT = """
You must return VALID, COMPLETE JSON only. No truncation allowed.
The previous response was incomplete. Fix it.
Be extremely concise:
- Max 120 chars per string
- Max 3 items per array in dimensions
- Exactly 5-7 top_weaknesses
- Exactly 3-5 funding_killers
Output the complete JSON matching the schema. Nothing else.
"""
```

---

## 5) LLM Output Schemas

### 5.1 IdeaScoreOutput

```python
class IdeaScoreOutput(BaseModel):
    model_version: str
    sector_label: str
    overall_score: float = Field(ge=0, le=10)
    dimensions: Dimensions  # market, innovation, problem, team, investment
    questions_to_validate: List[str]
    vc_search_hints: List[str]
    top_weaknesses: List[WeaknessItem] = Field(min_length=5)
    funding_killers: List[str] = Field(min_length=3)
    validation_plan_7d: List[DayPlan] = Field(min_length=7)

class DimensionScore(BaseModel):
    score: float = Field(ge=0, le=10)
    reasons: List[str]  # max 3
    risks: List[str]    # max 3
    next_steps: List[str]  # max 3

class WeaknessItem(BaseModel):
    issue: str      # max 120 chars
    evidence: str   # max 120 chars
    fix: str        # max 120 chars
    severity: int = Field(ge=1, le=5)

class DayPlan(BaseModel):
    day: int = Field(ge=1, le=7)
    focus: str
    action: str
    metric: str
```

### 5.2 PitchCoachTipsOutput

```python
class PitchCoachTipsOutput(BaseModel):
    summary: str
    top_issues: List[WeaknessItem] = Field(min_length=5)
    tips: List[str]
    practice_drills: List[str]
    measurable_targets: Dict[str, float]
    practice_plan_7d: List[DayPlan] = Field(min_length=7)
    pressure_questions: List[str] = Field(min_length=5)
```

---

## 6) Reliability & Observability

### 6.1 Timeouts & Retries

| Operation        | Timeout | Retries               |
| ---------------- | ------- | --------------------- |
| Gemini call      | 90s     | 0 (handled by repair) |
| Repair call      | 90s     | 0                     |
| Full scoring job | 120s    | Via RQ                |

### 6.2 Error Codes

| Code                       | Meaning                                   | Action     |
| -------------------------- | ----------------------------------------- | ---------- |
| `LLM_SCHEMA_INVALID`       | JSON parse/validation failed after repair | Job fails  |
| `LLM_OUTPUT_NON_COMPLIANT` | Critique guard failed after retry         | Job fails  |
| `LLM_RESPONSE_TRUNCATED`   | MAX_TOKENS detected, repair needed        | Auto-retry |
| `GEMINI_API_ERROR`         | API returned error                        | Job fails  |

### 6.3 Logging

```python
# Log on every Gemini call (safe metadata only)
logger.info(
    "Gemini call",
    extra={
        "model": settings.gemini_model,
        "max_tokens": settings.gemini_max_output_tokens,
        "finish_reason": finish_reason,
        "response_length": len(text),
        "job_id": job_id,
        "idea_id": idea_id,
        # Never log: full prompt, API key, raw idea payload
    }
)
```

---

## 7) Local ML Pipeline (Pitch Training)

### 7.1 Pipeline Stages

```mermaid
flowchart LR
    A[Video File] --> B[ffprobe<br/>duration]
    B --> C[ffmpeg<br/>extract audio]
    C --> D[volumedetect<br/>mean/max dB]
    D --> E[faster-whisper<br/>transcribe]
    E --> F[speech metrics<br/>WPM, fillers]
    A --> G[frame sampling<br/>12 fps]
    G --> H[face detection<br/>presence ratio]
    H --> I[pose estimation<br/>movement score]
    F --> J[scoring<br/>0-10 scales]
    I --> J
    J --> K[tips generation<br/>critique-first]
```

### 7.2 Stage Details

| Stage             | Tool           | Output                     | Failure Mode               |
| ----------------- | -------------- | -------------------------- | -------------------------- |
| `open_video`      | ffprobe        | duration_sec               | FAIL: VIDEO_NOT_FOUND      |
| `extract_audio`   | ffmpeg         | audio.wav 16k mono         | FAIL: AUDIO_EXTRACT_FAILED |
| `volume_check`    | volumedetect   | mean_db, max_db            | WARN: AUDIO_TOO_QUIET      |
| `transcribe`      | faster-whisper | text, language, confidence | WARN: TRANSCRIPTION_EMPTY  |
| `compute_metrics` | Python         | WPM, filler_ratio          | null if speech < 4s        |
| `video_metrics`   | OpenCV/dlib    | face_presence, movement    | WARN: VIDEO_DECODE_FAILED  |
| `coaching`        | rule-based     | tips, drills               | Guard applied              |

### 7.3 Whisper Configuration

```python
# Primary model (fast)
WHISPER_MODEL_PRIMARY = "tiny"

# Fallback model (accurate)
WHISPER_MODEL_FALLBACK = "base"

# Language detection order
LANGUAGE_PRIORITY = ["uz", "auto", "ru", "en"]
```

### 7.4 Partial Results Strategy

If transcription fails but video metrics succeed (or vice versa):

- Set `status = done_partial`
- Include warnings in result
- Return available metrics (null for missing)
- UI shows warning banner

---

## 8) Testing AI Components

### 8.1 Unit Tests

```python
def test_guard_filters_praise():
    output = IdeaScoreOutput(
        top_weaknesses=[
            WeaknessItem(issue="Great market!", ...),  # Contains praise
            WeaknessItem(issue="Unclear pricing", ...),
        ],
        ...
    )
    ok, cleaned, violations = guard_idea_output(output)
    assert "LLM_PRAISE_DETECTED" in violations or len(cleaned.top_weaknesses) < 2

def test_json_repair_closes_brackets():
    text = '{"key": "value"'
    result, error = try_extract_valid_json(text)
    assert result == {"key": "value"}

def test_truncated_response_triggers_repair(mock_gemini):
    mock_gemini.side_effect = [
        Mock(text='{"truncated": ', finish_reason="MAX_TOKENS"),
        Mock(text='{"complete": "json"}', finish_reason="STOP"),
    ]
    # Verify repair is called
```

### 8.2 Integration Tests (Stub Mode)

```python
@pytest.fixture
def stub_llm():
    with patch("settings.llm_mode", "stub"):
        yield

def test_idea_scoring_stub_mode(stub_llm, test_app):
    response = test_app.post("/ideas", json={"title": "Test"})
    idea_id = response.json()["id"]

    response = test_app.post(f"/ideas/{idea_id}/score")
    assert response.status_code == 202

    # Wait for job
    result = poll_until_done(f"/ideas/{idea_id}")
    assert result["scores"][0]["overall"] >= 0
    assert len(result["scores"][0]["scores_json"]["top_weaknesses"]) >= 5
```

---

## 9) Configuration Reference

```env
# LLM Mode
LLM_MODE=stub|real
LLM_PROVIDER=gemini

# Gemini API
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TEMPERATURE=0.1
GEMINI_MAX_OUTPUT_TOKENS=4096
GEMINI_TIMEOUT_S=90

# Critique Mode
AI_CRITIQUE_MODE=strict|normal

# Whisper
WHISPER_MODEL_PRIMARY=tiny
WHISPER_MODEL_FALLBACK=base

# ML Mode
ML_MODE=lite|full
```
