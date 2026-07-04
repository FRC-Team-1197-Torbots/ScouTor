from dataclasses import dataclass

import numpy as np
from sqlalchemy.orm import Session

from app.models.pit_scouting_record import PitScoutingRecord
from app.models.scouting_record import ScoutingRecord
from app.schemas.games.active import ActiveMatchDurationSeconds, ActiveScoringConfig


def _team_context(db: Session, event_key: str, team_number: int) -> dict | None:
    """Looks up a team's pit-reported hopper capacity for fraction-event
    reconstruction (ADR-0014). Returns None if the team hasn't been
    pit-scouted yet at this event — reconstruct_match_series treats that as
    "capacity unknown," contributing 0 points for fraction events rather
    than guessing."""
    row = (
        db.query(PitScoutingRecord)
        .filter(PitScoutingRecord.event_key == event_key, PitScoutingRecord.team_number == team_number)
        .one_or_none()
    )
    if row is None:
        return None
    return {"hopper_capacity": row.game_data.get("hopper_capacity")}


@dataclass
class MatchScoreSeries:
    match_number: int
    points: list[tuple[float, float]]  # (timestamp, cumulative_score) knot points


@dataclass
class TeamScoringTimeline:
    team_number: int
    event_key: str
    match_count: int
    time_grid: list[float]
    mean_score: list[float]
    stddev_score: list[float]
    matches: list[MatchScoreSeries]


@dataclass
class TeamMatchScore:
    team_number: int
    alliance: str
    alliance_position: int
    source: str
    confidence: float
    points: list[tuple[float, float]]  # (timestamp, cumulative_score) knot points
    final_score: float
    auto: dict
    teleop: dict
    endgame: dict


@dataclass
class MatchScoutingOverlay:
    event_key: str
    match_number: int
    teams: list[TeamMatchScore]


@dataclass
class ShotLocation:
    match_number: int
    x: float
    y: float
    fraction: float
    balls: int


def reconstruct_match_series(
    timeline: list[dict],
    scoring_config: dict,
    match_duration: float,
    team_context: dict | None = None,
) -> list[tuple[float, float]]:
    """Replays one match's timeline in timestamp order, returning (t, cumulative_score)
    knot points of the step function, anchored at (0.0, 0.0) and ending no earlier
    than match_duration.

    Incremental event types (e.g. "fuel"): delta = points_per_unit * value, summed.
    State event types (e.g. "mobility", "level1_climb", "climb"): delta = new state's
    point value minus the *previous* point value recorded for that specific event
    type (starting at 0, tracked independently per type) — this is what makes an
    on-then-off correction net to zero instead of double-counting, and keeps two
    different toggles (e.g. mobility vs level1_climb) from sharing state.
    Fraction event types (e.g. "fuel_shot", ADR-0014): delta = points_per_unit *
    round(fraction * team_context["hopper_capacity"]), or 0 if team_context/capacity
    is unknown — never fabricate points from missing pit data.
    """
    ordered = sorted(enumerate(timeline), key=lambda pair: (pair[1]["timestamp"], pair[0]))
    knots: list[tuple[float, float]] = [(0.0, 0.0)]
    cumulative = 0.0
    state_contribution: dict[str, float] = {}

    for _, event in ordered:
        cfg = scoring_config.get(event["type"])
        if cfg is None:
            continue  # unmapped event type -> no score contribution, by design

        if cfg.kind == "incremental":
            delta = cfg.points_per_unit * float(event["value"])
        elif cfg.kind == "fraction":
            capacity = (team_context or {}).get("hopper_capacity")
            fraction = float(event["value"]["fraction"])
            balls = round(fraction * capacity) if capacity else 0
            delta = cfg.points_per_unit * balls
        else:
            new_points = cfg.points_by_value.get(str(event["value"]), 0.0)
            previous = state_contribution.get(event["type"], 0.0)
            delta = new_points - previous
            state_contribution[event["type"]] = new_points

        if delta != 0.0:
            cumulative += delta
            knots.append((float(event["timestamp"]), cumulative))

    if knots[-1][0] < match_duration:
        knots.append((match_duration, cumulative))
    return knots


def resample_to_grid(knots: list[tuple[float, float]], time_grid: np.ndarray) -> np.ndarray:
    """Forward-fills the step function's value onto a regular time grid."""
    times = np.array([k[0] for k in knots])
    scores = np.array([k[1] for k in knots])
    idx = np.searchsorted(times, time_grid, side="right") - 1
    idx = np.clip(idx, 0, len(scores) - 1)
    return scores[idx]


def get_team_scoring_timeline(
    db: Session, event_key: str, team_number: int, grid_step: float = 1.0
) -> TeamScoringTimeline:
    records = (
        db.query(ScoutingRecord)
        .filter(ScoutingRecord.event_key == event_key, ScoutingRecord.team_number == team_number)
        .order_by(ScoutingRecord.match_number)
        .all()
    )

    if not records:
        return TeamScoringTimeline(
            team_number=team_number,
            event_key=event_key,
            match_count=0,
            time_grid=[],
            mean_score=[],
            stddev_score=[],
            matches=[],
        )

    match_duration = float(ActiveMatchDurationSeconds)
    time_grid = np.arange(0.0, match_duration + grid_step, grid_step)
    team_context = _team_context(db, event_key, team_number)

    matches: list[MatchScoreSeries] = []
    resampled_rows: list[np.ndarray] = []
    for row in records:
        timeline = row.game_data.get("timeline", [])
        knots = reconstruct_match_series(timeline, ActiveScoringConfig, match_duration, team_context)
        matches.append(MatchScoreSeries(match_number=row.match_number, points=knots))
        resampled_rows.append(resample_to_grid(knots, time_grid))

    stacked = np.vstack(resampled_rows)
    mean = stacked.mean(axis=0)
    stddev = stacked.std(axis=0)

    return TeamScoringTimeline(
        team_number=team_number,
        event_key=event_key,
        match_count=len(records),
        time_grid=time_grid.tolist(),
        mean_score=mean.tolist(),
        stddev_score=stddev.tolist(),
        matches=matches,
    )


def get_match_scouting_overlay(
    db: Session, event_key: str, match_number: int
) -> MatchScoutingOverlay:
    records = (
        db.query(ScoutingRecord)
        .filter(ScoutingRecord.event_key == event_key, ScoutingRecord.match_number == match_number)
        .order_by(ScoutingRecord.alliance, ScoutingRecord.alliance_position)
        .all()
    )

    match_duration = float(ActiveMatchDurationSeconds)

    teams: list[TeamMatchScore] = []
    for row in records:
        timeline = row.game_data.get("timeline", [])
        team_context = _team_context(db, event_key, row.team_number)
        knots = reconstruct_match_series(timeline, ActiveScoringConfig, match_duration, team_context)
        teams.append(
            TeamMatchScore(
                team_number=row.team_number,
                alliance=row.alliance,
                alliance_position=row.alliance_position,
                source=row.source,
                confidence=row.confidence,
                points=knots,
                final_score=knots[-1][1],
                auto=row.game_data.get("auto", {}),
                teleop=row.game_data.get("teleop", {}),
                endgame=row.game_data.get("endgame", {}),
            )
        )

    return MatchScoutingOverlay(event_key=event_key, match_number=match_number, teams=teams)


def get_team_shot_locations(db: Session, event_key: str, team_number: int) -> list[ShotLocation]:
    """Extracts every "fuel_shot" (fraction-of-hopper, ADR-0014) event a team
    logged across its scouted matches at an event, for a shot-location heat
    map. Ball counts use the same per-team hopper-capacity lookup
    reconstruction uses — 0 if the team hasn't been pit-scouted."""
    records = (
        db.query(ScoutingRecord)
        .filter(ScoutingRecord.event_key == event_key, ScoutingRecord.team_number == team_number)
        .order_by(ScoutingRecord.match_number)
        .all()
    )
    if not records:
        return []

    team_context = _team_context(db, event_key, team_number)
    capacity = (team_context or {}).get("hopper_capacity")

    locations: list[ShotLocation] = []
    for row in records:
        for event in row.game_data.get("timeline", []):
            if event.get("type") != "fuel_shot":
                continue
            value = event.get("value") or {}
            fraction = float(value.get("fraction", 0))
            balls = round(fraction * capacity) if capacity else 0
            locations.append(
                ShotLocation(
                    match_number=row.match_number,
                    x=float(value.get("x", 0)),
                    y=float(value.get("y", 0)),
                    fraction=fraction,
                    balls=balls,
                )
            )
    return locations
