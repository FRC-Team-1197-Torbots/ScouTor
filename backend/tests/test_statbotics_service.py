import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.statbotics import get_event_epa_stats, get_matches, get_team_events, _CACHE
from app.schemas.statbotics import StatboticsEvent, StatboticsMatch, StatboticsTeamEvent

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


MOCK_MATCH = {
    "key": "2026midtr_qm1",
    "elim": False,
    "alliances": {
        "red": {"team_keys": [254, 971, 1197]},
        "blue": {"team_keys": [118, 33, 2056]},
    },
    "pred": {
        "red_win_prob": 0.6234,
        "red_energized_rp": 0.4,
        "blue_energized_rp": 0.3,
        "red_supercharged_rp": 0.1,
        "blue_supercharged_rp": 0.05,
        "red_traversal_rp": 0.02,
        "blue_traversal_rp": 0.01,
    },
    "result": None,
}


async def test_get_matches_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_MATCH]

    with patch("app.services.statbotics.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        matches = await get_matches("2026midtr")

    assert len(matches) == 1
    assert isinstance(matches[0], StatboticsMatch)
    assert matches[0].elim is False
    assert matches[0].alliances.red.team_keys == [254, 971, 1197]
    assert matches[0].pred.red_win_prob == 0.6234
    assert matches[0].result is None


async def test_get_matches_uses_cache():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_MATCH]

    with patch("app.services.statbotics.httpx.AsyncClient") as mock_client:
        get_mock = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.get = get_mock

        await get_matches("2026midtr")
        await get_matches("2026midtr")

    assert get_mock.call_count == 1
