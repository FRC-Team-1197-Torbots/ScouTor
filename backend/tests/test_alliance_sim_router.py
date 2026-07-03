import pytest
import httpx
from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport

from app.database import Base, engine
from app.main import app
from app.services.alliance_sim import AllianceSlot, TeamRankingEntry


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


MOCK_RANKINGS = [
    TeamRankingEntry(
        team_number=254,
        composite_score=0.9,
        epa_total_points=42.0,
        epa_normalized=1.0,
        scouted_avg_points=None,
        tba_qual_rank=1,
        tba_win_rate=0.8,
        projected_final_rps=30.0,
        projected_rank=1,
    ),
    TeamRankingEntry(
        team_number=1197,
        composite_score=0.5,
        epa_total_points=20.0,
        epa_normalized=0.4,
        scouted_avg_points=None,
        tba_qual_rank=5,
        tba_win_rate=0.5,
        projected_final_rps=18.0,
        projected_rank=3,
    ),
]

MOCK_ALLIANCES = [AllianceSlot(seed=1, captain=254, picks=[1197])]


async def test_get_rankings_ok(client: AsyncClient):
    with patch(
        "app.routers.alliance_sim.alliance_sim.compute_rankings", new_callable=AsyncMock
    ) as mock:
        mock.return_value = MOCK_RANKINGS
        response = await client.get("/api/alliance-sim/2026midtr/rankings")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert data[0]["team_number"] == 254


async def test_get_rankings_event_not_found(client: AsyncClient):
    with patch(
        "app.routers.alliance_sim.alliance_sim.compute_rankings", new_callable=AsyncMock
    ) as mock:
        mock.side_effect = httpx.HTTPStatusError(
            "not found", request=None, response=type("R", (), {"status_code": 404})()
        )
        response = await client.get("/api/alliance-sim/badkey/rankings")

    assert response.status_code == 404


async def test_get_rankings_upstream_unreachable(client: AsyncClient):
    with patch(
        "app.routers.alliance_sim.alliance_sim.compute_rankings", new_callable=AsyncMock
    ) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        response = await client.get("/api/alliance-sim/2026midtr/rankings")

    assert response.status_code == 503


async def test_generate_ok(client: AsyncClient):
    with patch(
        "app.routers.alliance_sim.alliance_sim.compute_rankings", new_callable=AsyncMock
    ) as mock_rank, patch(
        "app.routers.alliance_sim.alliance_sim.generate_auto_pick"
    ) as mock_pick:
        mock_rank.return_value = MOCK_RANKINGS
        mock_pick.return_value = MOCK_ALLIANCES
        response = await client.post("/api/alliance-sim/2026midtr/generate")

    assert response.status_code == 200
    body = response.json()
    assert len(body["rankings"]) == 2
    assert len(body["alliances"]) == 1
    assert body["alliances"][0]["captain"] == 254


async def test_generate_custom_alliance_count(client: AsyncClient):
    with patch(
        "app.routers.alliance_sim.alliance_sim.compute_rankings", new_callable=AsyncMock
    ) as mock_rank, patch(
        "app.routers.alliance_sim.alliance_sim.generate_auto_pick"
    ) as mock_pick:
        mock_rank.return_value = MOCK_RANKINGS
        mock_pick.return_value = MOCK_ALLIANCES
        response = await client.post(
            "/api/alliance-sim/2026midtr/generate?num_alliances=4&picks_per_alliance=1"
        )

    assert response.status_code == 200
    mock_pick.assert_called_once_with(MOCK_RANKINGS, 4, 1)


SCENARIO_PAYLOAD = {
    "name": "Post-quals baseline",
    "method": "auto",
    "ranking_snapshot": [
        {
            "team_number": 254,
            "composite_score": 0.9,
            "epa_total_points": 42.0,
            "epa_normalized": 1.0,
            "scouted_avg_points": None,
            "tba_qual_rank": 1,
            "tba_win_rate": 0.8,
            "projected_final_rps": 30.0,
            "projected_rank": 1,
        }
    ],
    "alliances": [{"seed": 1, "captain": 254, "picks": [1197]}],
}


async def test_save_scenario_then_list(client: AsyncClient):
    save_response = await client.post(
        "/api/alliance-sim/2026midtr/scenarios", json=SCENARIO_PAYLOAD
    )
    assert save_response.status_code == 201
    saved = save_response.json()
    assert saved["id"] is not None
    assert saved["event_key"] == "2026midtr"
    assert saved["created_at"] is not None
    assert saved["ranking_snapshot"] == SCENARIO_PAYLOAD["ranking_snapshot"]
    assert saved["alliances"] == SCENARIO_PAYLOAD["alliances"]

    list_response = await client.get("/api/alliance-sim/2026midtr/scenarios")
    assert list_response.status_code == 200
    scenarios = list_response.json()
    assert len(scenarios) == 1
    assert scenarios[0]["id"] == saved["id"]


async def test_save_scenario_scoped_to_event_key(client: AsyncClient):
    await client.post("/api/alliance-sim/2026midtr/scenarios", json=SCENARIO_PAYLOAD)
    await client.post("/api/alliance-sim/2026casd/scenarios", json=SCENARIO_PAYLOAD)

    response = await client.get("/api/alliance-sim/2026midtr/scenarios")
    scenarios = response.json()
    assert len(scenarios) == 1
    assert scenarios[0]["event_key"] == "2026midtr"


async def test_list_scenarios_empty_event(client: AsyncClient):
    response = await client.get("/api/alliance-sim/2026nothingsaved/scenarios")
    assert response.status_code == 200
    assert response.json() == []


async def test_delete_scenario_ok(client: AsyncClient):
    save_response = await client.post(
        "/api/alliance-sim/2026midtr/scenarios", json=SCENARIO_PAYLOAD
    )
    scenario_id = save_response.json()["id"]

    delete_response = await client.delete(f"/api/alliance-sim/scenarios/{scenario_id}")
    assert delete_response.status_code == 204

    list_response = await client.get("/api/alliance-sim/2026midtr/scenarios")
    assert list_response.json() == []


async def test_delete_scenario_not_found(client: AsyncClient):
    response = await client.delete("/api/alliance-sim/scenarios/999999")
    assert response.status_code == 404


async def test_save_scenario_invalid_method(client: AsyncClient):
    bad = {**SCENARIO_PAYLOAD, "method": "bogus"}
    response = await client.post("/api/alliance-sim/2026midtr/scenarios", json=bad)
    assert response.status_code == 422
