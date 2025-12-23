"""initial create all tables from metadata

Revision ID: 0001_init
Revises: 
Create Date: 2025-12-22
"""

from alembic import op

from apps.api.app.db.base import Base  # type: ignore
from apps.api.app import db  # noqa: F401
from apps.api.app.db import models  # noqa: F401

# revision identifiers, used by Alembic.
revision = "0001_init"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind)
