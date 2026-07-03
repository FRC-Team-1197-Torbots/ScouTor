import time
import httpx
from app.config import settings
from app.schemas.tba import TBAEvent, TBAMatch, TBARanking, TBATeam

_BASE_URL = "https://www.thebluealliance.com/api/v3"
_CACHE: dict[str, tuple[float, object]] = {}
_EVENT_LIST_TTL = 300   # 5 minutes
_LIVE_DATA_TTL  = 60    # 1 minute for match-level data


def _headers() -> dict[str, str]:
    return {"X-TBA-Auth-Key": settings.tba_api_key}


async def _get(path: str, ttl: int) -> object:
    now = time.monotonic()
    if path in _CACHE and now - _CACHE[path][0] < ttl:
        return _CACHE[path][1]

    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(f"{_BASE_URL}{path}", headers=_headers())
        response.raise_for_status()
        data = response.json()

    _CACHE[path] = (now, data)
    return data


async def get_events_by_year(year: int) -> list[TBAEvent]:
    raw = await _get(f"/events/{year}/simple", _EVENT_LIST_TTL)
    return [TBAEvent(**ev) for ev in raw]


async def get_event(event_key: str) -> TBAEvent:
    raw = await _get(f"/event/{event_key}/simple", _EVENT_LIST_TTL)
    return TBAEvent(**raw)


async def get_teams_by_event(event_key: str) -> list[TBATeam]:
    raw = await _get(f"/event/{event_key}/teams/simple", _EVENT_LIST_TTL)
    return [TBATeam(**t) for t in raw]


async def get_team_events(team_key: str, year: int) -> list[TBAEvent]:
    raw = await _get(f"/team/{team_key}/events/{year}/simple", _EVENT_LIST_TTL)
    return [TBAEvent(**ev) for ev in raw]


async def get_match(match_key: str) -> TBAMatch:
    raw = await _get(f"/match/{match_key}", _LIVE_DATA_TTL)
    return TBAMatch(**raw)


async def get_team_matches_at_event(team_key: str, event_key: str) -> list[TBAMatch]:
    raw = await _get(f"/team/{team_key}/event/{event_key}/matches/simple", _LIVE_DATA_TTL)
    return [TBAMatch(**m) for m in raw]


async def get_event_rankings(event_key: str) -> list[TBARanking]:
    raw = await _get(f"/event/{event_key}/rankings", _EVENT_LIST_TTL)
    return [TBARanking(**r) for r in raw.get("rankings", [])]
