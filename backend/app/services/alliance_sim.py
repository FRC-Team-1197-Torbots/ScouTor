from dataclasses import dataclass
from app.services import statbotics, tba

EPA_WEIGHT = 0.60
SCOUTED_WEIGHT = 0.25
TBA_WEIGHT = 0.15

# Redistribution when a team has no locally scouted data yet.
EPA_WEIGHT_NO_SCOUT = 0.80
TBA_WEIGHT_NO_SCOUT = 0.20


@dataclass
class TeamRankingEntry:
    team_number: int
    composite_score: float
    epa_total_points: float
    epa_normalized: float  # 0-1 min-max normalized within this event's field
    scouted_avg_points: float | None
    tba_qual_rank: int | None
    tba_win_rate: float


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


async def compute_rankings(event_key: str) -> list[TeamRankingEntry]:
    team_events = await statbotics.get_team_events(event_key)
    rankings = await tba.get_event_rankings(event_key)
    scouted_avgs = await get_scouted_averages(event_key)

    tba_by_team = {r.team_number: r for r in rankings}

    epa_by_team = {te.team: te.epa.total_points for te in team_events}
    epa_normalized = _min_max_normalize(epa_by_team)

    entries: list[TeamRankingEntry] = []
    for te in team_events:
        team_number = te.team
        epa_norm = epa_normalized.get(team_number, 0.0)
        tba_ranking = tba_by_team.get(team_number)
        tba_win_rate = tba_ranking.win_rate if tba_ranking else 0.0
        tba_qual_rank = tba_ranking.rank if tba_ranking else None
        scouted_avg = scouted_avgs.get(team_number)

        if scouted_avg is not None:
            composite = (
                EPA_WEIGHT * epa_norm
                + SCOUTED_WEIGHT * scouted_avg
                + TBA_WEIGHT * tba_win_rate
            )
        else:
            composite = EPA_WEIGHT_NO_SCOUT * epa_norm + TBA_WEIGHT_NO_SCOUT * tba_win_rate

        entries.append(
            TeamRankingEntry(
                team_number=team_number,
                composite_score=composite,
                epa_total_points=te.epa.total_points,
                epa_normalized=epa_norm,
                scouted_avg_points=scouted_avg,
                tba_qual_rank=tba_qual_rank,
                tba_win_rate=tba_win_rate,
            )
        )

    return sorted(entries, key=lambda e: e.composite_score, reverse=True)


def generate_auto_pick(
    rankings: list[TeamRankingEntry],
    num_alliances: int = 8,
    picks_per_alliance: int = 2,
) -> list[AllianceSlot]:
    """Simple greedy snake draft, no decline modeling.

    Captains are the top `num_alliances` teams by composite score, seeded 1..N
    in rank order. Round 1 picks in seed order 1->N; round 2 (and any further
    round) reverses to N->1, alternating — standard FRC snake order. Each pick
    takes the highest remaining composite-ranked team not already a captain or
    already picked.
    """
    if num_alliances <= 0 or picks_per_alliance <= 0:
        return []

    num_alliances = min(num_alliances, len(rankings))
    if num_alliances == 0:
        return []

    slots = [
        AllianceSlot(seed=i + 1, captain=rankings[i].team_number, picks=[])
        for i in range(num_alliances)
    ]

    drafted = {slot.captain for slot in slots}
    remaining = [e for e in rankings if e.team_number not in drafted]

    for round_index in range(picks_per_alliance):
        order = slots if round_index % 2 == 0 else list(reversed(slots))
        for slot in order:
            if not remaining:
                break
            pick = remaining.pop(0)
            slot.picks.append(pick.team_number)
            drafted.add(pick.team_number)

    return slots
