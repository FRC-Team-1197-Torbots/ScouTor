# ADR-0008: Scouting Persistence + Team Scoring-Over-Time Chart

**Date:** 2026-07-02
**Status:** Accepted

## Problem

A strategist wants to pull up a team and see, across all its scouted matches at the current event, a cumulative-score-vs-match-time chart: every match as a faint overlaid line, plus a bold mean line and a shaded ±1 standard-deviation band computed at each point in time. This is the first request that cannot work at all without real data behind it:

1. **No scouting record is ever saved.** Verified again: `routers/scouting.py`'s `POST /scouting/match` still returns a random UUID and discards the payload — the same standing TODO explicitly deferred as out-of-scope in ADR-0004 and ADR-0005. This request is the first one where that deferral isn't an option; confirmed with the user this is the moment to finally close it.
2. **No endpoint fetches a team's matches at all**, since there's nothing to fetch from.
3. **Reconstructing "score at time t" from the existing timeline data is less trivial than it looks.** Read the actual event-emitting code (`PhaseAuto.tsx`, `PhaseTeleop.tsx`, `PhaseEndgame.tsx`, `Counter.tsx`) rather than assuming from ADR-0002's schema description:
   - `"fuel"` events carry a signed **delta** (`+1`/`-1` from the counter) — genuinely incremental, sum them.
   - `"mobility"`, `"level1_climb"`, `"defense"`, `"disabled"` events carry an `"on"`/`"off"` **state**, fired every time the toggle is clicked (including a scout correcting a mis-click). Summing every fire's point value would double-count: toggle on then off to fix a mistake must net to zero, not `+15, +15`.
   - `"climb"` events carry the **current climb result string** (`"none"`/`"level2"`/`"level3"`/`"failed"`), also fired on every click, same correction-handling problem.
   - `auto.level1Climb`'s 15-point value exists only inside a display label string today (`"Level 1 Climb (15 pts)"` in `frontend/src/config/games/2026.json`) — there's no machine-readable `points` field for it, unlike `endgame.climbOptions`, which already has one per option. Not a new rule — the value is already documented — just not structured yet.
4. **The backend has no access to point values at all.** They only exist in `frontend/src/config/games/2026.json`. Per ADR-0003's own anticipated consequence: *"If backend scoring logic is added later, its point values must be sourced from config, not hardcoded literals."* This is that moment.

## Options Considered

### Persistence

**A — Add a SQLAlchemy model and wire the existing endpoint to save.** Chosen (confirmed with the user). Reuses the `database.py` engine/`Base` already established in ADR-0004 for alliance simulations — this is the second table, not new infrastructure. Model shape follows ADR-0002's already-decided schema directly: season-invariant fields as real columns (`event_key`, `match_number`, `team_number`, `alliance`, `alliance_position`, `scout_name`, `timestamp`, `source`, `confidence`, `season`), season-specific fields (`auto`/`teleop`/`endgame`/`timeline`/`notes`/`match_started_at`) as a single JSON blob column — nothing about this schema needed to change, ADR-0002 already designed it correctly for exactly this.

### Reconstructing score-over-time from the timeline

**A — Sum every event's raw point value naively.** Rejected — demonstrably wrong for every toggle/state event type (double-counts corrections), not just a theoretical edge case.

**B — Classify each event type as `incremental` (sum deltas) or `state` (replace; contributes the *change* between previous and new state's point value, not the new value alone), driven by a config table, not hardcoded per-type code.** Chosen. Concretely: walking a match's timeline in order, maintain "current point value contribution" per state-type event; at each state event, the score delta applied is `new_points - previous_points_for_that_type` (starts at 0). Incremental events simply apply `delta × points_per_unit`. This handles corrections correctly by construction, and adding a future season's new event type is a config entry, not new branching logic.

### Where the point-value config lives

**A — Reach across from the backend into the frontend's JSON file.** Rejected — different deployables, and ADR-0003 already established that frontend/backend each own their own season files; reaching across breaks that isolation for no real benefit.

**B — A backend-owned scoring config mirroring the frontend's, accepting the duplication ADR-0003 already flagged and accepted as a consequence.** Chosen. New: `backend/app/schemas/games/y2026_scoring.py` — a plain Python constant structure (not hand-parsed JSON; keeps it typed and importable like the rest of `schemas/games/`), one entry per event `type` string, each tagged `incremental` (with `points_per_unit`) or `state` (with a `points_by_value` mapping, e.g. `{"on": 15, "off": 0}` for `level1_climb`, `{"none": 0, "level2": 20, "level3": 30, "failed": 0}` for `climb`). Routed through `schemas/games/active.py`'s existing indirection, same as every other season-specific backend piece.
- `frontend/src/config/games/2026.json`'s `auto.level1Climb` gains a structured `"points": 15` field alongside the existing label strings (the display text doesn't change; a consumer that wants the number no longer has to parse it out of a label).

### Where the aggregation (per-match cumulative series + cross-match mean/stddev band) is computed

**A — Frontend, in TypeScript.** Rejected — would require duplicating the incremental-vs-state point-value logic in a second language, and duplicating the resampling/averaging math CLAUDE.md's performance section already directs toward backend NumPy for "statistical aggregations."

**B — Backend, using NumPy.** Chosen. For a team+event: fetch all matches, reconstruct each match's cumulative-score step function from its timeline (per the classification above), resample each onto a common time grid (0 to the season's `match.totalDuration`, e.g. 1-second steps for 2026), then compute the mean and standard deviation across matches at each grid point with `numpy.mean`/`numpy.std`. Returns both the per-match raw step points (for the faint overlay lines) and the resampled grid with mean/stddev (for the bold line + band) — small data volumes (a team plays on the order of 10-12 quals matches, a few dozen timeline events each), so this is not a performance-critical path, just the architecturally consistent one.

### Where the chart lives in the app

**A — A new top-level page.** Rejected — this is exactly the "Team deep-dive" view CLAUDE.md's Strategist Workflow section already names as part of the Data Analysis capability; it doesn't need its own nav entry.

**B — A team-search-then-detail view under the existing Data Analysis page** (`pages/DataAnalysis.tsx`, currently a stub). Chosen. Scoped narrowly to this one chart for now — Data Analysis's stub description covers much more ("aggregated stats, team comparisons, trend views... exportable reports") than this ADR builds; the rest stays a stub until its own turn, consistent with how every other feature this session started as one narrow vertical slice rather than building an entire pillar at once.

## Decision

A + B + B + B + B, as described above.

- `backend/app/models/scouting_record.py` (new) — `ScoutingRecord` SQLAlchemy model per ADR-0002's shape.
- `backend/app/routers/scouting.py` — `POST /match` actually persists via `Depends(get_db)` now (currently a no-op TODO).
- `backend/app/schemas/games/y2026_scoring.py` (new) + `schemas/games/active.py` — the incremental/state point-value config.
- `frontend/src/config/games/2026.json` — add `auto.level1Climb.points: 15`.
- `backend/app/services/scouting_analysis.py` (new) — `get_team_scoring_timeline(event_key, team_number) -> TeamScoringTimeline`: fetch persisted records for the team at the event, reconstruct + resample + aggregate per the above.
- `backend/app/routers/scouting.py` — new `GET /scouting/team/{team_number}/scoring-timeline?event_key=...`.
- Frontend: a team search box in `DataAnalysis.tsx`, a new `TeamScoringChart` component (built using the dataviz skill's guidance at implementation time, per its own trigger rule) rendering the per-match faint lines + mean line + stddev band, phase-boundary markers reusing the same `AUTO_DURATION`/`ENDGAME_START` convention `MatchTimer.tsx` already established.

## Consequences

- This finally closes the scouting-persistence gap that's been explicitly deferred three times this session — every future feature needing real scouted data (not just this chart) benefits, not just this one view.
- The incremental/state event classification is new, real logic with a genuine correctness bar (must handle scout corrections without double-counting) — needs dedicated unit tests reconstructing a timeline with an on/off correction and asserting the net score is unaffected, not just a happy-path single-toggle test.
- Backend and frontend now each independently describe 2026's point values (extending the duplication ADR-0003 already accepted). If a value changes, it must be updated in both places — a real cost, accepted for the same reason ADR-0003 accepted it originally.
- Scoped to the current event only, per the user's direction — cross-season history for this same chart is a natural, cheap future extension (the schema already carries `season` and doesn't scope storage to one event), not a redesign, whenever that's wanted.
