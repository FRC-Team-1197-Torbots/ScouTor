import uuid
from fastapi import APIRouter
from app.schemas.scouting import MatchScoutingRecord, MatchScoutingResponse

router = APIRouter(prefix="/scouting", tags=["scouting"])


@router.post("/match", response_model=MatchScoutingResponse, status_code=201)
async def submit_match_record(record: MatchScoutingRecord) -> MatchScoutingResponse:
    """Accept a scouted match record from a scout form or CV pipeline."""
    record_id = str(uuid.uuid4())
    # TODO: persist to database once SQLAlchemy models are added
    return MatchScoutingResponse(id=record_id)
