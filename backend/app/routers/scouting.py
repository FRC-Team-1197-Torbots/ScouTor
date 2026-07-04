from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.scouting_record import ScoutingRecord
from app.schemas.scouting import (
    MatchScoreSeriesOut,
    MatchScoutingOverlayOut,
    MatchScoutingRecord,
    MatchScoutingResponse,
    ShotLocationOut,
    TeamMatchScoreOut,
    TeamScoringTimelineOut,
)
from app.services import scouting_analysis

router = APIRouter(prefix="/scouting", tags=["scouting"])


@router.post("/match", response_model=MatchScoutingResponse, status_code=201)
def submit_match_record(record: MatchScoutingRecord, db: Session = Depends(get_db)) -> MatchScoutingResponse:
    """Accept a scouted match record from a scout form or CV pipeline and persist it."""
    row = ScoutingRecord(
        event_key=record.event_key,
        match_number=record.match_number,
        team_number=record.team_number,
        alliance=record.alliance,
        alliance_position=record.alliance_position,
        scout_name=record.scout_name,
        timestamp=record.timestamp,
        source=record.source,
        confidence=record.confidence,
        season=record.season,
        game_data={
            "auto": record.auto.model_dump(),
            "teleop": record.teleop.model_dump(),
            "endgame": record.endgame.model_dump(),
            "notes": record.notes,
            "timeline": [e.model_dump() for e in record.timeline],
            "match_started_at": record.match_started_at,
        },
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return MatchScoutingResponse(id=str(row.id))


@router.get("/team/{team_number}/scoring-timeline", response_model=TeamScoringTimelineOut)
def get_team_scoring_timeline(
    team_number: int, event_key: str, db: Session = Depends(get_db)
) -> TeamScoringTimelineOut:
    result = scouting_analysis.get_team_scoring_timeline(db, event_key, team_number)
    return TeamScoringTimelineOut(
        team_number=result.team_number,
        event_key=result.event_key,
        match_count=result.match_count,
        time_grid=result.time_grid,
        mean_score=result.mean_score,
        stddev_score=result.stddev_score,
        matches=[
            MatchScoreSeriesOut(match_number=m.match_number, points=m.points)
            for m in result.matches
        ],
    )


@router.get("/match/{match_number}/overlay", response_model=MatchScoutingOverlayOut)
def get_match_scouting_overlay(
    match_number: int, event_key: str, db: Session = Depends(get_db)
) -> MatchScoutingOverlayOut:
    result = scouting_analysis.get_match_scouting_overlay(db, event_key, match_number)
    return MatchScoutingOverlayOut(
        event_key=result.event_key,
        match_number=result.match_number,
        teams=[
            TeamMatchScoreOut(
                team_number=t.team_number,
                alliance=t.alliance,
                alliance_position=t.alliance_position,
                source=t.source,
                confidence=t.confidence,
                points=t.points,
                final_score=t.final_score,
                auto=t.auto,
                teleop=t.teleop,
                endgame=t.endgame,
            )
            for t in result.teams
        ],
    )


@router.get("/team/{team_number}/shot-locations", response_model=list[ShotLocationOut])
def get_team_shot_locations(
    team_number: int, event_key: str, db: Session = Depends(get_db)
) -> list[ShotLocationOut]:
    locations = scouting_analysis.get_team_shot_locations(db, event_key, team_number)
    return [
        ShotLocationOut(match_number=loc.match_number, x=loc.x, y=loc.y, fraction=loc.fraction, balls=loc.balls)
        for loc in locations
    ]
