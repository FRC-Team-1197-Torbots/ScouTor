from pydantic import BaseModel


class TBAMatchVideo(BaseModel):
    type: str   # "youtube", "tba", etc.
    key: str    # video ID within that platform


class TBAMatchAlliance(BaseModel):
    team_keys: list[str] = []  # e.g. "frc1234"


class TBAMatchAlliances(BaseModel):
    red: TBAMatchAlliance
    blue: TBAMatchAlliance


class TBAMatch(BaseModel):
    key: str
    event_key: str
    comp_level: str         # "qm", "sf", "f"
    match_number: int
    set_number: int = 1
    winning_alliance: str | None = None
    actual_time: int | None = None  # unix timestamp; None if match not yet played
    videos: list[TBAMatchVideo] = []
    alliances: TBAMatchAlliances | None = None

    @property
    def is_completed(self) -> bool:
        return self.actual_time is not None

    @property
    def youtube_id(self) -> str | None:
        for v in self.videos:
            if v.type == "youtube":
                return v.key
        return None

    @property
    def team_numbers(self) -> list[int]:
        if self.alliances is None:
            return []
        keys = self.alliances.red.team_keys + self.alliances.blue.team_keys
        return sorted(int(k.removeprefix("frc")) for k in keys)


class TBATeam(BaseModel):
    key: str
    team_number: int
    nickname: str | None = None
    city: str | None = None
    state_prov: str | None = None
    country: str | None = None


class TBARankingRecord(BaseModel):
    wins: int
    losses: int
    ties: int


class TBARanking(BaseModel):
    rank: int
    team_key: str
    record: TBARankingRecord
    matches_played: int
    dq: int = 0

    @property
    def team_number(self) -> int:
        return int(self.team_key.removeprefix("frc"))

    @property
    def win_rate(self) -> float:
        total = self.record.wins + self.record.losses + self.record.ties
        return self.record.wins / total if total else 0.0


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
