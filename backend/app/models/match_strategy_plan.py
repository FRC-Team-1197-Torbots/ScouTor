from sqlalchemy import Column, Integer, String, DateTime, JSON
from sqlalchemy.sql import func
from app.database import Base


class MatchStrategyPlan(Base):
    __tablename__ = "match_strategy_plans"

    id = Column(Integer, primary_key=True, index=True)
    event_key = Column(String, nullable=False, index=True)
    match_key = Column(String, nullable=False, unique=True, index=True)
    robot_positions = Column(JSON, nullable=False, default=list)  # [{team_number, alliance, x, y, rotation}]
    notes = Column(String, nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
