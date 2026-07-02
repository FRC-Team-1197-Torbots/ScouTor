import re
from fastapi import APIRouter, HTTPException
import httpx

from app.schemas.tba import TBAMatch
from app.services import tba

router = APIRouter(prefix="/matches", tags=["matches"])

# e.g. "2026miket_qm5", "2026miket_sf1m2", "2026miket_f1m1"
_MATCH_KEY_RE = re.compile(r"^\d{4}[a-z0-9]+_(qm\d+|sf\d+m\d+|f\d+m\d+)$")


def _validate_match_key(match_key: str) -> None:
    if not _MATCH_KEY_RE.match(match_key):
        raise HTTPException(
            status_code=400,
            detail="Invalid match key — expected format: {event_key}_{comp_level}{number}",
        )


@router.get("/{match_key}", response_model=TBAMatch)
async def get_match(match_key: str) -> TBAMatch:
    _validate_match_key(match_key)
    try:
        return await tba.get_match(match_key)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Match not found") from exc
        raise HTTPException(status_code=502, detail="TBA request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="TBA unreachable") from exc
