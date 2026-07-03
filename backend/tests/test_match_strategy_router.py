import pytest
from httpx import AsyncClient, ASGITransport
from app.database import Base, engine
from app.main import app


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


VALID_PLAN = {
    "event_key": "2026casd",
    "robot_positions": [
        {"team_number": 1197, "alliance": "red", "x": 0.1, "y": 0.2, "rotation": 90},
        {"team_number": 254, "alliance": "blue", "x": 0.9, "y": 0.2, "rotation": 270},
    ],
    "notes": "Cover the left side, they auto-line early.",
}


async def test_get_plan_default_empty_for_unseen_match(client: AsyncClient):
    response = await client.get(
        "/api/match-strategy/2026casd_qm5", params={"event_key": "2026casd"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["match_key"] == "2026casd_qm5"
    assert body["event_key"] == "2026casd"
    assert body["robot_positions"] == []
    assert body["notes"] == ""
    assert body["updated_at"] is None


async def test_save_plan_creates_row(client: AsyncClient):
    response = await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    assert response.status_code == 200
    body = response.json()
    assert len(body["robot_positions"]) == 2
    assert body["notes"] == VALID_PLAN["notes"]
    assert body["updated_at"] is not None


async def test_save_plan_then_get_returns_saved_state(client: AsyncClient):
    await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    response = await client.get(
        "/api/match-strategy/2026casd_qm5", params={"event_key": "2026casd"}
    )
    body = response.json()
    assert body["robot_positions"][0]["team_number"] == 1197
    assert body["notes"] == VALID_PLAN["notes"]


async def test_save_plan_twice_upserts_not_duplicates(client: AsyncClient):
    await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    updated = {**VALID_PLAN, "notes": "Changed plan after alliance briefing"}
    await client.put("/api/match-strategy/2026casd_qm5", json=updated)

    from app.database import SessionLocal
    from app.models.match_strategy_plan import MatchStrategyPlan

    db = SessionLocal()
    try:
        rows = (
            db.query(MatchStrategyPlan)
            .filter(MatchStrategyPlan.match_key == "2026casd_qm5")
            .all()
        )
        assert len(rows) == 1
        assert rows[0].notes == "Changed plan after alliance briefing"
    finally:
        db.close()


async def test_plans_scoped_by_match_key(client: AsyncClient):
    await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    response = await client.get(
        "/api/match-strategy/2026casd_qm6", params={"event_key": "2026casd"}
    )
    assert response.json()["robot_positions"] == []


async def test_save_plan_invalid_alliance_422(client: AsyncClient):
    bad = {
        **VALID_PLAN,
        "robot_positions": [{"team_number": 1197, "alliance": "green", "x": 0.1, "y": 0.2}],
    }
    response = await client.put("/api/match-strategy/2026casd_qm5", json=bad)
    assert response.status_code == 422


async def test_save_plan_position_out_of_bounds_422(client: AsyncClient):
    bad = {
        **VALID_PLAN,
        "robot_positions": [{"team_number": 1197, "alliance": "red", "x": 1.5, "y": 0.2}],
    }
    response = await client.put("/api/match-strategy/2026casd_qm5", json=bad)
    assert response.status_code == 422
