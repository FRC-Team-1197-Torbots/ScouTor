from typing import Any, Literal
from pydantic import BaseModel, Field


class ScoringEvent(BaseModel):
    type: str
    timestamp: float = Field(ge=0, description="Seconds from match start")
    phase: Literal["auto", "teleop", "endgame"]
    value: Any = None  # int delta for counters, str for toggles/climb result


class Auto2026(BaseModel):
    mobility: bool = False
    fuel_scored: int = Field(default=0, ge=0)
    level1_climb: bool = False


class Teleop2026(BaseModel):
    fuel_scored: int = Field(default=0, ge=0)
    played_defense: bool = False
    was_disabled: bool = False


ClimbResult = Literal["none", "level2", "level3", "failed"]


class Endgame2026(BaseModel):
    climb_result: ClimbResult = "none"


class MatchScoutingRecord(BaseModel):
    event_key: str = Field(min_length=1)
    match_number: int = Field(ge=1)
    team_number: int = Field(ge=1)
    alliance: Literal["red", "blue"]
    alliance_position: Literal[1, 2, 3]
    scout_name: str = Field(min_length=1)
    timestamp: str
    source: Literal["human", "cv_pipeline", "tba_official"] = "human"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    season: int = Field(ge=2000)
    auto: Auto2026
    teleop: Teleop2026
    endgame: Endgame2026
    notes: str = ""
    timeline: list[ScoringEvent] = []
    match_started_at: str | None = None


class MatchScoutingResponse(BaseModel):
    id: str
    queued: bool = True
    message: str = "Record received"
