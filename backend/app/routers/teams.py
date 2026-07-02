import re
from fastapi import APIRouter, HTTPException
import httpx

from app.schemas.tba import TBAEvent
from app.services import tba

router = APIRouter(prefix="/teams", tags=["teams"])

_TEAM_KEY_RE = re.compile(r"^frc\d+$")


def _validate_team_key(team_key: str) -> None:
    if not _TEAM_KEY_RE.match(team_key):
        raise HTTPException(status_code=400, detail="Invalid team key — expected format: frc<number>")


@router.get("/{team_key}/events/{year}", response_model=list[TBAEvent])
async def list_team_events(team_key: str, year: int) -> list[TBAEvent]:
    _validate_team_key(team_key)
    if not (2000 <= year <= 2100):
        raise HTTPException(status_code=400, detail="Invalid year")
    try:
        events = await tba.get_team_events(team_key, year)
        return sorted(events, key=lambda e: e.start_date)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Team not found") from exc
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc
