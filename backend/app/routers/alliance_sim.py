from dataclasses import asdict
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import httpx

from app.database import get_db
from app.models.alliance_simulation import AllianceSimulation
from app.schemas.alliance_sim import (
    AllianceSlotOut,
    GenerateResponse,
    RankingEntryOut,
    ScenarioCreate,
    ScenarioOut,
)
from app.services import alliance_sim

router = APIRouter(prefix="/alliance-sim", tags=["alliance-sim"])


@router.get("/{event_key}/rankings", response_model=list[RankingEntryOut])
async def get_rankings(event_key: str) -> list[RankingEntryOut]:
    try:
        rankings = await alliance_sim.compute_rankings(event_key)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Event not found") from exc
        raise HTTPException(status_code=502, detail="Upstream request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Upstream service unreachable") from exc
    return [RankingEntryOut(**asdict(r)) for r in rankings]


@router.post("/{event_key}/generate", response_model=GenerateResponse)
async def generate(
    event_key: str, num_alliances: int = 8, picks_per_alliance: int = 2
) -> GenerateResponse:
    try:
        rankings = await alliance_sim.compute_rankings(event_key)
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(status_code=404, detail="Event not found") from exc
        raise HTTPException(status_code=502, detail="Upstream request failed") from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail="Upstream service unreachable") from exc

    alliances = alliance_sim.generate_auto_pick(rankings, num_alliances, picks_per_alliance)
    return GenerateResponse(
        rankings=[RankingEntryOut(**asdict(r)) for r in rankings],
        alliances=[AllianceSlotOut(**asdict(a)) for a in alliances],
    )


@router.post("/{event_key}/scenarios", response_model=ScenarioOut, status_code=201)
def save_scenario(
    event_key: str, payload: ScenarioCreate, db: Session = Depends(get_db)
) -> AllianceSimulation:
    row = AllianceSimulation(
        event_key=event_key,
        name=payload.name,
        method=payload.method,
        ranking_snapshot=[r.model_dump() for r in payload.ranking_snapshot],
        alliances=[a.model_dump() for a in payload.alliances],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/{event_key}/scenarios", response_model=list[ScenarioOut])
def list_scenarios(event_key: str, db: Session = Depends(get_db)) -> list[AllianceSimulation]:
    return (
        db.query(AllianceSimulation)
        .filter(AllianceSimulation.event_key == event_key)
        .order_by(AllianceSimulation.created_at.desc())
        .all()
    )


@router.delete("/scenarios/{scenario_id}", status_code=204)
def delete_scenario(scenario_id: int, db: Session = Depends(get_db)) -> None:
    row = db.get(AllianceSimulation, scenario_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Scenario not found")
    db.delete(row)
    db.commit()
