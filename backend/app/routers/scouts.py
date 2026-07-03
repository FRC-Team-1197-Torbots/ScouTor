from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.scout import Scout
from app.schemas.scout import ScoutIn, ScoutOut

router = APIRouter(prefix="/scouts", tags=["scouts"])


def _normalize(name: str) -> str:
    return " ".join(name.split())


def _find_by_name_ci(db: Session, normalized: str) -> Scout | None:
    return (
        db.query(Scout)
        .filter(func.lower(Scout.name) == normalized.lower())
        .one_or_none()
    )


@router.post("", response_model=ScoutOut, status_code=201)
def register_scout(scout: ScoutIn, db: Session = Depends(get_db)) -> ScoutOut:
    """Register a scout by name, or return the existing one for a case/whitespace match.

    No auth — this is a data-quality convenience (consistent attribution for
    scouting records), not a security boundary. See docs/adr/0011.
    """
    normalized = _normalize(scout.name)
    if not normalized:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    existing = _find_by_name_ci(db, normalized)
    if existing is not None:
        return ScoutOut(id=str(existing.id), name=existing.name)

    row = Scout(name=normalized)
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        # Lost a race with a concurrent registration of the same name —
        # the other request's row now exists, so use it instead of erroring.
        db.rollback()
        existing = _find_by_name_ci(db, normalized)
        if existing is not None:
            return ScoutOut(id=str(existing.id), name=existing.name)
        raise
    db.refresh(row)
    return ScoutOut(id=str(row.id), name=row.name)


@router.get("", response_model=list[ScoutOut])
def list_scouts(db: Session = Depends(get_db)) -> list[ScoutOut]:
    rows = db.query(Scout).order_by(func.lower(Scout.name)).all()
    return [ScoutOut(id=str(row.id), name=row.name) for row in rows]
