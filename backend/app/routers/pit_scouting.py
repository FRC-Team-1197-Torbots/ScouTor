from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.pit_scouting_record import PitScoutingRecord
from app.schemas.pit_scouting import PitScoutingRecordIn, PitScoutingRecordOut
from app.services import pit_photos

router = APIRouter(prefix="/pit", tags=["pit-scouting"])


def _to_out(row: PitScoutingRecord) -> PitScoutingRecordOut:
    return PitScoutingRecordOut(
        id=str(row.id),
        client_id=row.client_id,
        event_key=row.event_key,
        team_number=row.team_number,
        photo_status=row.photo_status,
        photo_url=f"/api/pit/records/{row.id}/photo" if row.photo_status == "captured" else None,
        pit=row.game_data,
    )


@router.post("/records", response_model=PitScoutingRecordOut, status_code=201)
async def submit_pit_record(
    record: str = Form(...),
    photo: UploadFile | None = File(None),
    db: Session = Depends(get_db),
) -> PitScoutingRecordOut:
    """Accept a pit scouting record (+ optional photo) from the pit form and persist it.

    Upserts on client_id so a scout's retried/re-synced submission is idempotent
    rather than creating a duplicate row.
    """
    try:
        parsed = PitScoutingRecordIn.model_validate_json(record)
    except ValidationError as exc:
        # include_context=False: a raise-based validator (e.g. the hopper-capacity
        # check) puts the raw exception object in ctx.error, which json.dumps
        # can't serialize — drop it, the message text alone is already in the error.
        raise HTTPException(status_code=422, detail=exc.errors(include_context=False)) from exc

    row = (
        db.query(PitScoutingRecord)
        .filter(PitScoutingRecord.client_id == parsed.client_id)
        .one_or_none()
    )
    if row is None:
        row = PitScoutingRecord(client_id=parsed.client_id, photo_status="pending")
        db.add(row)

    row.event_key = parsed.event_key
    row.team_number = parsed.team_number
    row.scout_name = parsed.scout_name
    row.timestamp = parsed.timestamp
    row.source = parsed.source
    row.confidence = parsed.confidence
    row.season = parsed.season
    row.game_data = parsed.pit.model_dump()

    if photo is not None:
        raw_bytes = await photo.read()
        try:
            filename, content_type = pit_photos.save_pit_photo(
                raw_bytes, settings.pit_photos_dir, parsed.event_key, parsed.team_number
            )
        except pit_photos.InvalidPhotoError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        row.photo_filename = filename
        row.photo_content_type = content_type
        row.photo_status = "captured"

    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.get("/records", response_model=list[PitScoutingRecordOut])
def list_pit_records(
    event_key: str, team_number: int | None = None, db: Session = Depends(get_db)
) -> list[PitScoutingRecordOut]:
    query = db.query(PitScoutingRecord).filter(PitScoutingRecord.event_key == event_key)
    if team_number is not None:
        query = query.filter(PitScoutingRecord.team_number == team_number)
    return [_to_out(row) for row in query.all()]


@router.get("/records/{record_id}/photo")
def get_pit_photo(record_id: int, db: Session = Depends(get_db)) -> FileResponse:
    row = db.get(PitScoutingRecord, record_id)
    if row is None or row.photo_status != "captured" or row.photo_filename is None:
        raise HTTPException(status_code=404, detail="Photo not found")
    path = pit_photos.photo_path(settings.pit_photos_dir, row.photo_filename)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Photo not found")
    return FileResponse(path, media_type=row.photo_content_type or "image/jpeg")
