import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import JSON, Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from apps.api.app.db.base import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    clerk_user_id: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    role: Mapped[str] = mapped_column(String, default="user", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    ideas: Mapped[list["Idea"]] = relationship("Idea", back_populates="user")
    pitch_sessions: Mapped[list["PitchSession"]] = relationship("PitchSession", back_populates="user")


class Idea(Base):
    __tablename__ = "ideas"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    sector_label: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    stage: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    geo: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship("User", back_populates="ideas")
    scores: Mapped[list["Score"]] = relationship("Score", back_populates="idea")
    matches: Mapped[list["Match"]] = relationship("Match", back_populates="idea")


class Score(Base):
    __tablename__ = "scores"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    idea_id: Mapped[str] = mapped_column(String, ForeignKey("ideas.id"), index=True, nullable=False)
    model_version: Mapped[str] = mapped_column(String, nullable=False)
    prompt_hash: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    scores_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    overall: Mapped[float] = mapped_column(Float, nullable=False)
    ai_used: Mapped[Optional[bool]] = mapped_column(Boolean, default=False, nullable=True)
    ai_provider: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    ai_error_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    ai_error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    idea: Mapped["Idea"] = relationship("Idea", back_populates="scores")


class VCFirm(Base):
    __tablename__ = "vc_firms"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String, nullable=False, index=True)
    thesis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sectors: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    stages: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    geos: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    ticket_min: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    ticket_max: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    url: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    matches: Mapped[list["Match"]] = relationship("Match", back_populates="vc")


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (UniqueConstraint("idea_id", "vc_id", name="uq_matches_idea_vc"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    idea_id: Mapped[str] = mapped_column(String, ForeignKey("ideas.id"), nullable=False)
    vc_id: Mapped[str] = mapped_column(String, ForeignKey("vc_firms.id"), nullable=False)
    match_score: Mapped[float] = mapped_column(Float, nullable=False)
    reasons_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    idea: Mapped["Idea"] = relationship("Idea", back_populates="matches")
    vc: Mapped["VCFirm"] = relationship("VCFirm", back_populates="matches")


class PitchSession(Base):
    __tablename__ = "pitch_sessions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    storage_key: Mapped[str] = mapped_column(String, nullable=False)
    content_type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    duration_sec: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String, default="created", nullable=False)
    # Progress tracking
    progress_percent: Mapped[Optional[int]] = mapped_column(Integer, default=0, nullable=True)
    current_stage: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    error_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    job_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship("User", back_populates="pitch_sessions")
    result: Mapped[Optional["PitchResult"]] = relationship("PitchResult", back_populates="session")


class AnalysisJob(Base):
    __tablename__ = "analysis_jobs"
    __table_args__ = (UniqueConstraint("idempotency_key", name="uq_analysis_jobs_idempo"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    entity_type: Mapped[str] = mapped_column(String, nullable=False, index=True)
    entity_id: Mapped[str] = mapped_column(String, nullable=False)
    job_type: Mapped[str] = mapped_column(String, nullable=False)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String, nullable=True, unique=True)
    status: Mapped[str] = mapped_column(String, default="queued", nullable=False, index=True)
    error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PitchResult(Base):
    __tablename__ = "pitch_results"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    pitch_session_id: Mapped[str] = mapped_column(
        String, ForeignKey("pitch_sessions.id"), nullable=False, unique=True
    )
    metrics_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    scores_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    tips_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    transcript_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    transcript_language: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    transcript_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    speech_duration_sec: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    vad_removed_sec: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    # AI tracking
    ai_used: Mapped[Optional[bool]] = mapped_column(Boolean, default=False, nullable=True)
    ai_provider: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    ai_error_code: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    ai_error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["PitchSession"] = relationship("PitchSession", back_populates="result")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    actor_user_id: Mapped[Optional[str]] = mapped_column(String, ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String, nullable=False)
    entity: Mapped[str] = mapped_column(String, nullable=False)
    entity_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    meta_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
