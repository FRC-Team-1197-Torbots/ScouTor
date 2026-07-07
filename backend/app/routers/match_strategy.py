from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.match_strategy_plan import MatchStrategyPlan
from app.schemas.match_strategy import MatchStrategyPlanIn, MatchStrategyPlanOut

router = APIRouter(prefix="/match-strategy", tags=["match-strategy"])


def _to_out(row: MatchStrategyPlan) -> MatchStrategyPlanOut:
    phases = row.phases or {}
    return MatchStrategyPlanOut(
        match_key=row.match_key,
        event_key=row.event_key,
        auto=phases.get("auto", []),
        teleop=phases.get("teleop", []),
        endgame=phases.get("endgame", []),
        notes=row.notes,
        updated_at=row.updated_at,
    )


@router.get("/{match_key}", response_model=MatchStrategyPlanOut)
def get_plan(match_key: str, event_key: str, db: Session = Depends(get_db)) -> MatchStrategyPlanOut:
    row = db.query(MatchStrategyPlan).filter(MatchStrategyPlan.match_key == match_key).one_or_none()
    if row is None:
        return MatchStrategyPlanOut(
            match_key=match_key, event_key=event_key,
            auto=[], teleop=[], endgame=[], notes="", updated_at=None,
        )
    return _to_out(row)


@router.put("/{match_key}", response_model=MatchStrategyPlanOut)
def save_plan(
    match_key: str, payload: MatchStrategyPlanIn, db: Session = Depends(get_db)
) -> MatchStrategyPlanOut:
    row = db.query(MatchStrategyPlan).filter(MatchStrategyPlan.match_key == match_key).one_or_none()
    if row is None:
        row = MatchStrategyPlan(match_key=match_key)
        db.add(row)

    row.event_key = payload.event_key
    row.phases = {
        "auto": [p.model_dump() for p in payload.auto],
        "teleop": [p.model_dump() for p in payload.teleop],
        "endgame": [p.model_dump() for p in payload.endgame],
    }
    row.notes = payload.notes

    db.commit()
    db.refresh(row)
    return _to_out(row)
