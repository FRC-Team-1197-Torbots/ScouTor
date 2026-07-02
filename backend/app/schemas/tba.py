from pydantic import BaseModel


class TBATeam(BaseModel):
    key: str
    team_number: int
    nickname: str | None = None
    city: str | None = None
    state_prov: str | None = None
    country: str | None = None


class TBAEvent(BaseModel):
    key: str
    name: str
    year: int
    start_date: str
    end_date: str
    city: str | None = None
    state_prov: str | None = None
    country: str | None = None
    event_type: int | None = None
    week: int | None = None

    @property
    def location(self) -> str:
        parts = [self.city, self.state_prov, self.country]
        return ", ".join(p for p in parts if p)
