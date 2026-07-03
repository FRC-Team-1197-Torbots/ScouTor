from sqlalchemy import Column, Integer, String, DateTime, Index, func
from app.database import Base


class Scout(Base):
    __tablename__ = "scouts"

    id = Column(Integer, primary_key=True, index=True)
    # Global roster, not event-scoped — a scout's identity outlives any one
    # event/season (see docs/adr/0011). Original casing is kept for display;
    # the functional index below enforces case-insensitive uniqueness at the
    # DB level so "Alice"/"alice" can never both exist, even under a race.
    name = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index("ix_scouts_name_lower", func.lower(name), unique=True),
    )
