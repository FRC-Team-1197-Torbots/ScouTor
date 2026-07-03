from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict


class RankingEntryOut(BaseModel):
    team_number: int
    composite_score: float
    epa_total_points: float
    epa_normalized: float
    scouted_avg_points: float | None
    tba_qual_rank: int | None
    tba_win_rate: float
    projected_final_rps: float
    projected_rank: int


class AllianceSlotOut(BaseModel):
    seed: int
    captain: int
    picks: list[int]


class GenerateResponse(BaseModel):
    rankings: list[RankingEntryOut]
    alliances: list[AllianceSlotOut]


class ScenarioCreate(BaseModel):
    name: str
    method: Literal["auto", "user_edited"]
    ranking_snapshot: list[RankingEntryOut]
    alliances: list[AllianceSlotOut]


class ScenarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_key: str
    name: str
    created_at: datetime
    method: Literal["auto", "user_edited"]
    ranking_snapshot: list[RankingEntryOut]
    alliances: list[AllianceSlotOut]
