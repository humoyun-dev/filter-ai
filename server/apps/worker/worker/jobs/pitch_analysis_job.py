import asyncio
import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from sqlalchemy import select

from apps.api.app.core.config import settings
from apps.api.app.db import session as db_session
from apps.api.app.db.models import AnalysisJob, PitchResult, PitchSession
from apps.worker.worker.ml.preprocess.ffprobe import probe_duration_seconds
from apps.worker.worker.ml.preprocess.ffmpeg import sample_frames
from apps.worker.worker.ml.speech.pace import speech_metrics
from apps.worker.worker.ml.vision.frame_metrics import analyze_video_frames
from apps.worker.worker.ml.scoring.pitch_score import (
    clarity_score,
    eye_contact_score,
    gesture_score,
    overall_pitch_score,
    pace_score,
    posture_score,
    presence_score,
    apply_quality_gates,
)
from apps.worker.worker.ml.scoring.highlights import build_highlights
from apps.worker.worker.ml.scoring.tips import build_pitch_coach_output
from apps.api.app.core.critique_guard import guard_pitch_output
from apps.api.app.integrations.llm.base import PitchCoachTipsOutput
from apps.api.app.core.deps import has_ffmpeg, has_opencv, has_transcriber
from apps.api.app.services.audio_pipeline import (
    AudioPipelineError,
    analyze_audio,
    extract_normalized_audio,
    probe_audio_stream,
    save_debug_artifact,
    transcribe_uzbek_first,
)

logger = logging.getLogger(__name__)

# Stage definitions: (name, progress_percent)
STAGES = [
    ("open_video", 0),
    ("extract_audio", 15),
    ("volume_check", 30),
    ("transcribe", 50),
    ("speech_metrics", 65),
    ("video_metrics", 80),
    ("ai_coaching", 90),
    ("scoring", 95),
    ("complete", 100),
]


def _get_gemini_client():
    """Get Gemini client if available, otherwise return None."""
    if settings.llm_mode == "stub":
        logger.info("AI coaching: LLM_MODE=stub, skipping Gemini")
        return None
    if not settings.ai_coaching_enabled:
        logger.info("AI coaching: AI_COACHING_ENABLED=false, skipping Gemini")
        return None
    if not settings.gemini_api_key:
        logger.warning("AI coaching: GEMINI_API_KEY missing, skipping Gemini")
        return None
    
    try:
        from apps.api.app.integrations.llm.gemini import GeminiLLMClient
        return GeminiLLMClient()
    except Exception as e:
        logger.error(f"AI coaching: Failed to initialize Gemini client: {e}")
        return None


def _call_gemini_coaching(
    metrics: Dict,
    scores: Dict,
    transcript: Optional[str],
    warnings: List[Dict],
    session_id: str,
) -> Tuple[Optional[PitchCoachTipsOutput], Optional[str], Optional[str]]:
    """
    Call Gemini for AI coaching.
    
    Returns (output, error_code, error_message).
    """
    client = _get_gemini_client()
    if not client:
        return None, None, None
    
    # Add session_id to metrics for logging
    metrics_with_id = {**metrics, "session_id": session_id}
    
    try:
        logger.info(
            "Gemini coaching request start",
            extra={
                "session_id": session_id,
                "has_transcript": bool(transcript),
                "transcript_length": len(transcript) if transcript else 0,
                "num_warnings": len(warnings),
            }
        )
        
        result = client.coach_pitch(
            metrics=metrics_with_id,
            scores=scores,
            transcript=transcript,
            warnings=warnings,
        )
        
        logger.info(
            "Gemini coaching success",
            extra={
                "session_id": session_id,
                "num_issues": len(result.top_issues),
                "num_tips": len(result.tips),
            }
        )
        return result, None, None
        
    except Exception as e:
        error_str = str(e)
        error_code = "AI_COACHING_FAILED"
        if "GEMINI_" in error_str:
            error_code = error_str.split(":")[0] if ":" in error_str else error_str
        
        logger.error(
            "Gemini coaching failed",
            extra={
                "session_id": session_id,
                "error": error_str,
                "error_code": error_code,
            }
        )
        return None, error_code, error_str


async def _update_progress(session, pitch_session: PitchSession, stage: str, progress: int):
    """Update progress tracking on the pitch session."""
    pitch_session.current_stage = stage
    pitch_session.progress_percent = max(pitch_session.progress_percent or 0, progress)
    pitch_session.status = "processing"
    await session.commit()
    logger.info(f"Progress: {stage} ({progress}%)", extra={"session_id": pitch_session.id, "stage": stage, "progress": progress})


async def _fail(
    job: AnalysisJob | None, 
    session_row: PitchSession | None, 
    session, 
    error_code: str,
    error_message: str | None = None
):
    """Mark job and session as failed with error details."""
    if job:
        job.status = "failed"
        job.error = error_code
        job.finished_at = datetime.utcnow()
    if session_row:
        session_row.status = "failed"
        session_row.error_code = error_code
        session_row.error_message = error_message or error_code
        session_row.progress_percent = 0
        session_row.current_stage = None
    await session.commit()
    raise RuntimeError(error_code)


async def _run_pitch_analysis(pitch_session_id: str, job_id: str) -> None:
    async with db_session.AsyncSessionLocal() as session:
        job = await session.get(AnalysisJob, job_id)
        pitch_session = await session.get(PitchSession, pitch_session_id)
        
        # Mark job as running
        if job:
            job.status = "running"
            job.started_at = datetime.utcnow()
            job.attempts = (job.attempts or 0) + 1
        if pitch_session:
            pitch_session.status = "running"
            pitch_session.progress_percent = 0
            pitch_session.current_stage = "open_video"
        await session.commit()
        
        if not pitch_session:
            await _fail(job, None, session, "VIDEO_NOT_FOUND", "Pitch session not found")
            return
            
        # Stage 1: open_video (0%)
        await _update_progress(session, pitch_session, "open_video", 0)
        
        base_path = Path(settings.local_storage_path)
        video_path = base_path.joinpath(pitch_session.storage_key)
        if not video_path.exists():
            await _fail(job, pitch_session, session, "VIDEO_NOT_FOUND", f"Video file not found: {video_path}")
            return
        if video_path.stat().st_size > settings.max_upload_mb * 1024 * 1024:
            await _fail(job, pitch_session, session, "VIDEO_TOO_LARGE", f"Video exceeds {settings.max_upload_mb}MB limit")
            return
        try:
            duration = probe_duration_seconds(video_path)
        except Exception as e:
            logger.exception("ffprobe failed")
            await _fail(job, pitch_session, session, "VIDEO_PROBE_FAILED", str(e))
            return
        if duration > settings.max_video_seconds:
            await _fail(job, pitch_session, session, "VIDEO_TOO_LONG", f"Video exceeds {settings.max_video_seconds}s limit")
            return
        pitch_session.duration_sec = int(duration) if duration else None
        
        warnings = []
        transcript_text = None
        transcript_language = None
        transcript_confidence = None
        transcript_status = None
        speech_duration = None
        vad_removed = None
        stt_model_used = None
        stt_pass_used = None
        audio_stats = None
        audio_stream = None

        if settings.ml_mode == "stub":
            # Stub mode for testing
            await _update_progress(session, pitch_session, "scoring", 95)
            transcript_text = "Stub transcript"
            transcript_language = "en"
            transcript_confidence = 1.0
            speech_duration = duration
            vad_removed = 0.0
            stt_model_used = "stub"
            stt_pass_used = 0
            combined_metrics = {
                "duration_sec": duration,
                "words_per_minute": 150.0,
                "filler_ratio": 0.02,
                "long_pauses": 1,
                "movement_score_raw": 0.3,
                "frozen_ratio": 0.1,
                "excessive_movement_ratio": 0.15,
                "posture_stability": 0.7,
                "camera_facing_ratio": 0.6,
                "word_count": 50,
                "transcript_text": transcript_text,
                "transcript_language": transcript_language,
                "transcript_confidence": transcript_confidence,
                "speech_duration_sec": speech_duration,
                "vad_removed_sec": vad_removed,
                "mean_volume_db": -12.0,
                "max_volume_db": -6.0,
                "clip_ratio": 0.0,
                "stt_model_used": stt_model_used,
                "stt_pass_used": stt_pass_used,
            }
        else:
            # Stage 2: extract_audio (15%)
            await _update_progress(session, pitch_session, "extract_audio", 15)
            
            audio_path = base_path.joinpath(f"pitch/{pitch_session.id}/audio.wav")
            frames_dir = base_path.joinpath(f"pitch/{pitch_session.id}/frames")
            artifacts_dir = base_path.joinpath(f"pitch/{pitch_session.id}/artifacts")
            artifacts_dir.mkdir(parents=True, exist_ok=True)
            
            # Dependency checks
            missing = []
            if not has_ffmpeg():
                missing.append("ffmpeg")
            if not has_opencv():
                missing.append("opencv-python")
            if not has_transcriber():
                missing.append("faster-whisper (or whisper)")
            if missing:
                reason = "ANALYSIS_DEPENDENCY_MISSING"
                message = "Install: " + ", ".join(missing)
                logger.error("Pitch analysis dependency missing", extra={"missing": missing})
                await _fail(job, pitch_session, session, reason, message)
                return
                
            # Probe audio stream
            try:
                audio_stream = probe_audio_stream(video_path)
            except AudioPipelineError as e:
                warnings.append(e.to_warning())
                audio_stream = None
            if not audio_stream:
                warnings.append(
                    {
                        "code": "AUDIO_STREAM_MISSING",
                        "message": "No audio track found in the uploaded video.",
                        "hints": [
                            "Enable microphone when recording",
                            "Export MP4 with AAC audio",
                            "Verify the file plays with sound locally",
                        ],
                    }
                )

            # Extract audio + frames
            try:
                extract_normalized_audio(video_path, audio_path)
            except AudioPipelineError as e:
                warnings.append(e.to_warning())
            except Exception as exc:
                warnings.append({"code": "AUDIO_EXTRACT_FAILED", "message": str(exc)})
            try:
                sample_frames(video_path, frames_dir, fps=settings.frame_fps)
            except Exception as exc:
                logger.exception("Frame extraction failed")
                warnings.append({"code": "FRAME_EXTRACTION_FAILED", "message": str(exc)})
                
            # Stage 3: volume_check (30%)
            await _update_progress(session, pitch_session, "volume_check", 30)
            
            vol_stats = {"mean_volume": None, "max_volume": None, "clip_ratio": None}
            if audio_path.exists():
                try:
                    audio_stats_obj, audio_warnings = analyze_audio(audio_path)
                    audio_stats = audio_stats_obj
                    vol_stats = {
                        "mean_volume": audio_stats_obj.mean_volume_db,
                        "max_volume": audio_stats_obj.peak_volume_db,
                        "clip_ratio": audio_stats_obj.clip_ratio,
                    }
                    warnings.extend(audio_warnings)
                    logger.info(
                        "Audio stats",
                        extra={
                            "mean_db": audio_stats_obj.mean_volume_db,
                            "peak_db": audio_stats_obj.peak_volume_db,
                            "clip_ratio": audio_stats_obj.clip_ratio,
                            "duration": audio_stats_obj.duration_sec,
                        },
                    )
                except AudioPipelineError as e:
                    warnings.append(e.to_warning())
                except Exception as exc:
                    logger.exception("Volume detection failed")
                    warnings.append({"code": "VOLUME_CHECK_FAILED", "message": str(exc)})

            # Stage 4: transcribe (50%)
            await _update_progress(session, pitch_session, "transcribe", 50)
            
            transcript_segments = []
            full_text = ""
            meta = {}
            speech_ok = False
            speech_duration = None
            vad_removed = None
            
            if audio_path.exists() and audio_stream is not None:
                try:
                    transcript_res = transcribe_uzbek_first(audio_path)
                    transcript_text = transcript_res.text or None
                    transcript_language = transcript_res.language
                    transcript_confidence = transcript_res.confidence
                    speech_duration = transcript_res.speech_duration_sec
                    vad_removed = transcript_res.vad_removed_sec
                    stt_model_used = transcript_res.model_used
                    stt_pass_used = transcript_res.pass_used
                    transcript_segments = transcript_res.segments
                    warnings.extend(transcript_res.warnings)
                    logger.info(
                        "Transcription finished",
                        extra={
                            "language": transcript_language,
                            "probability": transcript_confidence,
                            "segments": len(transcript_segments),
                            "word_count": sum(len(s.get("text", "").split()) for s in transcript_segments),
                            "speech_duration": speech_duration,
                            "speech_duration": speech_duration,
                            "model_used": stt_model_used,
                            "pass_used": stt_pass_used,
                        }
                    )
                    full_text = transcript_text or ""
                except AudioPipelineError as e:
                    warnings.append(e.to_warning())
                except Exception as exc:
                    logger.exception("Transcription failed")
                    warnings.append({"code": "TRANSCRIPTION_FAILED", "message": str(exc) or "Transcription failed"})
            meta = {
                "language": transcript_language,
                "language_probability": transcript_confidence,
                "model": stt_model_used,
                "pass_used": stt_pass_used,
                "speech_duration_sec": speech_duration,
                "vad_removed_sec": vad_removed,
            }
            
            # Stage 5: speech_metrics (65%)
            await _update_progress(session, pitch_session, "speech_metrics", 65)
            
            metrics = (
                speech_metrics(transcript_segments, duration or 1)
                if transcript_segments
                else {"words_per_minute": None, "filler_ratio": None, "long_pauses": None, "word_count": 0}
            )
            
            if transcript_text:
                speech_ok = metrics.get("word_count", 0) >= 1
            else:
                transcript_status = "empty"
                if not any(w.get("code") == "AUDIO_TOO_QUIET" for w in warnings):
                    warnings.append({
                        "code": "TRANSCRIPTION_EMPTY",
                        "message": "Audio track could not be transcribed. Try re-uploading with louder audio.",
                    })
            
            # Stage 6: video_metrics (80%)
            await _update_progress(session, pitch_session, "video_metrics", 80)
            
            vision_ok = False
            try:
                vision_metrics = analyze_video_frames(video_path, fps=settings.frame_fps)
                vision_ok = True
            except Exception as exc:
                logger.exception("Vision analysis failed")
                warnings.append({"code": "VIDEO_DECODE_FAILED", "message": str(exc) or "Vision analysis failed"})
                vision_metrics = {}
            
            combined_metrics = {
                "duration_sec": duration,
                "mean_volume_db": vol_stats.get("mean_volume"),
                "max_volume_db": vol_stats.get("max_volume"),
                "clip_ratio": vol_stats.get("clip_ratio"),
                "audio_duration_sec": audio_stats.duration_sec if audio_stats else None,
                "speech_duration_sec": speech_duration,
                "vad_removed_sec": vad_removed,
                **metrics,
                **vision_metrics,
                "transcript_text": transcript_text,
                "transcript_language": transcript_language,
                "transcript_confidence": transcript_confidence,
                "transcript_status": transcript_status,
                "stt_model_used": stt_model_used,
                "stt_pass_used": stt_pass_used,
            }
            
            # Allow partial results if at least one source succeeded
            if not speech_ok and not vision_ok:
                await _fail(job, pitch_session, session, "ANALYSIS_INCOMPLETE", "Both speech and vision analysis failed")
                return
                
            # Save artifacts
            (artifacts_dir / "transcript.json").write_text(
                json.dumps({"segments": transcript_segments, "text": full_text, "meta": meta})
            )
            (artifacts_dir / "metrics.json").write_text(json.dumps(combined_metrics))
        
        # Stage 7: scoring (95%)
        await _update_progress(session, pitch_session, "scoring", 95)
        
        pace = pace_score(combined_metrics.get("words_per_minute") or 0.0)
        clarity = clarity_score(
            combined_metrics.get("filler_ratio") or 0.0, int(combined_metrics.get("long_pauses") or 0)
        )
        gesture = gesture_score(
            combined_metrics.get("movement_score_raw") or 0.0,
            combined_metrics.get("frozen_ratio") or 0.0,
            combined_metrics.get("excessive_movement_ratio") or 0.0,
        )
        posture = posture_score(combined_metrics.get("posture_stability") or 0.0)
        eye = eye_contact_score(combined_metrics.get("camera_facing_ratio") or 0.0)
        presence = presence_score(gesture, posture, eye)
        scores = {
            "pace_score": pace,
            "clarity_score": clarity,
            "gesture_score": gesture,
            "posture_score": posture,
            "eye_contact_score": eye,
            "presence_score": presence,
        }
        scores = apply_quality_gates(combined_metrics, scores, warnings)
        # overall_score may be None if quality gates triggered
        
        highlights = build_highlights({**combined_metrics, **scores})
        
        # Stage 7.5: AI coaching (if available)
        await _update_progress(session, pitch_session, "ai_coaching", 90)
        
        ai_used = False
        ai_provider = None
        ai_error_code = None
        ai_error_message = None
        
        ai_output, ai_err_code, ai_err_msg = _call_gemini_coaching(
            metrics=combined_metrics,
            scores=scores,
            transcript=full_text,
            warnings=warnings,
            session_id=str(pitch_session.id),
        )
        
        if ai_output is not None:
            # Gemini succeeded - use AI-generated coaching
            ai_used = True
            ai_provider = settings.llm_provider or "gemini"
            coach_output = ai_output
            logger.info(
                "Using Gemini AI coaching output",
                extra={"session_id": pitch_session.id, "ai_provider": ai_provider}
            )
        else:
            # Gemini unavailable or failed - fall back to rule-based
            ai_error_code = ai_err_code
            ai_error_message = ai_err_msg
            coach_output: PitchCoachTipsOutput = build_pitch_coach_output(
                {**combined_metrics, **scores}, {**combined_metrics, **scores}
            )
            if ai_err_code:
                # AI was attempted but failed - add warning
                warnings.append({
                    "code": "AI_UNAVAILABLE",
                    "message": f"AI coaching unavailable: {ai_err_code}. Using rule-based tips.",
                })
                logger.warning(
                    "Falling back to rule-based coaching",
                    exc_info=True,
                    extra={"session_id": pitch_session.id, "ai_error_code": ai_err_code}
                )
            else:
                logger.info(
                    "Using rule-based coaching (AI not configured)",
                    extra={"session_id": pitch_session.id}
                )
        
        ok, cleaned, violations = guard_pitch_output(coach_output)
        if not ok:
            await _fail(job, pitch_session, session, "LLM_OUTPUT_NON_COMPLIANT", f"Violations: {violations}")
            logger.error("Pitch critique non compliant", extra={"violations": violations})
            return
            
        tips_payload = {
            "tips": list(cleaned.tips),
            "highlights": highlights,
            "coach": cleaned.model_dump(),
            "warnings": warnings,
        }
        
        # Save results with AI tracking
        existing_res = await session.execute(
            select(PitchResult).where(PitchResult.pitch_session_id == pitch_session.id)
        )
        existing = existing_res.scalars().one_or_none()
        if existing:
            existing.metrics_json = combined_metrics
            existing.scores_json = scores
            existing.tips_json = tips_payload
            existing.ai_used = ai_used
            existing.ai_provider = ai_provider
            existing.ai_error_code = ai_error_code
            existing.ai_error_message = ai_error_message
            existing.transcript_text = transcript_text
            existing.transcript_language = transcript_language
            existing.transcript_confidence = transcript_confidence
            existing.speech_duration_sec = speech_duration
            existing.vad_removed_sec = vad_removed
        else:
            result_row = PitchResult(
                pitch_session_id=pitch_session.id,
                metrics_json=combined_metrics,
                scores_json=scores,
                tips_json=tips_payload,
                ai_used=ai_used,
                ai_provider=ai_provider,
                ai_error_code=ai_error_code,
                ai_error_message=ai_error_message,
                transcript_text=transcript_text,
                transcript_language=transcript_language,
                transcript_confidence=transcript_confidence,
                speech_duration_sec=speech_duration,
                vad_removed_sec=vad_removed,
            )
            session.add(result_row)
        
        # Stage 8: complete (100%)
        await _update_progress(session, pitch_session, "complete", 100)
        pitch_session.status = "done_partial" if warnings else "done"
        pitch_session.error_code = None
        pitch_session.error_message = None
        pitch_session.progress_percent = 100
        pitch_session.current_stage = "complete"
        if job:
            job.status = "done"
            job.finished_at = datetime.utcnow()
        await session.commit()


def pitch_analysis_job(pitch_session_id: str, job_id: str) -> None:
    asyncio.run(_run_pitch_analysis(pitch_session_id, job_id))
