import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.statbotics import get_event_epa_stats, get_team_events, _CACHE
from app.schemas.statbotics import StatboticsEvent, StatboticsTeamEvent

MOCK_TEAM_EVENT = {
    "team": 1197,
    "year": 2026,
    "event": "2026midtr",
    "epa": {"total_points": 42.1, "unitless": 1594.0, "norm": 1567.0},
    "record": {
        "qual": {
            "wins": 5,
            "losses": 7,
            "ties": 0,
            "count": 12,
            "winrate": 0.4167,
            "rank": 27,
            "num_teams": 40,
        }
    },
}

MOCK_EVENT = {
    "key": "2026midtr",
    "epa": {"max": 103.06, "top_8": 32.09, "top_24": 13.11, "mean": 20.99, "sd": 18.02},
    "num_teams": 40,
}


@pytest.fixture(autouse=True)
def clear_statbotics_cache():
    _CACHE.clear()
    yield
    _CACHE.clear()


async def test_get_team_events_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_TEAM_EVENT]

    with patch("app.services.statbotics.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        team_events = await get_team_events("2026midtr")

    assert len(team_events) == 1
    assert isinstance(team_events[0], StatboticsTeamEvent)
    assert team_events[0].team == 1197
    assert team_events[0].epa.total_points == 42.1
    assert team_events[0].record.qual.rank == 27


async def test_get_team_events_uses_cache():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_TEAM_EVENT]

    with patch("app.services.statbotics.httpx.AsyncClient") as mock_client:
        get_mock = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.get = get_mock

        await get_team_events("2026midtr")
        await get_team_events("2026midtr")

    assert get_mock.call_count == 1


async def test_get_event_epa_stats_returns_stats():
    mock_response = MagicMock()
    mock_response.json.return_value = MOCK_EVENT

    with patch("app.services.statbotics.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        event = await get_event_epa_stats("2026midtr")

    assert isinstance(event, StatboticsEvent)
    assert event.epa.mean == 20.99
    assert event.num_teams == 40
