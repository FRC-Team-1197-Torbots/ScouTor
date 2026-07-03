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
    rps: float = 0.0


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


class StatboticsMatchAlliance(BaseModel):
    team_keys: list[int]


class StatboticsMatchAlliances(BaseModel):
    red: StatboticsMatchAlliance
    blue: StatboticsMatchAlliance


class StatboticsMatchPrediction(BaseModel):
    red_win_prob: float
    red_energized_rp: float
    blue_energized_rp: float
    red_supercharged_rp: float
    blue_supercharged_rp: float
    red_traversal_rp: float
    blue_traversal_rp: float


class StatboticsMatch(BaseModel):
    key: str
    elim: bool
    alliances: StatboticsMatchAlliances
    pred: StatboticsMatchPrediction
    result: dict | None = None
