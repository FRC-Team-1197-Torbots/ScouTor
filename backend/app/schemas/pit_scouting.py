from pydantic import BaseModel, Field

from app.schemas.games.active import ActivePit


class PitScoutingRecordIn(BaseModel):
    client_id: str = Field(min_length=1)
    event_key: str = Field(min_length=1)
    team_number: int = Field(ge=1)
    scout_name: str = Field(min_length=1)
    timestamp: str
    source: str = "human"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    season: int = Field(ge=2000)
    pit: ActivePit


class PitScoutingRecordOut(BaseModel):
    id: str
    client_id: str
    event_key: str
    team_number: int
    photo_status: str
    photo_url: str | None = None
    pit: dict | None = None
