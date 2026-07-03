import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.tba import (
    get_events_by_year,
    get_event,
    get_event_rankings,
    get_team_matches_at_event,
    _CACHE,
)
from app.schemas.tba import TBAEvent, TBAMatch, TBARanking

MOCK_EVENT = {
    "key": "2025miket",
    "name": "FIM District Kettering University Event #1",
    "year": 2025,
    "start_date": "2025-03-05",
    "end_date": "2025-03-08",
    "city": "Flint",
    "state_prov": "Michigan",
    "country": "USA",
    "event_type": 1,
}


@pytest.fixture(autouse=True)
def clear_tba_cache():
    _CACHE.clear()
    yield
    _CACHE.clear()


async def test_get_events_by_year_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_EVENT]

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        events = await get_events_by_year(2025)

    assert len(events) == 1
    assert isinstance(events[0], TBAEvent)
    assert events[0].key == "2025miket"
    assert events[0].year == 2025


async def test_get_events_by_year_uses_cache():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_EVENT]

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        get_mock = AsyncMock(return_value=mock_response)
        mock_client.return_value.__aenter__.return_value.get = get_mock

        await get_events_by_year(2025)
        await get_events_by_year(2025)

    assert get_mock.call_count == 1


async def test_get_event_returns_single_event():
    mock_response = MagicMock()
    mock_response.json.return_value = MOCK_EVENT

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        event = await get_event("2025miket")

    assert isinstance(event, TBAEvent)
    assert event.key == "2025miket"


MOCK_RANKINGS_RESPONSE = {
    "rankings": [
        {
            "rank": 1,
            "team_key": "frc254",
            "record": {"wins": 10, "losses": 2, "ties": 0},
            "matches_played": 12,
            "dq": 0,
        }
    ],
    "sort_order_info": [{"name": "Ranking Score", "precision": 2}],
}


async def test_get_event_rankings_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = MOCK_RANKINGS_RESPONSE

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        rankings = await get_event_rankings("2025miket")

    assert len(rankings) == 1
    assert isinstance(rankings[0], TBARanking)
    assert rankings[0].team_number == 254
    assert rankings[0].win_rate == 10 / 12


async def test_get_event_rankings_empty():
    mock_response = MagicMock()
    mock_response.json.return_value = {"rankings": [], "sort_order_info": []}

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        rankings = await get_event_rankings("2025miket")

    assert rankings == []


MOCK_MATCH = {
    "key": "2026casd_qm5",
    "event_key": "2026casd",
    "comp_level": "qm",
    "match_number": 5,
    "set_number": 1,
    "winning_alliance": None,
    "actual_time": None,
    "videos": [],
    "alliances": {
        "red": {"team_keys": ["frc1197", "frc330", "frc118"]},
        "blue": {"team_keys": ["frc254", "frc971", "frc2056"]},
    },
}


async def test_get_team_matches_at_event_returns_list():
    mock_response = MagicMock()
    mock_response.json.return_value = [MOCK_MATCH]

    with patch("app.services.tba.httpx.AsyncClient") as mock_client:
        mock_client.return_value.__aenter__.return_value.get = AsyncMock(
            return_value=mock_response
        )
        matches = await get_team_matches_at_event("frc1197", "2026casd")

    assert len(matches) == 1
    assert isinstance(matches[0], TBAMatch)
    assert matches[0].key == "2026casd_qm5"
    assert matches[0].team_numbers == [118, 254, 330, 971, 1197, 2056]


def test_tba_event_location_property():
    event = TBAEvent(**MOCK_EVENT)
    assert event.location == "Flint, Michigan, USA"


def test_tba_event_location_partial():
    partial = {**MOCK_EVENT, "city": None, "state_prov": None}
    event = TBAEvent(**partial)
    assert event.location == "USA"
