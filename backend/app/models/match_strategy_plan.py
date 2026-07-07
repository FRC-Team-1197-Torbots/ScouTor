from sqlalchemy import Column, Integer, String, DateTime, JSON
from sqlalchemy.sql import func
from app.database import Base


def _default_phases() -> dict:
    return {"auto": [], "teleop": [], "endgame": []}


class MatchStrategyPlan(Base):
    __tablename__ = "match_strategy_plans"

    id = Column(Integer, primary_key=True, index=True)
    event_key = Column(String, nullable=False, index=True)
    match_key = Column(String, nullable=False, unique=True, index=True)
    # {"auto": [...], "teleop": [...], "endgame": [...]}, each a list of
    # {team_number, alliance, x, y, rotation, paths: [{id, points: [{x,y}]}]} — ADR-0016
    phases = Column(JSON, nullable=False, default=_default_phases)
    notes = Column(String, nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
