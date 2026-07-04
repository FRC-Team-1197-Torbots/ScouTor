import pytest
from httpx import AsyncClient, ASGITransport
from app.database import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


VALID_RECORD = {
    "event_key": "2026casd",
    "match_number": 5,
    "team_number": 1197,
    "alliance": "red",
    "alliance_position": 1,
    "scout_name": "Alice",
    "timestamp": "2026-03-15T10:00:00Z",
    "source": "human",
    "confidence": 1.0,
    "season": 2026,
    "auto": {"mobility": True, "fuel_scored": 3, "level1_climb": False},
    "teleop": {"fuel_scored": 12, "played_defense": False, "was_disabled": False},
    "endgame": {"climb_result": "level3"},
    "notes": "Great auto",
}


@pytest.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


async def test_submit_match_record_success(client: AsyncClient):
    response = await client.post("/api/scouting/match", json=VALID_RECORD)
    assert response.status_code == 201
    body = response.json()
    assert "id" in body
    assert body["queued"] is True
    assert body["message"] == "Record received"


async def test_submit_match_record_returns_unique_ids(client: AsyncClient):
    r1 = await client.post("/api/scouting/match", json=VALID_RECORD)
    r2 = await client.post("/api/scouting/match", json=VALID_RECORD)
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r1.json()["id"] != r2.json()["id"]


async def test_submit_match_record_invalid_alliance(client: AsyncClient):
    bad = {**VALID_RECORD, "alliance": "green"}
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_match_record_invalid_climb(client: AsyncClient):
    bad = {**VALID_RECORD, "endgame": {"climb_result": "level99"}}
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_match_record_missing_required_fields(client: AsyncClient):
    response = await client.post("/api/scouting/match", json={})
    assert response.status_code == 422


async def test_submit_match_record_invalid_match_number(client: AsyncClient):
    bad = {**VALID_RECORD, "match_number": 0}
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_match_record_negative_fuel(client: AsyncClient):
    bad = {**VALID_RECORD, "auto": {**VALID_RECORD["auto"], "fuel_scored": -1}}
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_match_record_starting_position_persists(client: AsyncClient):
    from app.database import SessionLocal
    from app.models.scouting_record import ScoutingRecord

    record = {
        **VALID_RECORD,
        "auto": {**VALID_RECORD["auto"], "starting_position": {"x": 0.5, "y": 0.3}},
    }
    response = await client.post("/api/scouting/match", json=record)
    assert response.status_code == 201
    row_id = int(response.json()["id"])

    db = SessionLocal()
    try:
        row = db.get(ScoutingRecord, row_id)
        assert row is not None
        assert row.game_data["auto"]["starting_position"] == {"x": 0.5, "y": 0.3, "rotation": 0}
    finally:
        db.close()


async def test_submit_match_record_starting_position_out_of_bounds(client: AsyncClient):
    bad = {
        **VALID_RECORD,
        "auto": {**VALID_RECORD["auto"], "starting_position": {"x": 1.5, "y": 0.3}},
    }
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_cv_pipeline_record(client: AsyncClient):
    cv_record = {**VALID_RECORD, "source": "cv_pipeline", "confidence": 0.87}
    response = await client.post("/api/scouting/match", json=cv_record)
    assert response.status_code == 201


async def test_submit_match_record_all_climb_results(client: AsyncClient):
    for result in ["none", "level2", "level3", "failed"]:
        record = {**VALID_RECORD, "endgame": {"climb_result": result}}
        response = await client.post("/api/scouting/match", json=record)
        assert response.status_code == 201, f"Expected 201 for climb_result={result}"


async def test_submit_record_with_timeline(client: AsyncClient):
    record = {
        **VALID_RECORD,
        "timeline": [
            {"type": "mobility", "timestamp": 2.1, "phase": "auto", "value": "on"},
            {"type": "fuel", "timestamp": 8.5, "phase": "auto", "value": 1},
            {"type": "fuel", "timestamp": 45.2, "phase": "teleop", "value": 1},
            {"type": "defense", "timestamp": 60.0, "phase": "teleop", "value": "on"},
            {"type": "climb", "timestamp": 122.4, "phase": "endgame", "value": "level3"},
        ],
        "match_started_at": "2026-03-15T10:15:00Z",
    }
    response = await client.post("/api/scouting/match", json=record)
    assert response.status_code == 201


async def test_submit_record_without_timeline_still_valid(client: AsyncClient):
    # timeline and match_started_at are optional — existing records without them must still pass
    response = await client.post("/api/scouting/match", json=VALID_RECORD)
    assert response.status_code == 201


async def test_submit_record_invalid_timeline_phase(client: AsyncClient):
    bad = {
        **VALID_RECORD,
        "timeline": [{"type": "fuel", "timestamp": 5.0, "phase": "pregame", "value": 1}],
    }
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


async def test_submit_record_negative_timeline_timestamp(client: AsyncClient):
    bad = {
        **VALID_RECORD,
        "timeline": [{"type": "fuel", "timestamp": -1.0, "phase": "auto", "value": 1}],
    }
    response = await client.post("/api/scouting/match", json=bad)
    assert response.status_code == 422


# --- persistence + scoring-timeline endpoint -------------------------------


async def test_submit_match_record_persists_row(client: AsyncClient):
    from app.database import SessionLocal
    from app.models.scouting_record import ScoutingRecord

    response = await client.post("/api/scouting/match", json=VALID_RECORD)
    row_id = int(response.json()["id"])

    db = SessionLocal()
    try:
        row = db.get(ScoutingRecord, row_id)
        assert row is not None
        assert row.event_key == "2026casd"
        assert row.team_number == 1197
        assert row.game_data["auto"]["fuel_scored"] == 3
    finally:
        db.close()


async def test_scoring_timeline_empty_for_unseen_team(client: AsyncClient):
    response = await client.get(
        "/api/scouting/team/9999/scoring-timeline", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["match_count"] == 0
    assert body["time_grid"] == []
    assert body["matches"] == []


async def test_scoring_timeline_missing_event_key_422(client: AsyncClient):
    response = await client.get("/api/scouting/team/1197/scoring-timeline")
    assert response.status_code == 422


async def test_scoring_timeline_end_to_end_two_matches(client: AsyncClient):
    record1 = {
        **VALID_RECORD,
        "match_number": 1,
        "timeline": [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 4}],
    }
    record2 = {
        **VALID_RECORD,
        "match_number": 2,
        "timeline": [
            {"type": "level1_climb", "timestamp": 5.0, "phase": "auto", "value": "on"},
            {"type": "level1_climb", "timestamp": 7.0, "phase": "auto", "value": "off"},
            {"type": "fuel", "timestamp": 10.0, "phase": "auto", "value": 2},
        ],
    }
    await client.post("/api/scouting/match", json=record1)
    await client.post("/api/scouting/match", json=record2)

    response = await client.get(
        "/api/scouting/team/1197/scoring-timeline", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["match_count"] == 2
    assert len(body["matches"]) == 2
    assert len(body["time_grid"]) == len(body["mean_score"]) == len(body["stddev_score"])

    # match1 ends at 4, match2's level1_climb correction nets to 0 leaving only its
    # fuel event (+2) -- mean at the end of the match should be (4 + 2) / 2 = 3.0
    assert body["mean_score"][-1] == pytest.approx(3.0)


async def test_scoring_timeline_scoped_to_event_and_team(client: AsyncClient):
    same_team_other_event = {**VALID_RECORD, "event_key": "2026other"}
    other_team_same_event = {**VALID_RECORD, "team_number": 254}
    await client.post("/api/scouting/match", json=VALID_RECORD)
    await client.post("/api/scouting/match", json=same_team_other_event)
    await client.post("/api/scouting/match", json=other_team_same_event)

    response = await client.get(
        "/api/scouting/team/1197/scoring-timeline", params={"event_key": "2026casd"}
    )
    assert response.json()["match_count"] == 1


# --- shot-locations endpoint (ADR-0014) ------------------------------------


async def test_shot_locations_empty_for_unscouted_team(client: AsyncClient):
    response = await client.get(
        "/api/scouting/team/9999/shot-locations", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    assert response.json() == []


async def test_shot_locations_end_to_end(client: AsyncClient):
    record = {
        **VALID_RECORD,
        "timeline": [
            {"type": "fuel_shot", "timestamp": 30.0, "phase": "teleop",
             "value": {"fraction": 0.5, "x": 0.2, "y": 0.4}},
        ],
    }
    await client.post("/api/scouting/match", json=record)

    response = await client.get(
        "/api/scouting/team/1197/shot-locations", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["x"] == 0.2
    assert body[0]["y"] == 0.4
    assert body[0]["fraction"] == 0.5
    assert body[0]["match_number"] == 5  # VALID_RECORD's match_number


# --- match overlay endpoint -------------------------------------------------


async def test_match_overlay_empty_for_unscouted_match(client: AsyncClient):
    response = await client.get(
        "/api/scouting/match/9999/overlay", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["event_key"] == "2026casd"
    assert body["match_number"] == 9999
    assert body["teams"] == []


async def test_match_overlay_missing_event_key_422(client: AsyncClient):
    response = await client.get("/api/scouting/match/5/overlay")
    assert response.status_code == 422


async def test_match_overlay_end_to_end_multiple_teams(client: AsyncClient):
    red_team = {
        **VALID_RECORD,
        "team_number": 1197,
        "alliance": "red",
        "alliance_position": 1,
        "timeline": [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 5}],
    }
    blue_team = {
        **VALID_RECORD,
        "team_number": 254,
        "alliance": "blue",
        "alliance_position": 1,
        "timeline": [{"type": "fuel", "timestamp": 0.0, "phase": "auto", "value": 9}],
    }
    await client.post("/api/scouting/match", json=red_team)
    await client.post("/api/scouting/match", json=blue_team)

    response = await client.get(
        "/api/scouting/match/5/overlay", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["match_number"] == 5
    assert len(body["teams"]) == 2

    by_team = {t["team_number"]: t for t in body["teams"]}
    assert by_team[1197]["alliance"] == "red"
    assert by_team[1197]["final_score"] == pytest.approx(5.0)
    assert by_team[254]["alliance"] == "blue"
    assert by_team[254]["final_score"] == pytest.approx(9.0)
