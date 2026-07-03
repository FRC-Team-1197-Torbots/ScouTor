from unittest.mock import AsyncMock, patch
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.schemas.tba import (
    TBAMatch,
    TBAMatchAlliance,
    TBAMatchAlliances,
    TBAMatchVideo,
)

MOCK_MATCH_PLAYED = TBAMatch(
    key="2026miket_qm5",
    event_key="2026miket",
    comp_level="qm",
    match_number=5,
    set_number=1,
    winning_alliance="red",
    actual_time=1743000000,
    videos=[
        TBAMatchVideo(type="youtube", key="dQw4w9WgXcQ"),
        TBAMatchVideo(type="tba", key="some_tba_key"),
    ],
    alliances=TBAMatchAlliances(
        red=TBAMatchAlliance(team_keys=["frc217", "frc254", "frc1114"]),
        blue=TBAMatchAlliance(team_keys=["frc118", "frc330", "frc971"]),
    ),
)

MOCK_MATCH_UNPLAYED = TBAMatch(
    key="2026miket_qm10",
    event_key="2026miket",
    comp_level="qm",
    match_number=10,
    set_number=1,
    winning_alliance=None,
    actual_time=None,
    videos=[],
)


async def test_get_match_ok():
    with patch("app.routers.matches.tba.get_match", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_MATCH_PLAYED
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/matches/2026miket_qm5")

    assert response.status_code == 200
    data = response.json()
    assert data["key"] == "2026miket_qm5"
    assert data["actual_time"] == 1743000000
    assert len(data["videos"]) == 2
    assert data["videos"][0]["type"] == "youtube"
    assert data["videos"][0]["key"] == "dQw4w9WgXcQ"
    assert data["alliances"]["red"]["team_keys"] == ["frc217", "frc254", "frc1114"]
    assert data["alliances"]["blue"]["team_keys"] == ["frc118", "frc330", "frc971"]


def test_match_team_numbers_property():
    assert MOCK_MATCH_PLAYED.team_numbers == [118, 217, 254, 330, 971, 1114]
    assert MOCK_MATCH_UNPLAYED.team_numbers == []


async def test_get_match_unplayed():
    with patch("app.routers.matches.tba.get_match", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_MATCH_UNPLAYED
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/matches/2026miket_qm10")

    assert response.status_code == 200
    data = response.json()
    assert data["actual_time"] is None
    assert data["videos"] == []


async def test_get_match_invalid_key():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/matches/not_a_valid_key")

    assert response.status_code == 400


async def test_get_match_not_found():
    import httpx

    with patch("app.routers.matches.tba.get_match", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.HTTPStatusError(
            "not found", request=None, response=type("R", (), {"status_code": 404})()
        )
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/matches/2026miket_qm999")

    assert response.status_code == 404


async def test_get_match_tba_unreachable():
    import httpx

    with patch("app.routers.matches.tba.get_match", new_callable=AsyncMock) as mock:
        mock.side_effect = httpx.RequestError("connection failed")
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/matches/2026miket_qm5")

    assert response.status_code == 503


async def test_get_playoff_match_key_valid():
    with patch("app.routers.matches.tba.get_match", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_MATCH_PLAYED
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            r1 = await client.get("/api/matches/2026miket_sf1m2")
            r2 = await client.get("/api/matches/2026miket_f1m1")

    assert r1.status_code == 200
    assert r2.status_code == 200
