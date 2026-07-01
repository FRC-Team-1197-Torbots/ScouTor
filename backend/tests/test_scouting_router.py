import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app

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


async def test_submit_cv_pipeline_record(client: AsyncClient):
    cv_record = {**VALID_RECORD, "source": "cv_pipeline", "confidence": 0.87}
    response = await client.post("/api/scouting/match", json=cv_record)
    assert response.status_code == 201


async def test_submit_match_record_all_climb_results(client: AsyncClient):
    for result in ["none", "level2", "level3", "failed"]:
        record = {**VALID_RECORD, "endgame": {"climb_result": result}}
        response = await client.post("/api/scouting/match", json=record)
        assert response.status_code == 201, f"Expected 201 for climb_result={result}"
