from unittest.mock import AsyncMock, patch

import pytest

from app.services.alliance_sim import (
    EPA_WEIGHT,
    EPA_WEIGHT_NO_SCOUT,
    PROJECTED_WEIGHT,
    PROJECTED_WEIGHT_NO_SCOUT,
    SCOUTED_WEIGHT,
    TBA_WEIGHT,
    TBA_WEIGHT_NO_SCOUT,
    AllianceSlot,
    TeamRankingEntry,
    _min_max_normalize,
    _simulate_final_standings,
    compute_rankings,
    generate_auto_pick,
)
from app.schemas.statbotics import (
    StatboticsEPA,
    StatboticsMatch,
    StatboticsMatchAlliance,
    StatboticsMatchAlliances,
    StatboticsMatchPrediction,
    StatboticsQualRecord,
    StatboticsRecord,
    StatboticsTeamEvent,
)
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
        projected_final_rps=0.0,
        projected_rank=0,
    )


def _rankings(n: int) -> list[TeamRankingEntry]:
    # Descending composite score, matching compute_rankings' sort order.
    return [_entry(1000 + i, float(n - i)) for i in range(n)]


# --- generate_auto_pick -------------------------------------------------


def test_snake_draft_standard_8_alliances():
    rankings = _rankings(24)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    assert len(alliances) == 8
    # Captains are not pre-locked to the top 8: each captain is the highest
    # remaining team when its slot comes up, i.e. every other team once
    # round-1 picks are interleaved in (1000, 1002, 1004, ...).
    captains = [a.captain for a in alliances]
    assert captains == [1000 + 2 * i for i in range(8)]

    # Round 1: each captain immediately takes the next highest remaining team.
    round1_picks = [a.picks[0] for a in alliances]
    assert round1_picks == [1001 + 2 * i for i in range(8)]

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

    # Each alliance consumes a captain + a round-1 pick from the same pool of
    # 5, so only 3 alliances form (2 full, 1 captain-only) before teams run out.
    assert len(alliances) == 3
    assert [a.captain for a in alliances] == [1000, 1002, 1004]
    assert alliances[0].picks == [1001]
    assert alliances[1].picks == [1003]
    assert alliances[2].picks == []


def test_snake_draft_odd_team_count_runs_out_of_picks():
    rankings = _rankings(8)
    alliances = generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)

    # 8 teams supply 4 captain+pick pairs; no teams remain for the other 4
    # captain slots or for round 2.
    assert len(alliances) == 4
    assert [a.captain for a in alliances] == [1000, 1002, 1004, 1006]
    assert all(a.picks == [1000 + 2 * i + 1] for i, a in enumerate(alliances))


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
    captains = [a.captain for a in alliances]
    assert captains == [1000 + 2 * i for i in range(8)]
    round1_picks = [a.picks[0] for a in alliances]
    assert round1_picks == [1001 + 2 * i for i in range(8)]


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
    ) as mock_scouted, patch(
        "app.services.alliance_sim.statbotics.get_matches", new_callable=AsyncMock
    ) as mock_matches:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {}
        mock_matches.return_value = []  # no matches -> all teams' projected RPs equal (0) -> normalize to 1.0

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
            + PROJECTED_WEIGHT_NO_SCOUT * 1.0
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
    ) as mock_scouted, patch(
        "app.services.alliance_sim.statbotics.get_matches", new_callable=AsyncMock
    ) as mock_matches:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {1: 0.8}  # only team 1 has scouted data
        mock_matches.return_value = []

        rankings = await compute_rankings("2026midtr")

    by_team = {r.team_number: r for r in rankings}
    assert by_team[1].scouted_avg_points == 0.8
    assert by_team[2].scouted_avg_points is None

    # team 1: full EPA/scouted/TBA/projected blend
    expected_team1 = EPA_WEIGHT * 0.0 + SCOUTED_WEIGHT * 0.8 + TBA_WEIGHT * 0.5 + PROJECTED_WEIGHT * 1.0
    assert by_team[1].composite_score == expected_team1

    # team 2: redistributed (no scouted data)
    expected_team2 = (
        EPA_WEIGHT_NO_SCOUT * 1.0 + TBA_WEIGHT_NO_SCOUT * 0.5 + PROJECTED_WEIGHT_NO_SCOUT * 1.0
    )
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
    ) as mock_scouted, patch(
        "app.services.alliance_sim.statbotics.get_matches", new_callable=AsyncMock
    ) as mock_matches:
        mock_statbotics.return_value = team_events
        mock_tba.return_value = tba_rankings
        mock_scouted.return_value = {}
        mock_matches.return_value = []

        rankings = await compute_rankings("2026midtr")

    scores = [r.composite_score for r in rankings]
    assert scores == sorted(scores, reverse=True)
    assert rankings[0].team_number == 2


# --- _simulate_final_standings ---------------------------------------------


def _match(
    key: str,
    elim: bool,
    red_teams: list[int],
    blue_teams: list[int],
    red_win_prob: float,
    played: bool,
    energized_rp: tuple[float, float] = (0.0, 0.0),
    supercharged_rp: tuple[float, float] = (0.0, 0.0),
    traversal_rp: tuple[float, float] = (0.0, 0.0),
) -> StatboticsMatch:
    return StatboticsMatch(
        key=key,
        elim=elim,
        alliances=StatboticsMatchAlliances(
            red=StatboticsMatchAlliance(team_keys=red_teams),
            blue=StatboticsMatchAlliance(team_keys=blue_teams),
        ),
        pred=StatboticsMatchPrediction(
            red_win_prob=red_win_prob,
            red_energized_rp=energized_rp[0],
            blue_energized_rp=energized_rp[1],
            red_supercharged_rp=supercharged_rp[0],
            blue_supercharged_rp=supercharged_rp[1],
            red_traversal_rp=traversal_rp[0],
            blue_traversal_rp=traversal_rp[1],
        ),
        result={"winner": "red"} if played else None,
    )


def test_simulate_final_standings_no_remaining_matches_is_deterministic():
    # Nothing left to simulate -> mean RPs equal current RPs exactly, no
    # randomness involved regardless of trial count.
    matches = [
        _match("qm1", elim=False, red_teams=[1], blue_teams=[2], red_win_prob=0.5, played=True),
        _match("sf1m1", elim=True, red_teams=[1], blue_teams=[2], red_win_prob=0.9, played=False),
    ]
    current_rps = {1: 10.0, 2: 6.0, 3: 6.0}

    mean_rps, modal_rank = _simulate_final_standings(matches, current_rps, trials=50)

    assert mean_rps == current_rps
    assert modal_rank[1] == 1
    # 2 and 3 are tied on current_rps; Python's stable sort breaks the tie by
    # insertion order every trial (no randomness fires with zero remaining
    # matches), so this is deterministic, not just "either is fine".
    assert modal_rank[2] == 2
    assert modal_rank[3] == 3


def test_simulate_final_standings_lopsided_match_converges_to_expected_winner():
    # Team 1 is overwhelmingly favored in its one remaining match -- across
    # 1000 trials it should win the vast majority of the time and its mean
    # projected RP should sit close to the analytically expected value.
    matches = [
        _match(
            "qm1", elim=False, red_teams=[1], blue_teams=[2], red_win_prob=0.98, played=False,
            energized_rp=(0.9, 0.1),
        ),
    ]
    current_rps = {1: 0.0, 2: 0.0}

    mean_rps, modal_rank = _simulate_final_standings(matches, current_rps, trials=1000)

    assert modal_rank[1] == 1  # team 1 should almost always finish ahead
    assert modal_rank[2] == 2

    expected_team1 = 2 * 0.98 + 0.9
    expected_team2 = 2 * 0.02 + 0.1
    assert mean_rps[1] == pytest.approx(expected_team1, abs=0.3)
    assert mean_rps[2] == pytest.approx(expected_team2, abs=0.3)


def test_simulate_final_standings_ignores_played_and_elim_matches():
    matches = [
        # Already-played qual match: must NOT contribute (result already reflected in current_rps).
        _match("qm1", elim=False, red_teams=[1], blue_teams=[3], red_win_prob=0.5, played=True),
        # Unplayed elim match: must NOT contribute (elim matches don't affect qual rank).
        _match("sf1m1", elim=True, red_teams=[1], blue_teams=[2], red_win_prob=0.9, played=False),
    ]
    current_rps = {1: 10.0, 2: 10.0, 3: 10.0}

    mean_rps, _ = _simulate_final_standings(matches, current_rps, trials=50)

    assert mean_rps == current_rps  # no unplayed qual matches -> nothing to add


def test_simulate_final_standings_ignores_teams_not_in_current_rps():
    matches = [_match("qm1", elim=False, red_teams=[999], blue_teams=[2], red_win_prob=0.5, played=False)]
    mean_rps, modal_rank = _simulate_final_standings(matches, {2: 5.0}, trials=20)

    assert 999 not in mean_rps
    assert 999 not in modal_rank
    assert mean_rps[2] >= 5.0  # team 2 can only gain RP from its one remaining match
