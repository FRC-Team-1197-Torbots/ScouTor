import random
from dataclasses import dataclass
from app.schemas.statbotics import StatboticsMatch
from app.services import statbotics, tba

EPA_WEIGHT = 0.50
SCOUTED_WEIGHT = 0.20
TBA_WEIGHT = 0.15
PROJECTED_WEIGHT = 0.15

# Redistribution when a team has no locally scouted data yet.
EPA_WEIGHT_NO_SCOUT = 0.60
TBA_WEIGHT_NO_SCOUT = 0.20
PROJECTED_WEIGHT_NO_SCOUT = 0.20

# Statbotics' own event-page simulation (client-side only — verified there is
# no server-side "simulated ranking" field in their public API) runs 1000
# trials; matched here for the same reason: a single 1000-trial run is cheap
# and gives smooth-enough rank-mode estimates.
DEFAULT_TRIALS = 1000


@dataclass
class TeamRankingEntry:
    team_number: int
    composite_score: float
    epa_total_points: float
    epa_normalized: float  # 0-1 min-max normalized within this event's field
    scouted_avg_points: float | None
    tba_qual_rank: int | None
    tba_win_rate: float
    projected_final_rps: float  # mean final RPs across all Monte Carlo trials
    projected_rank: int  # most frequent (modal) final rank across all trials


@dataclass
class AllianceSlot:
    seed: int
    captain: int
    picks: list[int]


async def get_scouted_averages(event_key: str) -> dict[int, float]:
    """Seam for our own scouted per-match average points, keyed by team_number.

    Returns {} today — scouting records aren't persisted yet (separate TODO,
    tracked in app/routers/scouting.py). compute_rankings always calls this
    and branches on whether a team is present, so the "no scouted data" path
    is real, exercised code rather than a stub.
    """
    return {}


def _min_max_normalize(values: dict[int, float]) -> dict[int, float]:
    if not values:
        return {}
    lo = min(values.values())
    hi = max(values.values())
    if hi == lo:
        return {k: 1.0 for k in values}
    return {k: (v - lo) / (hi - lo) for k, v in values.items()}


def _simulate_final_standings(
    matches: list[StatboticsMatch],
    current_rps: dict[int, float],
    trials: int = DEFAULT_TRIALS,
) -> tuple[dict[int, float], dict[int, int]]:
    """Monte Carlo projection of final qual standings.

    Each trial simulates every remaining (unplayed) qual match by
    independently coin-flipping its win/loss and each of the three bonus RPs,
    using Statbotics' own published per-match predicted probabilities as the
    odds (the same structural approach as Statbotics' own event-page
    simulation — win/RP outcomes as independent Bernoulli draws per match —
    except we source the per-match probabilities from their real API instead
    of re-deriving them from a raw EPA-difference formula ourselves, since
    Statbotics doesn't expose a precomputed "simulated ranking" endpoint to
    pull from at all — verified against their public API and their own
    open-source frontend, where this simulation is client-side JS, not a
    server-side field).

    Returns (mean final RPs per team across all trials, modal/most-frequent
    final rank per team across all trials) — the mean feeds the composite
    score as before, the mode is the literal "most probable final rank."
    """
    remaining = [m for m in matches if not m.elim and m.result is None]
    teams = list(current_rps.keys())

    rp_totals = {t: 0.0 for t in teams}
    rank_counts: dict[int, dict[int, int]] = {t: {} for t in teams}

    for _ in range(trials):
        trial_rps = dict(current_rps)
        for m in remaining:
            red_win = random.random() < m.pred.red_win_prob
            red_rp = (2 if red_win else 0) + sum(
                1
                for p in (m.pred.red_energized_rp, m.pred.red_supercharged_rp, m.pred.red_traversal_rp)
                if random.random() < p
            )
            blue_rp = (2 if not red_win else 0) + sum(
                1
                for p in (m.pred.blue_energized_rp, m.pred.blue_supercharged_rp, m.pred.blue_traversal_rp)
                if random.random() < p
            )
            for team in m.alliances.red.team_keys:
                if team in trial_rps:
                    trial_rps[team] += red_rp
            for team in m.alliances.blue.team_keys:
                if team in trial_rps:
                    trial_rps[team] += blue_rp

        ranked = sorted(teams, key=lambda t: trial_rps[t], reverse=True)
        for rank, team in enumerate(ranked, start=1):
            rp_totals[team] += trial_rps[team]
            rank_counts[team][rank] = rank_counts[team].get(rank, 0) + 1

    mean_rps = {t: rp_totals[t] / trials for t in teams} if trials else dict(current_rps)
    modal_rank = {t: max(rank_counts[t].items(), key=lambda kv: kv[1])[0] for t in teams}
    return mean_rps, modal_rank


async def compute_rankings(event_key: str) -> list[TeamRankingEntry]:
    team_events = await statbotics.get_team_events(event_key)
    rankings = await tba.get_event_rankings(event_key)
    scouted_avgs = await get_scouted_averages(event_key)
    matches = await statbotics.get_matches(event_key)

    tba_by_team = {r.team_number: r for r in rankings}

    epa_by_team = {te.team: te.epa.total_points for te in team_events}
    epa_normalized = _min_max_normalize(epa_by_team)

    current_rps = {te.team: te.record.qual.rps for te in team_events}
    projected_rps, projected_ranks = _simulate_final_standings(matches, current_rps)
    projected_normalized = _min_max_normalize(projected_rps)

    entries: list[TeamRankingEntry] = []
    for te in team_events:
        team_number = te.team
        epa_norm = epa_normalized.get(team_number, 0.0)
        tba_ranking = tba_by_team.get(team_number)
        tba_win_rate = tba_ranking.win_rate if tba_ranking else 0.0
        tba_qual_rank = tba_ranking.rank if tba_ranking else None
        scouted_avg = scouted_avgs.get(team_number)
        projected_norm = projected_normalized.get(team_number, 0.0)

        if scouted_avg is not None:
            composite = (
                EPA_WEIGHT * epa_norm
                + SCOUTED_WEIGHT * scouted_avg
                + TBA_WEIGHT * tba_win_rate
                + PROJECTED_WEIGHT * projected_norm
            )
        else:
            composite = (
                EPA_WEIGHT_NO_SCOUT * epa_norm
                + TBA_WEIGHT_NO_SCOUT * tba_win_rate
                + PROJECTED_WEIGHT_NO_SCOUT * projected_norm
            )

        entries.append(
            TeamRankingEntry(
                team_number=team_number,
                composite_score=composite,
                epa_total_points=te.epa.total_points,
                epa_normalized=epa_norm,
                scouted_avg_points=scouted_avg,
                tba_qual_rank=tba_qual_rank,
                tba_win_rate=tba_win_rate,
                projected_final_rps=projected_rps.get(team_number, 0.0),
                projected_rank=projected_ranks.get(team_number, tba_qual_rank or 0),
            )
        )

    return sorted(entries, key=lambda e: e.composite_score, reverse=True)


def generate_auto_pick(
    rankings: list[TeamRankingEntry],
    num_alliances: int = 8,
    picks_per_alliance: int = 2,
) -> list[AllianceSlot]:
    """Simple greedy snake draft, no decline modeling.

    Captains are not pre-locked to the top `num_alliances` teams. Matching
    real FRC alliance selection, captain slots fill one at a time: the
    highest remaining composite-ranked team becomes the next captain, that
    captain immediately takes its first pick (the next highest remaining
    team), then the highest remaining team becomes the following captain, and
    so on — so a captain's first pick is drawn from the pool, not
    pre-assigned. Once all `num_alliances` captains and their first picks are
    set, any further rounds are a standard snake draft across the now-fixed
    alliances: round 2 picks in reverse seed order N->1, round 3 forward
    again, etc.
    """
    if num_alliances <= 0 or picks_per_alliance <= 0:
        return []

    num_alliances = min(num_alliances, len(rankings))
    if num_alliances == 0:
        return []

    remaining = list(rankings)
    slots: list[AllianceSlot] = []

    for seed in range(1, num_alliances + 1):
        if not remaining:
            break
        captain = remaining.pop(0)
        slot = AllianceSlot(seed=seed, captain=captain.team_number, picks=[])
        if remaining:
            slot.picks.append(remaining.pop(0).team_number)
        slots.append(slot)

    for round_index in range(1, picks_per_alliance):
        order = slots if round_index % 2 == 0 else list(reversed(slots))
        for slot in order:
            if not remaining:
                break
            slot.picks.append(remaining.pop(0).team_number)

    return slots
