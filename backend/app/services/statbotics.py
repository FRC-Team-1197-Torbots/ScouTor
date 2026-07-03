import time
import httpx
from app.schemas.statbotics import StatboticsEvent, StatboticsMatch, StatboticsTeamEvent

_BASE_URL = "https://api.statbotics.io/v3"
_CACHE: dict[str, tuple[float, object]] = {}
_TEAM_EVENT_TTL = 300  # 5 minutes — EPA updates as matches are scored
_EVENT_TTL = 300
_MATCHES_TTL = 60  # match predictions/results change as the event progresses


async def _get(path: str, ttl: int) -> object:
    now = time.monotonic()
    if path in _CACHE and now - _CACHE[path][0] < ttl:
        return _CACHE[path][1]

    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(f"{_BASE_URL}{path}")
        response.raise_for_status()
        data = response.json()

    _CACHE[path] = (now, data)
    return data


async def get_team_events(event_key: str) -> list[StatboticsTeamEvent]:
    raw = await _get(f"/team_events?event={event_key}", _TEAM_EVENT_TTL)
    return [StatboticsTeamEvent(**te) for te in raw]


async def get_event_epa_stats(event_key: str) -> StatboticsEvent:
    raw = await _get(f"/event/{event_key}", _EVENT_TTL)
    return StatboticsEvent(**raw)


async def get_matches(event_key: str) -> list[StatboticsMatch]:
    raw = await _get(f"/matches?event={event_key}&limit=200", _MATCHES_TTL)
    return [StatboticsMatch(**m) for m in raw]
