from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.schemas.tba import TBAEvent

MOCK_EVENT = TBAEvent(
    key="2025miket",
    name="FIM District Kettering University Event #1",
    year=2025,
    start_date="2025-03-05",
    end_date="2025-03-08",
    city="Flint",
    state_prov="Michigan",
    country="USA",
    event_type=1,
)


async def test_list_events_ok():
    with patch("app.routers.events.tba.get_events_by_year", new_callable=AsyncMock) as mock:
        mock.return_value = [MOCK_EVENT]
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["key"] == "2025miket"


async def test_list_events_invalid_year():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/events/1800")

    assert response.status_code == 400


async def test_list_events_tba_unreachable():
    import httpx

    with patch("app.routers.events.tba.get_events_by_year", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025")

    assert response.status_code == 503
