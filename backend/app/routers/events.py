from fastapi import APIRouter, HTTPException
import httpx

from app.schemas.tba import TBAEvent, TBAMatch, TBATeam
from app.services import tba

router = APIRouter(prefix="/events", tags=["events"])

_COMP_LEVEL_RANK = {"qm": 0, "sf": 1, "f": 2}


def _match_sort_key(m: TBAMatch) -> tuple[int, int, int]:
    return (_COMP_LEVEL_RANK.get(m.comp_level, 99), m.match_number, m.set_number)


@router.get("/{year}", response_model=list[TBAEvent])
async def list_events(year: int) -> list[TBAEvent]:
    if not (2000 <= year <= 2100):
        raise HTTPException(status_code=400, detail="Invalid year")
    try:
        return await tba.get_events_by_year(year)
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc


@router.get("/{year}/{event_key}", response_model=TBAEvent)
async def get_event(year: int, event_key: str) -> TBAEvent:
    try:
        return await tba.get_event(event_key)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Event not found") from exc
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc


@router.get("/{year}/{event_key}/teams", response_model=list[TBATeam])
async def list_event_teams(year: int, event_key: str) -> list[TBATeam]:
    try:
        teams = await tba.get_teams_by_event(event_key)
        return sorted(teams, key=lambda t: t.team_number)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Event not found") from exc
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc


@router.get("/{year}/{event_key}/teams/{team_number}/matches", response_model=list[TBAMatch])
async def list_team_matches(year: int, event_key: str, team_number: int) -> list[TBAMatch]:
    try:
        matches = await tba.get_team_matches_at_event(f"frc{team_number}", event_key)
        return sorted(matches, key=_match_sort_key)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Event not found") from exc
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc
