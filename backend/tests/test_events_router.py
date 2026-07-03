from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.schemas.tba import TBAEvent, TBAMatch, TBATeam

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


MOCK_TEAMS = [
    TBATeam(key="frc1197", team_number=1197, nickname="TorBots", city="Livonia", state_prov="Michigan", country="USA"),
    TBATeam(key="frc254", team_number=254, nickname="The Cheesy Poofs", city="San Jose", state_prov="California", country="USA"),
    TBATeam(key="frc33", team_number=33, nickname="Killer Bees", city="Auburn Hills", state_prov="Michigan", country="USA"),
]


async def test_list_event_teams_ok():
    with patch("app.routers.events.tba.get_teams_by_event", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_TEAMS
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/2025miket/teams")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    # Sorted by team_number
    assert data[0]["team_number"] == 33
    assert data[1]["team_number"] == 254
    assert data[2]["team_number"] == 1197


async def test_list_event_teams_returns_nickname():
    with patch("app.routers.events.tba.get_teams_by_event", new_callable=AsyncMock) as mock:
        mock.return_value = [MOCK_TEAMS[0]]
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/2025miket/teams")

    data = response.json()
    assert data[0]["nickname"] == "TorBots"
    assert data[0]["key"] == "frc1197"


async def test_list_event_teams_tba_unreachable():
    import httpx

    with patch("app.routers.events.tba.get_teams_by_event", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/2025miket/teams")

    assert response.status_code == 503


async def test_list_event_teams_not_found():
    import httpx

    with patch("app.routers.events.tba.get_teams_by_event", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.HTTPStatusError(
            "not found", request=None, response=type("R", (), {"status_code": 404})()
        )
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/invalid_key/teams")

    assert response.status_code == 404


async def test_list_events_tba_unreachable():
    import httpx

    with patch("app.routers.events.tba.get_events_by_year", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025")

    assert response.status_code == 503


def _mock_match(comp_level: str, match_number: int, set_number: int = 1) -> TBAMatch:
    return TBAMatch(
        key=f"2025miket_{comp_level}{match_number}m{set_number}" if comp_level != "qm" else f"2025miket_qm{match_number}",
        event_key="2025miket",
        comp_level=comp_level,
        match_number=match_number,
        set_number=set_number,
        alliances=None,
    )


async def test_list_team_matches_sorted_by_comp_level_then_number():
    unsorted = [
        _mock_match("f", 1),
        _mock_match("qm", 10),
        _mock_match("sf", 2, 1),
        _mock_match("qm", 2),
        _mock_match("sf", 1, 1),
    ]
    with patch("app.routers.events.tba.get_team_matches_at_event", new_callable=AsyncMock) as mock:
        mock.return_value = unsorted
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/2025miket/teams/1197/matches")

    assert response.status_code == 200
    data = response.json()
    order = [(m["comp_level"], m["match_number"]) for m in data]
    assert order == [("qm", 2), ("qm", 10), ("sf", 1), ("sf", 2), ("f", 1)]
    mock.assert_awaited_once_with("frc1197", "2025miket")


async def test_list_team_matches_not_found():
    import httpx

    with patch("app.routers.events.tba.get_team_matches_at_event", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.HTTPStatusError(
            "not found", request=None, response=type("R", (), {"status_code": 404})()
        )
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/invalid_key/teams/1197/matches")

    assert response.status_code == 404


async def test_list_team_matches_tba_unreachable():
    import httpx

    with patch("app.routers.events.tba.get_team_matches_at_event", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/events/2025/2025miket/teams/1197/matches")

    assert response.status_code == 503
