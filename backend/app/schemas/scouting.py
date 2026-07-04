from typing import Any, Literal
from pydantic import BaseModel, Field

from app.schemas.games.active import ActiveAuto, ActiveEndgame, ActiveTeleop


class ScoringEvent(BaseModel):
    type: str
    timestamp: float = Field(ge=0, description="Seconds from match start")
    phase: Literal["auto", "teleop", "endgame"]
    value: Any = None  # int delta for counters, str for toggles/climb result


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
    auto: ActiveAuto
    teleop: ActiveTeleop
    endgame: ActiveEndgame
    notes: str = ""
    timeline: list[ScoringEvent] = []
    match_started_at: str | None = None


class MatchScoutingResponse(BaseModel):
    id: str
    queued: bool = True
    message: str = "Record received"


class MatchScoreSeriesOut(BaseModel):
    match_number: int
    points: list[tuple[float, float]]


class TeamScoringTimelineOut(BaseModel):
    team_number: int
    event_key: str
    match_count: int
    time_grid: list[float]
    mean_score: list[float]
    stddev_score: list[float]
    matches: list[MatchScoreSeriesOut]


class TeamMatchScoreOut(BaseModel):
    team_number: int
    alliance: str
    alliance_position: int
    source: str
    confidence: float
    points: list[tuple[float, float]]
    final_score: float
    auto: dict
    teleop: dict
    endgame: dict


class MatchScoutingOverlayOut(BaseModel):
    event_key: str
    match_number: int
    teams: list[TeamMatchScoreOut]


class ShotLocationOut(BaseModel):
    match_number: int
    x: float
    y: float
    fraction: float
    balls: int
