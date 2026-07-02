from pydantic import BaseModel


class StatboticsEPA(BaseModel):
    total_points: float
    unitless: float | None = None
    norm: float | None = None


class StatboticsQualRecord(BaseModel):
    wins: int
    losses: int
    ties: int
    count: int
    winrate: float
    rank: int | None = None
    num_teams: int | None = None


class StatboticsRecord(BaseModel):
    qual: StatboticsQualRecord


class StatboticsTeamEvent(BaseModel):
    team: int
    year: int
    event: str
    epa: StatboticsEPA
    record: StatboticsRecord


class StatboticsEventEPAStats(BaseModel):
    max: float
    top_8: float
    top_24: float
    mean: float
    sd: float


class StatboticsEvent(BaseModel):
    key: str
    epa: StatboticsEventEPAStats
    num_teams: int
