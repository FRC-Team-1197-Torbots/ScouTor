from sqlalchemy import Column, Integer, String, Float, JSON, Index
from app.database import Base


class PitScoutingRecord(Base):
    __tablename__ = "pit_scouting_records"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(String, nullable=False, unique=True, index=True)
    event_key = Column(String, nullable=False, index=True)
    team_number = Column(Integer, nullable=False, index=True)
    scout_name = Column(String, nullable=False)
    timestamp = Column(String, nullable=False)
    source = Column(String, nullable=False, default="human")
    confidence = Column(Float, nullable=False, default=1.0)
    season = Column(Integer, nullable=False, index=True)
    photo_filename = Column(String, nullable=True)
    photo_content_type = Column(String, nullable=True)
    photo_status = Column(String, nullable=False, default="pending")  # pending | captured
    game_data = Column(JSON, nullable=False)  # season-specific pit capability fields

    __table_args__ = (
        Index("ix_pit_scouting_event_team", "event_key", "team_number"),
    )
