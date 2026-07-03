# ADR-0006: Projected Final Rank and Editable Rankings in Alliance Sim

**Date:** 2026-07-02
**Status:** Accepted

## Problem

A strategist reviewing Alliance Sim before quals finish (the day before playoffs/alliance selection) is working from a composite ranking (ADR-0004: 60% Statbotics EPA / 25% scouted avg / 15% TBA current qual win rate) that reflects the event *as of right now*. Two gaps:

1. The TBA leg is backward-looking (win rate from matches already played) — it says nothing about how a team is likely to finish once the remaining qual matches are played, which is exactly what matters the day before selection.
2. The ranked list itself is read-only. The alliance board (captains/picks) is already fully editable (this session's earlier work), but the ranking that seeds it isn't — a strategist who disagrees with the formula for a specific team has no way to say so.

## Options Considered

### Projecting the end-of-quals rank

**A — Build our own win-probability model** (EPA difference → logistic function) and Monte Carlo simulate remaining matches. Rejected: reinvents a model Statbotics already publishes, and introduces non-determinism (a "most probable ranking" that changes between runs isn't what was asked for).

**B — Pull Statbotics' own published per-match predictions.** Verified live against the real API: `GET /v3/matches?event={key}` returns every match (qual and elim, via an `elim` boolean) with a `pred` object — `red_win_prob`, plus predicted per-RP-type probabilities (`red_energized_rp`, `red_supercharged_rp`, `red_traversal_rp`, mirrored for blue) — for every match, whether played or not. Chosen. For each of a team's *unplayed* qual matches (`result` is absent), expected RP contribution = `2 × win_prob` (win/tie RP, tie probability treated as negligible) + the three predicted bonus-RP probabilities for that team's alliance color. Summed across all remaining matches and added to the team's actual current RP total (already available from Statbotics `team_events.record.qual.rps`), this gives a deterministic projected final RP total — sorting teams by it gives the projected final rank. No invented model: every number is Statbotics' own published prediction.

### Where the projection fits into the composite

**A — Replace the TBA win-rate leg with the projection.** Rejected: throws away the real, current official result signal entirely.

**B — Add a fourth leg, rebalancing weights: 50% EPA / 20% scouted / 15% TBA current win rate / 15% projected-final-rank-score.** Keeps every existing signal visible and adds the forward-looking one alongside it rather than silently replacing something. Chosen. Projected-final-rank-score is min-max normalized within the event from projected final RP, same treatment as the existing EPA-normalized leg. Redistribution when no scouted data exists (today, always — scouting isn't persisted yet, per ADR-0004/0005): 60% EPA / 20% TBA win rate / 20% projected-rank-score.

### Editable rankings

**A — Leave the ranked list read-only**, matching the current implementation. Rejected — explicitly asked for, and inconsistent with the alliance board already being fully editable.

**B — Manual reorder, same spirit as the alliance board's manual pick/captain edits.** The strategist can move a team up or down the list; this sets `method: "user_edited"` (same flag already used for board edits) and the manually-ordered list — not the raw composite score — is what `generate_auto_pick`'s captain seeding and snake draft consume from that point on. Chosen.

## Decision

B + B + B, as described above.

- `backend/app/services/tba.py` — no change needed (Statbotics is the source for this, not TBA).
- `backend/app/services/statbotics.py` — add `get_matches(event_key)` returning the full match list (reuses the existing `_get` cache helper, same TTL pattern).
- `backend/app/schemas/statbotics.py` — add `StatboticsMatchPrediction` (the `pred` object's fields actually used: `red_win_prob`, `red_energized_rp`, `red_supercharged_rp`, `red_traversal_rp`, and the `blue_` mirrors) and `StatboticsMatch` (`key`, `elim`, `alliances` red/blue team lists, `result` presence check, `pred`).
- `backend/app/services/alliance_sim.py` — `compute_rankings` gains a `projected_final_rank_score` per team (via a new helper, e.g. `_project_final_rps`), folded into the composite per the reweighted formula above. `TeamRankingEntry` gains `projected_final_rps: float` (shown, not just used internally — same transparency bar as every other contributing signal).
- Frontend `RankingTable` — add a "Projected Final RP" column, and make rows reorderable (move-up/move-down controls, simplest reliable interaction — no drag-and-drop dependency, consistent with how the alliance board avoided adding one). Reordering sets the hook's `method` to `"user_edited"` and the new order is what's used if the strategist then hits Generate/adjusts the board from that point.

## Consequences

- The composite formula now has four legs instead of three; each is still shown as its own column, so nothing about the score becomes more opaque even as it gets more inputs.
- Projected final RP depends on Statbotics having already computed predictions for every remaining match — verified this is true even for entirely unplayed matches, so this works from the start of an event, not just once some quals are in.
- Manual reordering of the ranked list is a second, independent edit surface alongside the alliance board's own edits — reordering the ranking does not retroactively change an already-generated board; the strategist re-generates (or hand-edits the board directly) if they want the new order reflected there.

## Addendum (same day): the deterministic projection was replaced with a real Monte Carlo simulation

The original "Option A" above (build our own Monte Carlo) was rejected on the belief that Statbotics already publishes a precomputed simulated ranking we could just fetch instead. That belief was wrong, and it was checked properly rather than re-assumed: Statbotics is open source, and its "live event simulation" is a **client-side feature** — `frontend/src/pagesContent/event/[event_id]/simulation.tsx` plus a `worker.ts` Web Worker that runs entirely in the visitor's browser. There is no server-side field for it; the public API (re-verified: `/v3/`, `/year(s)`, `/team(s)`, `/team_year(s)`, `/event(s)`, `/team_event(s)`, `/match(es)` — nothing else) never exposes a precomputed rank simulation. Their worker's actual algorithm, read directly from source: win probability per match via a logistic function of the EPA gap (`1 / (1 + 10^((-5/8)(redEPA - blueEPA)/TOTAL_SD))`), then each bonus RP independently coin-flipped via a sigmoid of its own EPA, repeated for `simCount` trials, tallying how often each team lands at each final rank.

Since there is nothing to pull, and a deterministic expected-value pass isn't actually what "most probable ranking" means (the *mode* of a distribution is), the fix is to build the real thing ourselves — using the real per-match probabilities already fetched from Statbotics' API (Decision, above) as the trial inputs, rather than re-deriving win probability from a raw EPA-difference formula the way Statbotics' own worker does. This is strictly better grounded than replicating their formula, since we get to use their actual per-match predictions instead of approximating them.

**Revised decision:** `backend/app/services/alliance_sim.py`'s projection helper (`_simulate_final_standings`, replacing the earlier deterministic `_project_final_rps`) runs 1000 trials (matching Statbotics' own default convention). Each trial: for every unplayed qual match, independently coin-flip win/loss (`random.random() < pred.red_win_prob`) and each of the three bonus RPs, accumulate simulated RPs per team, rank the field, and record. Across all trials this yields, per team: the **mean** final RPs (feeds the composite score's projected leg exactly as before — numerically close to the old deterministic value, but now a real sampled quantity) and the **modal (most frequent) final rank** (a new field, `projected_rank`, shown as its own column — the literal "most probable ranking"). `TeamRankingEntry`/`RankingEntryOut` gain `projected_rank: int` alongside the existing `projected_final_rps: float`.

Performance: 1000 trials × a full event's remaining matches (worst case ~80) × ~6 random draws each is on the order of hundreds of thousands of Python-level operations — comfortably fast (well under 100ms), so this stays a plain Python loop rather than reaching for numpy, consistent with "measure before optimizing" — there's nothing here yet worth vectorizing.
