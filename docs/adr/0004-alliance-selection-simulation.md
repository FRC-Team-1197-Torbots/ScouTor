# ADR-0004: Alliance Selection Simulation

**Date:** 2026-07-02
**Status:** Accepted

## Problem

The strategist needs a tool that ranks the likely top 8 seeds at an event, simulates their picks, and lets the ranking be "statistically informed" by pulling both TBA and Statbotics rather than relying on TBA qual rank alone. The simplest pick strategy — each captain auto-picks the next best remaining ranked team — must be available as a baseline, but the strategist must also be able to override picks by hand and save that scenario to compare against the auto-generated one (and against other saved scenarios) later.

Two gaps block this:

1. **No persistence layer exists at all.** There is no `database.py`, no `models/` directory, no SQLAlchemy engine. `routers/scouting.py` has a standing `# TODO: persist to database once SQLAlchemy models are added` — match scouting submissions aren't even saved today. "Save a scenario and compare it later" is impossible without durable storage.
2. **No Statbotics integration exists.** Only `app/services/tba.py` exists (per ADR-0001). Statbotics EPA is not pulled anywhere in the codebase.

## Options Considered

### Persistence layer

**A — In-memory only**, mirroring the TBA cache pattern. Rejected: state is wiped on server restart, which directly violates "saved off and compared to later" and the Data Integrity Over Convenience principle.

**B — Stand up SQLAlchemy + SQLite now**, scoped to what this feature needs (engine, `Base`, session dependency, one new table for saved simulation scenarios). The existing scouting-persistence TODO is left as-is — it can adopt the same engine in a later, separate change. Chosen: it's the minimum viable foundation, doesn't silently fix an unrelated TODO, and follows the SQLite-for-event-local-deployments guardrall already in CLAUDE.md.

**C — Also wire scouting-record persistence into this same change.** Rejected as scope creep — a real gap, but a separate concern from alliance simulation, and doubles the size/risk of this change. Flagged as a follow-up, not folded in.

### Ranking / statistical model

Verified live against the real APIs before choosing (`api.statbotics.io/v3/team_events`, `.../v3/event/{key}`): Statbotics exposes `epa.total_points` (points this team is predicted to contribute), `epa.norm`/`epa.unitless` (normalized/percentile forms), and `record.qual.rank` (their own computed rank) per team-event. TBA exposes official qual rank/win-loss via `/event/{key}/rankings` (not yet wired into `tba.py`).

**A — TBA qual rank only.** Simplest, always available. Rejected as the sole signal: it's pure win/loss, ignores scoring potential, and ignores anything we've observed locally. This is "the easiest strategy" the user already named for the *pick* algorithm, not the ranking itself — using it alone for ranking undersells the ask for something "more statistically informed."

**B — Statbotics EPA only.** Better predictive signal than raw rank, always available same-day. Rejected as the sole signal: ignores our own scouted observations entirely, contradicting the CLAUDE.md Statbotics principle: *"our scouted data should correlate with it for well-scouted teams, and diverge meaningfully only when we have observed something Statbotics can't see."*

**C — Weighted composite of Statbotics EPA + our scouted per-match average + TBA qual record**, computed per team at the event, with each contributing number shown (not a black box) so divergence is visible instead of buried. When a team has no locally scouted matches yet at that event — true for every team until the scouting-persistence TODO ships — its score is EPA+TBA only, weight redistributed; the tool works day one without depending on that other gap closing first. Chosen.

Default blend (documented constant, not magic — tunable later, not exposed as a user-facing setting in v1): 60% Statbotics EPA (`epa.total_points`, min-max normalized within the event), 25% our scouted avg points/match (when we have ≥1 scouted match for that team at that event), 15% TBA qual win rate. When scouted data is absent, redistribute its 25% proportionally to EPA and TBA (EPA 80%, TBA 20%).

### Auto-pick simulation strategy

**A — Simple greedy, top-8-locked captains (superseded 2026-07-03).** Top 8 by composite score become captains up front, in rank order, before any picking starts. Round 1 picks in captain order 1→8; round 2 in reverse, 8→1. Originally chosen as the baseline, but this doesn't match how real FRC selection actually runs: a captain's round-1 pick removes that team from the pool *before* the next captain slot is filled, so captain 2 is not necessarily the #2 seed — it's whichever team is highest-ranked and still undrafted once captain 1 has made its pick. Locking the top 8 as captains regardless of who gets picked was simply wrong, not just a simplification.

**B — Progressive captain assignment, no declines.** Captain slots fill one at a time instead of all up front: the highest remaining composite-ranked team becomes the next captain, that captain immediately takes its first pick (next highest remaining team), then the highest remaining team becomes the following captain, and so on, until `num_alliances` alliances exist. Concretely: seed 1 captain picks the #2 team; #3 becomes seed 2's captain and picks #4; #5 becomes seed 3's captain and picks #6; etc. Any further pick rounds (round 2+) then run as a standard snake draft — reverse order, then forward, alternating — across the now-fixed alliances, same as before. Still no decline modeling. Chosen — matches real seed-order captain selection instead of an invented top-8 lock.

**C — Decline-aware picking with backfill rules.** More realistic (teams can decline an invitation, a declined team stays eligible to captain its own alliance later) but adds real complexity (protected-team rules, re-pick logic). Deferred, not built — still explicitly out of scope, same as the original v1 scoping.

### Saved scenario comparison

**A — Single "current" scenario per event, overwritten on regenerate.** Rejected — cannot support comparing multiple scenarios, which was explicitly requested.

**B — Named, saved scenarios per event; any number can exist; each stores a snapshot of the ranking it was generated from plus the resulting alliances.** Snapshotting the ranking (not just re-deriving it live) means a scenario saved on day 1 stays meaningful for comparison even after later matches shift live EPA/rank. Chosen.

## Decision

Options B / C / A / B above, combined:

- `backend/app/database.py` — SQLAlchemy engine + session dependency, SQLite via `settings.database_url` (already defined, unused today).
- `backend/app/models/alliance_simulation.py` — one new table, `AllianceSimulation`: `id`, `event_key`, `name`, `created_at`, `method` (`auto` | `user_edited`), `ranking_snapshot` (JSON — the composite-ranked list at generation time, one row per team with its EPA/scouted-avg/TBA-rank/composite breakdown), `alliances` (JSON — list of `{seed, captain, picks: [team_number, ...]}`). One JSON-blob table, consistent with the ADR-0002 season-data pattern, since scenarios are always read/written whole, never queried pick-by-pick.
- `backend/app/schemas/statbotics.py` + `backend/app/services/statbotics.py` — new, mirrors the `tba.py` pattern from ADR-0001 (in-memory TTL cache, async httpx, no logic in routers). Base URL `https://api.statbotics.io/v3`.
- `backend/app/services/tba.py` — add `get_event_rankings(event_key)` + a `TBARanking` schema; this data doesn't exist in `tba.py` today.
- `backend/app/services/alliance_sim.py` — pure business logic: `compute_rankings(event_key)` (the composite blend) and `generate_auto_pick(rankings, num_alliances=8, picks_per_alliance=2)` (progressive captain assignment + snake draft, per option B above). No persistence or HTTP concerns in this module.
- `backend/app/routers/alliance_sim.py` — thin router: `GET /api/alliance-sim/{event_key}/rankings`, `POST /api/alliance-sim/{event_key}/generate` (compute + auto-pick, not yet saved), `POST /api/alliance-sim/{event_key}/scenarios` (save, auto or user-edited), `GET /api/alliance-sim/{event_key}/scenarios` (list, for comparison), `DELETE /api/alliance-sim/scenarios/{id}`.
- `frontend/src/pages/AllianceSelectionSim.tsx` — replace the stub with: a ranked pick-list table showing composite score alongside its EPA/scouted-avg/TBA-rank inputs (transparency, and a natural place to flag large EPA-vs-scouted divergence per the CLAUDE.md Statbotics principle); an 8-alliance board seeded from an auto-generated scenario with click-to-reassign picks; save-as-named-scenario; a comparison view for ≥2 saved scenarios.

## Consequences

- Establishes the SQLAlchemy foundation the standing scouting-persistence TODO can build on later, without this change silently absorbing that separate, larger piece of work.
- Statbotics service duplicates the TBA in-memory-cache shape from ADR-0001 on purpose — one integration pattern, not two.
- Ranking degrades gracefully with zero locally scouted data (true for every event until scouting persistence ships) — the tool is useful immediately, not blocked on that other TODO.
- Snapshotting the ranking per saved scenario means historical comparisons stay stable even as live data changes throughout an event, at the cost of some duplicated data (the same team's stats stored once per scenario that references them).
- The 60/25/15 blend is a starting default, not a validated model — it should be revisited once we have a season's worth of scouted-vs-actual outcome data to check against.
- Decline-aware picking, uneven alliance counts (some events run 10-12 alliances, not always 8), and pick-3 support are explicitly out of scope for v1 and would need their own follow-up if wanted.
