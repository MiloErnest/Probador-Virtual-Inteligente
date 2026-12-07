"""Ancho físico del mosaico de tela."""

import sqlalchemy as sa

from alembic import op

revision = "c71dd64310ab"
down_revision = "ac15b6ffbad3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("fabrics", sa.Column("tile_width_cm", sa.Numeric(10, 4), nullable=True))


def downgrade() -> None:
    op.drop_column("fabrics", "tile_width_cm")
