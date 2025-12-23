"""add ai metadata to scores

Revision ID: 20250301_add_score_ai_metadata
Revises: 20241222_add_transcript_and_progress
Create Date: 2025-03-01
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

# revision identifiers, used by Alembic.
revision = "20250301_add_score_ai_metadata"
down_revision = "20241222_add_transcript_and_progress"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = Inspector.from_engine(bind)
    existing_cols = {col["name"] for col in inspector.get_columns("scores")}

    new_columns = []
    if "ai_used" not in existing_cols:
        new_columns.append(sa.Column("ai_used", sa.Boolean(), nullable=True))
    if "ai_provider" not in existing_cols:
        new_columns.append(sa.Column("ai_provider", sa.String(), nullable=True))
    if "ai_error_code" not in existing_cols:
        new_columns.append(sa.Column("ai_error_code", sa.String(), nullable=True))
    if "ai_error_message" not in existing_cols:
        new_columns.append(sa.Column("ai_error_message", sa.Text(), nullable=True))

    if new_columns:
        with op.batch_alter_table("scores") as batch:
            for col in new_columns:
                batch.add_column(col)


def downgrade() -> None:
    with op.batch_alter_table("scores") as batch:
        batch.drop_column("ai_error_message")
        batch.drop_column("ai_error_code")
        batch.drop_column("ai_provider")
        batch.drop_column("ai_used")
