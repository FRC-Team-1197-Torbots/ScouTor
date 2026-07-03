from sqlalchemy import Column, Integer, String, Float, JSON, Index
from app.database import Base


class ScoutingRecord(Base):
    __tablename__ = "scouting_records"

    id = Column(Integer, primary_key=True, index=True)
    event_key = Column(String, nullable=False, index=True)
    match_number = Column(Integer, nullable=False)
    team_number = Column(Integer, nullable=False, index=True)
    alliance = Column(String, nullable=False)
    alliance_position = Column(Integer, nullable=False)
    scout_name = Column(String, nullable=False)
    timestamp = Column(String, nullable=False)
    source = Column(String, nullable=False, default="human")
    confidence = Column(Float, nullable=False, default=1.0)
    season = Column(Integer, nullable=False, index=True)
    game_data = Column(JSON, nullable=False)  # {auto, teleop, endgame, notes, timeline, match_started_at}

    __table_args__ = (
        Index("ix_scouting_records_event_team", "event_key", "team_number"),
    )
