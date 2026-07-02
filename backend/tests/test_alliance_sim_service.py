from unittest.mock import AsyncMock, patch

from app.services.alliance_sim import (
    EPA_WEIGHT_NO_SCOUT,
    TBA_WEIGHT_NO_SCOUT,
    AllianceSlot,
    TeamRankingEntry,
    _min_max_normalize,
    compute_rankings,
    generate_auto_pick,
)
from app.schemas.statbotics import StatboticsEPA, StatboticsQualRecord, StatboticsRecord, StatboticsTeamEvent
from app.schemas.tba import TBARanking, TBARankingRecord


def _entry(team_number: int, composite_score: float) -> TeamRankingEntry:
    return TeamRankingEntry(
        team_number=team_number,
        composite_score=composite_score,
        epa_total_points=composite_score,
        epa_normalized=composite_score,
        scouted_avg_points=None,
        tba_qual_rank=None,
        tba_win_rate=0.5,
    )


def _rankings(n: int) -> list[TeamRankingEntry]:
    # Descending composite score, matching compute_rankings' sort order.
    return [_entry(1000 + i, float(n - i)) for i in range(n)]


# --- generate_auto_pick -------------------------------------------------


def test_snake_draft_standard_8_alliances():
    rankings = _rankings(24)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    assert len(alliances) == 8
    captains = [a.captain for a in alliances]
    assert captains == [1000 + i for i in range(8)]  # top 8, in rank order = seed order

    # Round 1: seed order 1->8 picks the next 8 highest remaining (1008..1015)
    round1_picks = [a.picks[0] for a in alliances]
    assert round1_picks == [1000 + i for i in range(8, 16)]

    # Round 2: reversed seed order 8->1 picks the next 8 highest remaining (1016..1023)
    round2_picks_in_seed_order = [a.picks[1] for a in alliances]
    # alliances[7] (seed 8) picks first in round 2, so it gets 1016; alliances[0] (seed 1) picks last, gets 1023
    expected_round2 = list(range(1016, 1024))
    assert sorted(round2_picks_in_seed_order) == expected_round2
    assert alliances[7].picks[1] == 1016
    assert alliances[0].picks[1] == 1023

    all_teams = captains + [p for a in alliances for p in a.picks]
    assert len(all_teams) == len(set(all_teams))  # no duplicates
    assert set(captains).isdisjoint({p for a in alliances for p in a.picks})


def test_snake_draft_fewer_teams_than_alliance_slots():
    rankings = _rankings(5)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    assert len(alliances) == 5
    assert all(a.picks == [] for a in alliances)


def test_snake_draft_odd_team_count_runs_out_of_picks():
    rankings = _rankings(8)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    assert len(alliances) == 8
    assert all(a.picks == [] for a in alliances)


def test_snake_draft_partial_final_round():
    rankings = _rankings(18)  # 8 captains + 10 remaining, not enough for a full 2nd round
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    total_picks = sum(len(a.picks) for a in alliances)
    assert total_picks == 10
    # Round 1 (seed order 1->8) gets fully filled, round 2 only reaches 2 alliances (seed 8, seed 7)
    assert all(len(a.picks) >= 1 for a in alliances)
    assert sum(1 for a in alliances if len(a.picks) == 2) == 2


def test_snake_draft_zero_alliances_returns_empty():
    rankings = _rankings(10)
    assert generate_auto_pick(rankings, num_alliances=0) == []
    assert generate_auto_pick(rankings, picks_per_alliance=0) == []


def test_snake_draft_single_pick_per_alliance():
    rankings = _rankings(16)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=1)

    assert all(len(a.picks) == 1 for a in alliances)
    round1_picks = [a.picks[0] for a in alliances]
    assert round1_picks == [1000 + i for i in range(8, 16)]


# --- _min_max_normalize ---------------------------------------------------


def test_min_max_normalize_helper():
    assert _min_max_normalize({1: 10.0, 2: 20.0, 3: 30.0}) == {1: 0.0, 2: 0.5, 3: 1.0}
    assert _min_max_normalize({1: 5.0, 2: 5.0}) == {1: 1.0, 2: 1.0}
    assert _min_max_normalize({1: 5.0}) == {1: 1.0}
    assert _min_max_normalize({}) == {}


# --- compute_rankings -------------------------------------------------


def _statbotics_team_event(team: int, total_points: float) -> StatboticsTeamEvent:
    return StatboticsTeamEvent(
        team=team,
        year=2026,
        event="2026midtr",
        epa=StatboticsEPA(total_points=total_points),
        record=StatboticsRecord(
            qual=StatboticsQualRecord(wins=5, losses=5, ties=0, count=10, winrate=0.5, rank=1, num_teams=10)
        ),
    )


def _tba_ranking(team_number: int, wins: int, losses: int) -> TBARanking:
    return TBARanking(
        rank=1,
        team_key=f"frc{team_number}",
        record=TBARankingRecord(wins=wins, losses=losses, ties=0),
        matches_played=wins + losses,
    )


async def test_compute_rankings_no_scouted_data_uses_redistributed_weights():
    team_events = [
        _statbotics_team_event(1, 10.0),
        _statbotics_team_event(2, 20.0),
        _statbotics_team_event(3, 30.0),
    ]
    tba_rankings = [
        _tba_ranking(1, wins=2, losses=8),
        _tba_ranking(2, wins=5, losses=5),
        _tba_ranking(3, wins=9, losses=1),
    ]

    with patch(
        "app.services.alliance_sim.statbotics.get_team_events", new_callable=AsyncMock
    ) as mock_statbotics, patch(
        "app.services.alliance_sim.tba.get_event_rankings", new_callable=AsyncMock
    ) as mock_tba, patch(
        "app.services.alliance_sim.get_scouted_averages", new_callable=AsyncMock
    ) as mock_scouted:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {}

        rankings = await compute_rankings("2026midtr")

    assert len(rankings) == 3
    assert all(r.scouted_avg_points is None for r in rankings)

    by_team = {r.team_number: r for r in rankings}
    expected_epa_norm = {1: 0.0, 2: 0.5, 3: 1.0}
    expected_win_rate = {1: 0.2, 2: 0.5, 3: 0.9}

    for team, r in by_team.items():
        expected = (
            EPA_WEIGHT_NO_SCOUT * expected_epa_norm[team]
            + TBA_WEIGHT_NO_SCOUT * expected_win_rate[team]
        )
        assert r.composite_score == expected


async def test_compute_rankings_blends_epa_scout_tba():
    team_events = [_statbotics_team_event(1, 10.0), _statbotics_team_event(2, 20.0)]
    tba_rankings = [_tba_ranking(1, wins=5, losses=5), _tba_ranking(2, wins=5, losses=5)]

    with patch(
        "app.services.alliance_sim.statbotics.get_team_events", new_callable=AsyncMock
    ) as mock_statbotics, patch(
        "app.services.alliance_sim.tba.get_event_rankings", new_callable=AsyncMock
    ) as mock_tba, patch(
        "app.services.alliance_sim.get_scouted_averages", new_callable=AsyncMock
    ) as mock_scouted:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {1: 0.8}  # only team 1 has scouted data

        rankings = await compute_rankings("2026midtr")

    by_team = {r.team_number: r for r in rankings}
    assert by_team[1].scouted_avg_points == 0.8
    assert by_team[2].scouted_avg_points is None

    # team 1: full 60/25/15 blend
    expected_team1 = 0.60 * 0.0 + 0.25 * 0.8 + 0.15 * 0.5
    assert by_team[1].composite_score == expected_team1

    # team 2: redistributed 80/20
    expected_team2 = EPA_WEIGHT_NO_SCOUT * 1.0 + TBA_WEIGHT_NO_SCOUT * 0.5
    assert by_team[2].composite_score == expected_team2


async def test_compute_rankings_sorted_descending():
    team_events = [
        _statbotics_team_event(1, 5.0),
        _statbotics_team_event(2, 50.0),
        _statbotics_team_event(3, 25.0),
    ]
    tba_rankings = [
        _tba_ranking(1, wins=1, losses=9),
        _tba_ranking(2, wins=9, losses=1),
        _tba_ranking(3, wins=5, losses=5),
    ]

    with patch(
        "app.services.alliance_sim.statbotics.get_team_events", new_callable=AsyncMock
    ) as mock_statbotics, patch(
        "app.services.alliance_sim.tba.get_event_rankings", new_callable=AsyncMock
    ) as mock_tba, patch(
        "app.services.alliance_sim.get_scouted_averages", new_callable=AsyncMock
    ) as mock_scouted:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {}

        rankings = await compute_rankings("2026midtr")

    scores = [r.composite_score for r in rankings]
    assert scores == sorted(scores, reverse=True)
    assert rankings[0].team_number == 2
