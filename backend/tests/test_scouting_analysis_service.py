import numpy as np
import pytest

from app.database import Base, engine, SessionLocal
from app.models.pit_scouting_record import PitScoutingRecord
from app.models.scouting_record import ScoutingRecord
from app.schemas.games.y2026_scoring import FractionEventConfig, IncrementalEventConfig, StateEventConfig
from app.services.scouting_analysis import (
    get_match_scouting_overlay,
    get_team_scoring_timeline,
    get_team_shot_locations,
    reconstruct_match_series,
    resample_to_grid,
)

SCORING_CONFIG = {
    "fuel": IncrementalEventConfig(points_per_unit=1.0),
    "fuel_shot": FractionEventConfig(points_per_unit=1.0),
    "mobility": StateEventConfig(points_by_value={"on": 0.0, "off": 0.0}),
    "level1_climb": StateEventConfig(points_by_value={"on": 15.0, "off": 0.0}),
    "climb": StateEventConfig(
        points_by_value={"none": 0.0, "level2": 20.0, "level3": 30.0, "failed": 0.0}
    ),
}
MATCH_DURATION = 160.0


def _event(type_: str, timestamp: float, value) -> dict:
    return {"type": type_, "timestamp": timestamp, "phase": "auto", "value": value}


# --- reconstruct_match_series ---------------------------------------------


def test_incremental_fuel_events_sum_with_sign():
    timeline = [
        _event("fuel", 5.0, 1),
        _event("fuel", 8.0, 1),
        _event("fuel", 12.0, -1),  # scout decrements a miscounted fuel
    ]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    assert knots[-1] == (MATCH_DURATION, 1.0)


def test_state_event_on_then_off_correction_nets_to_zero_mobility():
    # mobility has no point value in config -- both intermediate and final should be 0
    timeline = [_event("mobility", 3.0, "on"), _event("mobility", 5.0, "off")]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    scores = [s for _, s in knots]
    assert all(s == 0.0 for s in scores)


def test_state_event_on_then_off_correction_nets_to_zero_level1_climb():
    # level1_climb IS worth points -- the literal correctness case the ADR calls out.
    timeline = [_event("level1_climb", 3.0, "on"), _event("level1_climb", 5.0, "off")]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)

    # (0,0) -> "on" jumps to +15 -> "off" drops back to 0, never double-counted to +30/+15,+15
    assert knots[0] == (0.0, 0.0)
    assert knots[1] == (3.0, 15.0)
    assert knots[2] == (5.0, 0.0)
    assert knots[-1][1] == 0.0  # final net score after the correction


def test_two_different_state_types_tracked_independently():
    timeline = [
        _event("mobility", 1.0, "on"),
        _event("level1_climb", 2.0, "on"),  # +15
        _event("mobility", 3.0, "off"),  # mobility net 0, must not touch level1_climb's +15
    ]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    assert knots[-1][1] == 15.0


def test_climb_state_transitions_four_way():
    timeline = [
        _event("climb", 140.0, "level2"),  # +20
        _event("climb", 145.0, "level3"),  # scout upgrades: +30 total, delta +10
        _event("climb", 150.0, "failed"),  # misclick correction: 0 total, delta -30
    ]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    scores = [s for _, s in knots]
    # (0,0) -> level2 (+20) -> level3 (+10, total 30) -> failed (-30, total 0) -> pinned final knot
    assert scores == [0.0, 20.0, 30.0, 0.0, 0.0]
    assert knots[-1][0] == MATCH_DURATION


def test_unknown_event_type_ignored_not_crashed():
    timeline = [_event("some_future_event_type", 10.0, "on"), _event("fuel", 20.0, 1)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    assert knots[-1] == (MATCH_DURATION, 1.0)


def test_knots_pinned_to_match_duration():
    timeline = [_event("fuel", 10.0, 1)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    assert knots[-1][0] == MATCH_DURATION


def test_empty_timeline_yields_flat_zero_knots():
    knots = reconstruct_match_series([], SCORING_CONFIG, MATCH_DURATION)
    assert knots == [(0.0, 0.0), (MATCH_DURATION, 0.0)]


# --- fraction events (ADR-0014) --------------------------------------------


def _shot_event(timestamp: float, fraction: float, x: float = 0.5, y: float = 0.5) -> dict:
    return {"type": "fuel_shot", "timestamp": timestamp, "phase": "teleop", "value": {"fraction": fraction, "x": x, "y": y}}


def test_fraction_event_with_known_capacity_computes_points():
    timeline = [_shot_event(10.0, 0.75)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION, {"hopper_capacity": 20})
    # round(0.75 * 20) = 15 balls * 1.0 pt/ball
    assert knots[-1] == (MATCH_DURATION, 15.0)


def test_fraction_event_with_unknown_capacity_contributes_zero():
    timeline = [_shot_event(10.0, 0.75)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION, team_context=None)
    assert knots[-1] == (MATCH_DURATION, 0.0)


def test_fraction_event_with_capacity_present_but_none_contributes_zero():
    timeline = [_shot_event(10.0, 0.75)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION, {"hopper_capacity": None})
    assert knots[-1] == (MATCH_DURATION, 0.0)


def test_fraction_and_incremental_events_combine():
    timeline = [_shot_event(10.0, 0.5), _event("fuel", 20.0, 2)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION, {"hopper_capacity": 10})
    # round(0.5 * 10) = 5 balls, plus 2 from the plain incremental fuel event
    assert knots[-1] == (MATCH_DURATION, 7.0)


def test_reconstruct_match_series_team_context_defaults_to_none():
    # Existing call sites/tests that don't pass team_context must keep working.
    timeline = [_event("fuel", 10.0, 3)]
    knots = reconstruct_match_series(timeline, SCORING_CONFIG, MATCH_DURATION)
    assert knots[-1] == (MATCH_DURATION, 3.0)


# --- resample_to_grid ------------------------------------------------------


def test_resample_to_grid_forward_fills_step_function():
    knots = [(0.0, 0.0), (5.0, 10.0), (12.0, 25.0)]
    grid = np.array([0.0, 4.0, 5.0, 6.0, 11.9, 12.0, 20.0])
    result = resample_to_grid(knots, grid)
    assert result.tolist() == [0.0, 0.0, 10.0, 10.0, 10.0, 25.0, 25.0]


# --- get_team_scoring_timeline (DB-backed) --------------------------------


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def _make_pit_record(event_key, team_number, hopper_capacity=None, no_hopper=False):
    return PitScoutingRecord(
        client_id=f"pit-{event_key}-{team_number}",
        event_key=event_key,
        team_number=team_number,
        scout_name="Test",
        timestamp="2026-03-15T09:00:00Z",
        source="human",
        confidence=1.0,
        season=2026,
        game_data={"hopper_capacity": hopper_capacity, "no_hopper": no_hopper},
    )


def _make_record(
    event_key,
    team_number,
    match_number,
    timeline,
    alliance="red",
    alliance_position=1,
    source="human",
    confidence=1.0,
):
    return ScoutingRecord(
        event_key=event_key,
        match_number=match_number,
        team_number=team_number,
        alliance=alliance,
        alliance_position=alliance_position,
        scout_name="Test",
        timestamp="2026-03-15T10:00:00Z",
        source=source,
        confidence=confidence,
        season=2026,
        game_data={
            "auto": {}, "teleop": {}, "endgame": {}, "notes": "",
            "timeline": timeline, "match_started_at": None,
        },
    )


def test_get_team_scoring_timeline_no_records_returns_empty():
    db = SessionLocal()
    try:
        result = get_team_scoring_timeline(db, "2026casd", 9999)
        assert result.match_count == 0
        assert result.time_grid == []
        assert result.mean_score == []
        assert result.stddev_score == []
        assert result.matches == []
    finally:
        db.close()


def test_get_team_scoring_timeline_mean_and_stddev():
    db = SessionLocal()
    try:
        # Match 1: flat 10 points scored at t=0 (constant 10 across the whole grid)
        db.add(_make_record("2026casd", 1197, 1, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 10}]))
        # Match 2: flat 20 points scored at t=0
        db.add(_make_record("2026casd", 1197, 2, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 20}]))
        db.commit()

        result = get_team_scoring_timeline(db, "2026casd", 1197)

        assert result.match_count == 2
        assert len(result.matches) == 2
        # Both matches score their full total immediately at t=0 and hold flat --
        # mean should be 15 and stddev 5 at every grid point.
        assert all(abs(m - 15.0) < 1e-9 for m in result.mean_score)
        assert all(abs(s - 5.0) < 1e-9 for s in result.stddev_score)
    finally:
        db.close()


def test_get_team_scoring_timeline_scoped_to_event_and_team():
    db = SessionLocal()
    try:
        db.add(_make_record("2026casd", 1197, 1, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 5}]))
        db.add(_make_record("2026other", 1197, 1, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 99}]))
        db.add(_make_record("2026casd", 254, 1, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 99}]))
        db.commit()

        result = get_team_scoring_timeline(db, "2026casd", 1197)
        assert result.match_count == 1
        assert result.mean_score[0] == 5.0
    finally:
        db.close()


# --- get_match_scouting_overlay (DB-backed) -------------------------------


def test_get_match_scouting_overlay_no_records_returns_empty():
    db = SessionLocal()
    try:
        result = get_match_scouting_overlay(db, "2026casd", 9999)
        assert result.event_key == "2026casd"
        assert result.match_number == 9999
        assert result.teams == []
    finally:
        db.close()


def test_get_match_scouting_overlay_one_entry_per_scouted_team():
    db = SessionLocal()
    try:
        db.add(_make_record(
            "2026casd", 1197, 5,
            [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 10}],
            alliance="red", alliance_position=1,
        ))
        db.add(_make_record(
            "2026casd", 254, 5,
            [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 20}],
            alliance="blue", alliance_position=1,
        ))
        db.commit()

        result = get_match_scouting_overlay(db, "2026casd", 5)
        assert len(result.teams) == 2
        by_team = {t.team_number: t for t in result.teams}
        assert by_team[1197].alliance == "red"
        assert by_team[1197].final_score == 10.0
        assert by_team[254].alliance == "blue"
        assert by_team[254].final_score == 20.0
    finally:
        db.close()


def test_get_match_scouting_overlay_scoped_to_event_and_match():
    db = SessionLocal()
    try:
        db.add(_make_record("2026casd", 1197, 5, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 5}]))
        db.add(_make_record("2026casd", 1197, 6, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 99}]))
        db.add(_make_record("2026other", 1197, 5, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 99}]))
        db.commit()

        result = get_match_scouting_overlay(db, "2026casd", 5)
        assert len(result.teams) == 1
        assert result.teams[0].final_score == 5.0
    finally:
        db.close()


def test_get_match_scouting_overlay_duplicate_records_both_kept():
    # Same team scouted twice for the same match (e.g. synced twice) --
    # must surface both, not silently merge/overwrite one.
    db = SessionLocal()
    try:
        db.add(_make_record("2026casd", 1197, 5, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 5}]))
        db.add(_make_record("2026casd", 1197, 5, [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 8}]))
        db.commit()

        result = get_match_scouting_overlay(db, "2026casd", 5)
        assert len(result.teams) == 2
        scores = sorted(t.final_score for t in result.teams)
        assert scores == [5.0, 8.0]
    finally:
        db.close()


def test_get_match_scouting_overlay_carries_source_and_confidence():
    db = SessionLocal()
    try:
        db.add(_make_record(
            "2026casd", 1197, 5, [], source="cv_pipeline", confidence=0.8,
        ))
        db.commit()

        result = get_match_scouting_overlay(db, "2026casd", 5)
        assert result.teams[0].source == "cv_pipeline"
        assert result.teams[0].confidence == 0.8
    finally:
        db.close()


# --- per-team hopper capacity lookup (ADR-0014) ----------------------------


def test_get_team_scoring_timeline_uses_pit_hopper_capacity():
    db = SessionLocal()
    try:
        db.add(_make_pit_record("2026casd", 1197, hopper_capacity=20))
        db.add(_make_record(
            "2026casd", 1197, 1,
            [{"type": "fuel_shot", "timestamp": 0.0, "phase": "teleop",
              "value": {"fraction": 0.5, "x": 0.5, "y": 0.5}}],
        ))
        db.commit()

        result = get_team_scoring_timeline(db, "2026casd", 1197)
        # round(0.5 * 20) = 10 balls
        assert result.mean_score[-1] == 10.0
    finally:
        db.close()


def test_get_team_scoring_timeline_without_pit_record_zeroes_fraction_events():
    db = SessionLocal()
    try:
        db.add(_make_record(
            "2026casd", 1197, 1,
            [{"type": "fuel_shot", "timestamp": 0.0, "phase": "teleop",
              "value": {"fraction": 0.5, "x": 0.5, "y": 0.5}}],
        ))
        db.commit()

        result = get_team_scoring_timeline(db, "2026casd", 1197)
        assert result.mean_score[-1] == 0.0
    finally:
        db.close()


def test_get_match_scouting_overlay_uses_per_team_pit_hopper_capacity():
    db = SessionLocal()
    try:
        db.add(_make_pit_record("2026casd", 1197, hopper_capacity=20))
        db.add(_make_pit_record("2026casd", 254, hopper_capacity=10))
        db.add(_make_record(
            "2026casd", 1197, 5,
            [{"type": "fuel_shot", "timestamp": 0.0, "phase": "teleop",
              "value": {"fraction": 0.5, "x": 0.5, "y": 0.5}}],
            alliance="red",
        ))
        db.add(_make_record(
            "2026casd", 254, 5,
            [{"type": "fuel_shot", "timestamp": 0.0, "phase": "teleop",
              "value": {"fraction": 1.0, "x": 0.5, "y": 0.5}}],
            alliance="blue",
        ))
        db.commit()

        result = get_match_scouting_overlay(db, "2026casd", 5)
        by_team = {t.team_number: t for t in result.teams}
        assert by_team[1197].final_score == 10.0  # round(0.5 * 20)
        assert by_team[254].final_score == 10.0  # round(1.0 * 10)
    finally:
        db.close()


# --- get_team_shot_locations (ADR-0014) ------------------------------------


def test_get_team_shot_locations_no_records_returns_empty():
    db = SessionLocal()
    try:
        assert get_team_shot_locations(db, "2026casd", 9999) == []
    finally:
        db.close()


def test_get_team_shot_locations_extracts_fuel_shot_events_only():
    db = SessionLocal()
    try:
        db.add(_make_pit_record("2026casd", 1197, hopper_capacity=20))
        db.add(_make_record(
            "2026casd", 1197, 1,
            [
                {"type": "fuel_shot", "timestamp": 10.0, "phase": "teleop",
                 "value": {"fraction": 0.5, "x": 0.3, "y": 0.6}},
                {"type": "fuel", "timestamp": 20.0, "phase": "teleop", "value": 1},
                {"type": "mobility", "timestamp": 1.0, "phase": "auto", "value": "on"},
            ],
        ))
        db.commit()

        locations = get_team_shot_locations(db, "2026casd", 1197)
        assert len(locations) == 1
        assert locations[0].match_number == 1
        assert locations[0].x == 0.3
        assert locations[0].y == 0.6
        assert locations[0].fraction == 0.5
        assert locations[0].balls == 10  # round(0.5 * 20)
    finally:
        db.close()


def test_get_team_shot_locations_across_multiple_matches():
    db = SessionLocal()
    try:
        db.add(_make_pit_record("2026casd", 1197, hopper_capacity=10))
        db.add(_make_record(
            "2026casd", 1197, 1,
            [{"type": "fuel_shot", "timestamp": 5.0, "phase": "teleop",
              "value": {"fraction": 0.5, "x": 0.1, "y": 0.1}}],
        ))
        db.add(_make_record(
            "2026casd", 1197, 2,
            [{"type": "fuel_shot", "timestamp": 5.0, "phase": "teleop",
              "value": {"fraction": 1.0, "x": 0.9, "y": 0.9}}],
        ))
        db.commit()

        locations = get_team_shot_locations(db, "2026casd", 1197)
        assert sorted(l.match_number for l in locations) == [1, 2]
        assert sorted(l.balls for l in locations) == [5, 10]
    finally:
        db.close()


def test_get_team_shot_locations_without_pit_record_zeroes_balls():
    db = SessionLocal()
    try:
        db.add(_make_record(
            "2026casd", 1197, 1,
            [{"type": "fuel_shot", "timestamp": 5.0, "phase": "teleop",
              "value": {"fraction": 0.5, "x": 0.1, "y": 0.1}}],
        ))
        db.commit()

        locations = get_team_shot_locations(db, "2026casd", 1197)
        assert len(locations) == 1
        assert locations[0].balls == 0
        assert locations[0].fraction == 0.5  # raw observation still preserved
    finally:
        db.close()
