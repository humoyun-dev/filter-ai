from functools import lru_cache
from pathlib import Path
from typing import List, Literal, Optional

from pydantic import AnyHttpUrl, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, env_prefix="")

    # Auth
    auth_mode: Literal["clerk", "dev"] = "clerk"
    clerk_jwks_url: str = "https://api.clerk.dev/.well-known/jwks.json"
    clerk_issuer: str = "https://clerk.example.com"
    clerk_audience: Optional[str] = "api-audience"
    # Optional Clerk keys (frontend/backend) tolerated for env compatibility
    next_public_clerk_publishable_key: Optional[str] = None
    clerk_secret_key: Optional[str] = None
    dev_dummy_user_id: str = "dev_user_123"
    dev_dummy_user_role: str = "admin"

    # DB
    database_url: str = "sqlite+aiosqlite:////app/data/db/filterai.db"
    sqlite_busy_timeout_ms: int = 5000

    # Redis / Queue
    redis_url: str = "redis://redis:6379/0"
    queue_mode: Literal["rq", "inline"] = "rq"
    worker_concurrency: int = 1

    # LLM
    llm_mode: Literal["stub", "real"] = "stub"
    llm_provider: str = "gemini"
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-2.5-flash"
    gemini_thinking_budget: int = 0
    gemini_include_thoughts: bool = False
    gemini_timeout_s: int = 90
    gemini_max_retries: int = 3
    gemini_temperature: float = 0.1
    gemini_max_output_tokens: int = 1536
    ai_critique_mode: Literal["strict", "normal"] = "strict"
    # Audio / STT
    whisper_model: str = "Systran/faster-whisper-small"
    whisper_model_primary: str = "Systran/faster-whisper-small"
    whisper_model_fallback: Optional[str] = "Systran/faster-whisper-medium"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    transcribe_language_default: str = "uz"
    transcribe_language_mode: Literal["force", "auto", "prefer"] = "force"
    vad_enabled: bool = True
    vad_fallback: bool = True
    whisper_beam_size: int = 5
    whisper_best_of: int = 5
    whisper_temperature: float = 0.0
    whisper_condition_on_prev: bool = True
    audio_sample_rate: int = 16000
    audio_channels: int = 1
    audio_normalize: bool = True
    audio_denoise: bool = False
    audio_highpass_hz: int = 80
    audio_lowpass_hz: int = 8000
    audio_loudnorm_i: float = -16
    audio_loudnorm_tp: float = -1.5
    audio_loudnorm_lra: float = 11
    min_audio_duration_sec: int = 8
    min_speech_duration_sec: int = 10
    min_transcript_chars: int = 30
    audio_too_quiet_mean_db: float = -35.0
    audio_too_quiet_peak_db: float = -18.0
    audio_clip_threshold_db: float = -1.0
    audio_max_clip_ratio: float = 0.02
    audio_debug_keep_files: bool = False
    audio_debug_dir: str = "./.local/debug_audio"
    transcribe_language: str = "uz"
    vad_fallback_disabled: bool = False
    ai_coaching_enabled: bool = True

    # Storage
    storage_provider: Literal["local"] = "local"
    local_storage_path: str = "/app/storage"
    public_base_url: AnyHttpUrl = "http://localhost:8000"

    # Pitch
    max_video_seconds: int = 420
    max_upload_mb: int = 200
    frame_fps: int = 12
    ml_mode: Literal["lite", "full"] = "lite"

    # API
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    log_level: str = "INFO"
    request_rate_limit: int = 60
    cors_origins: str = "http://localhost:3000"

    testing: bool = False

    @field_validator("cors_origins")
    @classmethod
    def normalize_origins(cls, value: str) -> str:
        return value or ""

    def cors_origin_list(self) -> List[str]:
        return [origin for origin in (self.cors_origins.split(",") if self.cors_origins else []) if origin]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    cfg = Settings()
    # Back-compat harmonization for whisper model fields
    if cfg.whisper_model_primary and (not cfg.whisper_model or cfg.whisper_model == "Systran/faster-whisper-small"):
        cfg.whisper_model = cfg.whisper_model_primary
    url = cfg.database_url
    if url.startswith("sqlite"):
        # Normalize relative sqlite paths to absolute under repo root
        repo_root = Path(__file__).resolve().parents[4]
        if "///" in url:
            path_part = url.split("///", 1)[1]
        else:
            path_part = url.replace("sqlite:", "")
        db_path = Path(path_part) if path_part else repo_root / "data" / "db" / "filterai.db"
        if not db_path.is_absolute():
            db_path = (repo_root / db_path).resolve()
        db_path.parent.mkdir(parents=True, exist_ok=True)
        prefix = "sqlite+aiosqlite:///" if "+aiosqlite" in url else "sqlite:///"
        fixed_url = f"{prefix}{db_path}"
        if fixed_url != cfg.database_url:
            print(f"[settings] WARNING: normalized DATABASE_URL from {cfg.database_url} to {fixed_url}", flush=True)
        cfg.database_url = fixed_url
    return cfg


settings = get_settings()
