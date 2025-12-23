"""add transcript fields and progress tracking

Revision ID: 20241222_add_transcript_and_progress
Revises: 
Create Date: 2025-12-22
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector


# revision identifiers, used by Alembic.
revision = "20241222_add_transcript_and_progress"
down_revision = "0001_init"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = Inspector.from_engine(bind)

    # pitch_results transcript fields (add only if missing)
    existing_pitch_cols = {col["name"] for col in inspector.get_columns("pitch_results")}
    missing_pitch_cols = []
    if "transcript_text" not in existing_pitch_cols:
        missing_pitch_cols.append(sa.Column("transcript_text", sa.Text(), nullable=True))
    if "transcript_language" not in existing_pitch_cols:
        missing_pitch_cols.append(sa.Column("transcript_language", sa.String(), nullable=True))
    if "transcript_confidence" not in existing_pitch_cols:
        missing_pitch_cols.append(sa.Column("transcript_confidence", sa.Float(), nullable=True))
    if "speech_duration_sec" not in existing_pitch_cols:
        missing_pitch_cols.append(sa.Column("speech_duration_sec", sa.Float(), nullable=True))
    if "vad_removed_sec" not in existing_pitch_cols:
        missing_pitch_cols.append(sa.Column("vad_removed_sec", sa.Float(), nullable=True))
    if missing_pitch_cols:
        with op.batch_alter_table("pitch_results") as batch:
            for col in missing_pitch_cols:
                batch.add_column(col)

    # pitch_sessions progress fields (if missing)
    existing_ps_cols = {col["name"] for col in inspector.get_columns("pitch_sessions")}
    add_ps_cols = []
    if "progress_percent" not in existing_ps_cols:
        add_ps_cols.append(sa.Column("progress_percent", sa.Integer(), nullable=True, server_default="0"))
    if "current_stage" not in existing_ps_cols:
        add_ps_cols.append(sa.Column("current_stage", sa.String(), nullable=True))
    if "error_code" not in existing_ps_cols:
        add_ps_cols.append(sa.Column("error_code", sa.String(), nullable=True))
    if "error_message" not in existing_ps_cols:
        add_ps_cols.append(sa.Column("error_message", sa.Text(), nullable=True))
    if "job_id" not in existing_ps_cols:
        add_ps_cols.append(sa.Column("job_id", sa.String(), nullable=True))
    if add_ps_cols:
        with op.batch_alter_table("pitch_sessions") as batch:
            for col in add_ps_cols:
                batch.add_column(col)


def downgrade() -> None:
    with op.batch_alter_table("pitch_sessions") as batch:
        batch.drop_column("job_id")
        batch.drop_column("error_message")
        batch.drop_column("error_code")
        batch.drop_column("current_stage")
        batch.drop_column("progress_percent")

    with op.batch_alter_table("pitch_results") as batch:
        batch.drop_column("vad_removed_sec")
        batch.drop_column("speech_duration_sec")
        batch.drop_column("transcript_confidence")
        batch.drop_column("transcript_language")
        batch.drop_column("transcript_text")
