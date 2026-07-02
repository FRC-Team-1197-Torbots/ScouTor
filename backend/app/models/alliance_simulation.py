from sqlalchemy import Column, Integer, String, DateTime, JSON
from sqlalchemy.sql import func
from app.database import Base


class AllianceSimulation(Base):
    __tablename__ = "alliance_simulations"

    id = Column(Integer, primary_key=True, index=True)
    event_key = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    method = Column(String, nullable=False)  # "auto" | "user_edited"
    ranking_snapshot = Column(JSON, nullable=False)
    alliances = Column(JSON, nullable=False)  # [{seed, captain, picks: [team_number, ...]}]
