from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.schemas.tba import TBAEvent

MOCK_EVENTS = [
    TBAEvent(
        key="2026miket",
        name="FIM District Kettering University Event #1",
        year=2026,
        start_date="2026-03-05",
        end_date="2026-03-08",
        city="Flint",
        state_prov="Michigan",
        country="USA",
        event_type=1,
        week=2,
    ),
    TBAEvent(
        key="2026micmp",
        name="FIM District Championship",
        year=2026,
        start_date="2026-04-01",
        end_date="2026-04-04",
        city="Detroit",
        state_prov="Michigan",
        country="USA",
        event_type=2,
        week=None,
    ),
]


async def test_list_team_events_ok():
    with patch("app.routers.teams.tba.get_team_events", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_EVENTS
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/teams/frc1197/events/2026")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    # Sorted by start_date
    assert data[0]["key"] == "2026miket"
    assert data[1]["key"] == "2026micmp"


async def test_list_team_events_returns_week_field():
    with patch("app.routers.teams.tba.get_team_events", new_callable=AsyncMock) as mock:
        mock.return_value = [MOCK_EVENTS[0]]
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/teams/frc1197/events/2026")

    data = response.json()
    assert data[0]["week"] == 2


async def test_list_team_events_invalid_team_key():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/teams/1197/events/2026")

    assert response.status_code == 400


async def test_list_team_events_invalid_year():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/teams/frc1197/events/1800")

    assert response.status_code == 400


async def test_list_team_events_tba_unreachable():
    import httpx

    with patch("app.routers.teams.tba.get_team_events", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/teams/frc1197/events/2026")

    assert response.status_code == 503
