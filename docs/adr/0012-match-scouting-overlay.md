# ADR-0012: Match Scouting Overlay

**Date:** 2026-07-03
**Status:** Accepted

## Problem

A strategist wants to pull up a single match and see every robot that's been scouted for it overlaid on one cumulative-score-vs-time chart — which team pulled ahead and when — plus a compact per-team stat breakdown, instead of opening six separate team pages. This is the transpose of ADR-0008's team-scoring-over-time chart (one team, averaged across its matches) rather than a new kind of computation: one match, one series per team, no averaging.

## Options Considered

### Aggregation scope

**A — Reuse the team-timeline's resample+mean+stddev machinery, treating each team-in-the-match as one more sample to average.** Rejected — there's nothing to average; each team contributes exactly one series for this one match, not a distribution across matches.

**B — Reuse `reconstruct_match_series` (already a pure per-record function) directly, once per team, with no resampling or aggregation.** Chosen. Simpler than the team-timeline endpoint, not more complex — no NumPy needed since there's no distribution to summarize.

### Data source for "which teams are in this match"

**A — Call TBA's match endpoint to get the official red/blue alliance rosters, then join against scouted records.** Rejected — no local match-list endpoint exists to resolve a match number to a match key today, and the six teams in a match are already implied by whichever `ScoutingRecord` rows exist for that `event_key` + `match_number`. Adding a live TBA join for this would be new integration surface for no real benefit, and violates nothing to add it later if partial-scouting display becomes a problem.

**B — Purely local: query `ScoutingRecord` for the given `event_key` + `match_number`, grouped by team.** Chosen. Whatever's been scouted is exactly what should overlay; a not-yet-scouted teammate simply doesn't appear, which is correct behavior (nothing to show), not a bug to paper over with an external fetch.

### Duplicate records for the same team + match

**A — Silently keep the latest, or merge them.** Rejected — CLAUDE.md is explicit that sync conflicts (the same match submitted twice) must be surfaced, not silently overwritten.

**B — Include every matching record as its own overlay entry.** Chosen. Full conflict-resolution UI is out of scope for this feature, but this avoids quietly discarding a second submission — the strategist sees both lines and can tell scouts disagree, which is itself useful signal.

### Where it lives in the app

**A — A new top-level page.** Rejected — same reasoning as ADR-0008: this belongs to the Data Analysis capability CLAUDE.md already names, not a new nav entry.

**B — A second section in the existing `DataAnalysis.tsx` page, next to Team Scoring Over Time.** Chosen.

### Chart color encoding

**A — A six-way categorical palette, one hue per team.** Rejected — arbitrary; doesn't reflect the actual structure of an FRC match, and this app already has meaningful alliance colors defined.

**B — Two hues by alliance (reusing the existing `--alliance-red` / `--alliance-blue` tokens from `frontend/src/index.css`), with line dash style (solid/dashed/dotted) distinguishing the three alliance positions within each color.** Chosen — matches the actual domain semantics (red alliance vs. blue alliance) and reuses existing design tokens instead of inventing new ones.

## Decision

B (per-team `reconstruct_match_series`, no averaging) + B (local `ScoutingRecord` query only) + B (surface duplicates, don't merge) + B (section within `DataAnalysis.tsx`) + B (alliance-color + position-dash chart), as described above.

- `backend/app/services/scouting_analysis.py` — new `get_match_scouting_overlay(db, event_key, match_number) -> MatchScoutingOverlay`, reusing `reconstruct_match_series` unchanged.
- `backend/app/schemas/scouting.py` — new `TeamMatchScoreOut` / `MatchScoutingOverlayOut`.
- `backend/app/routers/scouting.py` — new `GET /scouting/match/{match_number}/overlay?event_key=...`.
- `frontend/src/types/matchOverlay.ts`, `frontend/src/api/scoutingAnalysis.ts`, `frontend/src/hooks/useMatchScoutingOverlay.ts` — mirror the existing team-timeline stack.
- `frontend/src/components/dataAnalysis/MatchOverlayChart.tsx` (built per the `dataviz` skill) and `MatchTeamStatsTable.tsx` — new components, added as a "Match Analysis" section in `frontend/src/pages/DataAnalysis.tsx`.
- `MatchTeamStatsTable` also becomes the first UI surface for `source`/`confidence`, which have existed on `ScoutingRecord` since ADR-0002 but have never been rendered anywhere.

## Consequences

- No schema change, no new dependency, no new external call — this is a read-only aggregation endpoint built entirely from data ADR-0008 already persists.
- Inherits the existing `match_number`-has-no-comp-level limitation (quals-style numbers only) already present in the team-timeline endpoint and the match-scouting form — not a new gap this feature introduces.
- Surfacing duplicate records instead of merging them means the UI must handle "more than 3 lines in one alliance" gracefully (rare, but not not possible) rather than assuming exactly 3-per-alliance.
- Establishing `source`/`confidence` in the UI here sets the pattern other views (e.g. a future CV-vs-human conflict view) can follow.
