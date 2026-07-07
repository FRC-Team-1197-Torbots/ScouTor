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


def _robot(team_number, alliance, x=0.1, y=0.2, rotation=90, paths=None):
    return {
        "team_number": team_number,
        "alliance": alliance,
        "x": x,
        "y": y,
        "rotation": rotation,
        "paths": paths or [],
    }


VALID_PLAN = {
    "event_key": "2026casd",
    "auto": [
        _robot(1197, "red", x=0.1, y=0.2),
        _robot(254, "blue", x=0.9, y=0.2, rotation=270),
    ],
    "teleop": [
        _robot(1197, "red", x=0.3, y=0.4),
    ],
    "endgame": [],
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
    assert body["auto"] == []
    assert body["teleop"] == []
    assert body["endgame"] == []
    assert body["notes"] == ""
    assert body["updated_at"] is None


async def test_save_plan_creates_row_with_independent_phases(client: AsyncClient):
    response = await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    assert response.status_code == 200
    body = response.json()
    assert len(body["auto"]) == 2
    assert len(body["teleop"]) == 1
    assert len(body["endgame"]) == 0
    assert body["notes"] == VALID_PLAN["notes"]
    assert body["updated_at"] is not None


async def test_save_plan_then_get_returns_saved_state(client: AsyncClient):
    await client.put("/api/match-strategy/2026casd_qm5", json=VALID_PLAN)
    response = await client.get(
        "/api/match-strategy/2026casd_qm5", params={"event_key": "2026casd"}
    )
    body = response.json()
    assert body["auto"][0]["team_number"] == 1197
    assert body["teleop"][0]["x"] == 0.3
    assert body["notes"] == VALID_PLAN["notes"]


async def test_save_plan_persists_path_strokes(client: AsyncClient):
    plan = {
        **VALID_PLAN,
        "auto": [
            _robot(1197, "red", paths=[
                {"id": "stroke-1", "points": [{"x": 0.1, "y": 0.2}, {"x": 0.2, "y": 0.3}]},
            ]),
        ],
    }
    await client.put("/api/match-strategy/2026casd_qm5", json=plan)
    response = await client.get(
        "/api/match-strategy/2026casd_qm5", params={"event_key": "2026casd"}
    )
    body = response.json()
    strokes = body["auto"][0]["paths"]
    assert len(strokes) == 1
    assert strokes[0]["id"] == "stroke-1"
    assert strokes[0]["points"] == [{"x": 0.1, "y": 0.2}, {"x": 0.2, "y": 0.3}]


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
    body = response.json()
    assert body["auto"] == []
    assert body["teleop"] == []
    assert body["endgame"] == []


async def test_save_plan_invalid_alliance_422(client: AsyncClient):
    bad = {**VALID_PLAN, "auto": [_robot(1197, "green")]}
    response = await client.put("/api/match-strategy/2026casd_qm5", json=bad)
    assert response.status_code == 422


async def test_save_plan_position_out_of_bounds_422(client: AsyncClient):
    bad = {**VALID_PLAN, "auto": [_robot(1197, "red", x=1.5)]}
    response = await client.put("/api/match-strategy/2026casd_qm5", json=bad)
    assert response.status_code == 422


async def test_save_plan_stroke_point_out_of_bounds_422(client: AsyncClient):
    bad = {
        **VALID_PLAN,
        "auto": [_robot(1197, "red", paths=[{"id": "s1", "points": [{"x": 1.5, "y": 0.2}]}])],
    }
    response = await client.put("/api/match-strategy/2026casd_qm5", json=bad)
    assert response.status_code == 422
