# ADR-0013: Match Strategy — Per-Match Sidebar + Multi-Robot Field Board

**Date:** 2026-07-03
**Status:** Accepted

## Problem

The Match Strategy pillar CLAUDE.md names ("Pre-match plan builder: role assignments, auto paths, priorities per alliance partner") has never been built — `pages/MatchStrategy.tsx` is a bare stub. A strategist needs: every match the home team plays at the selected event listed and selectable, and for a chosen match, a field board to discuss all 6 robots' starting positions/facing, a brief on the 5 non-home robots, and a notes field.

Clarified with the user before designing (three genuinely open questions, all resolved in favor of the simpler option):
- **Pathing** = one draggable position + facing per robot, same interaction as the existing auto-phase single marker. Not a start/end pair, not a multi-waypoint route.
- **Other-robots info** = historical average scouted score + match count, and pit-scouted capabilities. No Statbotics EPA, no full chart, in this pass.
- **Saving** = explicit "Save Plan" button, not autosave.

## Options Considered

### Match list source

**A — Derive "matches we play" from local scouting data.** Rejected — a match can and should be strategized *before* it's ever been scouted; deriving the list from `ScoutingRecord` rows would make the sidebar empty for exactly the matches that most need a plan.

**B — New TBA-backed endpoint: the home team's matches at the event.** Chosen. `tba.get_team_matches_at_event(team_key, event_key)` calling TBA's `/team/{team_key}/event/{event_key}/matches/simple`, exposed via a new `GET /events/{year}/{event_key}/teams/{team_number}/matches`. The backend endpoint takes `team_number` generically as a path param rather than gaining a server-side "home team" concept — the frontend already has one (`VITE_HOME_TEAM`, read today in `EventSelector.tsx`), and `Settings` (`backend/app/config.py`) has no home-team field; adding one just for this would duplicate what the frontend already knows and couples the backend to a single team's perspective for no benefit.

### Persistence shape

**A — Mirror `AllianceSimulation`'s create-many-named-scenarios pattern exactly (ADR-0004).** Rejected — that pattern exists because alliance-selection simulation is explicitly about comparing multiple what-if scenarios. A match strategy is a single evolving plan for one specific match; multiple named "scenarios" per match isn't a real use case here.

**B — One row per match, keyed by the globally-unique `match_key`, upserted on save.** Chosen. `MatchStrategyPlan`: typed `event_key`/`match_key` columns (same typed-columns-plus-JSON-blob split `AllianceSimulation` already established) + a `robot_positions` JSON blob (`[{team_number, alliance, x, y, rotation}]`) + a `notes` string column. `GET` returns the existing row or a default-empty one (200, not 404) — same "empty structure, not an error" convention `get_team_scoring_timeline` already uses for an unscouted team — so the frontend never special-cases "first time opening this match." `PUT` upserts by `match_key`.

### Field board component

**A — Extend `FieldMap.tsx` in place to accept an array of markers.** Rejected — `FieldMap` is built around exactly one `value`/`onChange` pair; its pointer-hit-testing (`dragModeRef` holding just `"place" | "rotate"`, with no concept of *which* marker) and its click-anywhere-to-place-a-new-marker behavior would both need to change in ways that make it a materially different component, not an extension.

**B — A new sibling component, `StrategyFieldBoard`, reusing `FieldMap`'s proven primitives (SVG viewBox/crop math, the place/rotate pointer-mode split, the rotate-handle-as-a-child-circle technique) generalized to N markers.** Chosen. Hit-testing moves to a `data-marker-index` attribute read off the pointer-down target instead of "the whole surface is the one marker." Unlike `FieldMap`, there is no click-empty-space-to-create: all 6 markers exist from the start (a match always has exactly 6 robots), default-positioned along each alliance's starting line, facing across the field — interaction is purely reposition + rotate. Renders `FieldDiagram2026` **uncropped** (the diagram component is already alliance-agnostic — cropping is applied by the caller, per ADR-0009 — so showing the full field for both alliances at once needs no diagram changes).

### Other-robots data sources

**A — Build new aggregation/comparison logic specifically for this panel.** Rejected — CLAUDE.md's reuse principle, and there's nothing to compute that isn't already computed: `get_team_scoring_timeline` (ADR-0008) already gives a mean score at every grid point (its last point is the team's average final score) plus a match count, and `GET /pit/records?event_key=...&team_number=...` already exists and filters to one team.

**B — Reuse those two existing endpoints as-is, fixing one small gap.** Chosen. The gap: `PitScoutingRecordOut` (`backend/app/schemas/pit_scouting.py`) currently exposes only `id`/`client_id`/`event_key`/`team_number`/`photo_status`/`photo_url` — never the actual pit capability data (`drivetrain_type`, `game_piece_handling`, `auto_capabilities`, etc.) a strategist needs to read. Adding `pit: dict | None` (populated from `row.game_data`) is additive and backward-compatible, and follows the same "raw dict, not re-validated Pydantic" convention `TeamMatchScoreOut.auto/teleop/endgame` already established in ADR-0012.

### Where the sidebar/routing lives

**A — Add match selection as a query param or local state on the existing single-route `MatchStrategy` page.** Rejected — a real per-match plan (with its own persisted row, its own URL) deserves a real URL a strategist can bookmark/share, and the existing page has no route param precedent to build wrong habits from either way.

**B — A nested route (`match-strategy/:matchKey`) with a page-local sidebar, the first parameterized route and the first secondary navigation in the app.** Chosen, scoped deliberately to this one page — it does not touch `Layout.tsx`'s single global top nav, and keeps the scout/strategist UI separation CLAUDE.md requires intact (this is entirely inside the strategist side of the app).

## Decision

B in every dimension above, as described.

- `backend/app/services/tba.py`, `backend/app/routers/events.py` — home team's match schedule.
- `backend/app/models/match_strategy_plan.py`, `backend/app/schemas/match_strategy.py`, `backend/app/routers/match_strategy.py` — persisted plan, upsert-by-`match_key`.
- `backend/app/schemas/pit_scouting.py` / `routers/pit_scouting.py` — additive `pit` field.
- `frontend/src/App.tsx` — nested `:matchKey` route.
- `frontend/src/pages/MatchStrategy.tsx` (sidebar shell) + `MatchStrategyDetail.tsx` (detail page) + `components/matchStrategy/{MatchStrategySidebar,StrategyFieldBoard,TeamBriefCard}.tsx`.

## Consequences

- No new external dependency, no schema change to existing tables — `MatchStrategyPlan` is a new table, and the pit-scouting change is additive.
- The mobile layout for the new sidebar uses the same "contained horizontal scroll" pattern already established for wide tables (`RankingTable.css`, `MatchTeamStatsTable.css`) rather than a drawer/hamburger — consistent with the rest of the app, not a new interaction pattern to learn.
- `StrategyFieldBoard` duplicates some of `FieldMap`'s pointer-math rather than sharing it directly; if a third multi/single-marker use case appears later, that shared math (viewBox/crop transforms, rotation-from-pointer) is worth extracting into a common hook — not done now since two call sites don't yet justify the abstraction.
- Scoped narrowly on purpose: role assignments, auto-path priorities, and the shareable read-only export CLAUDE.md's Strategist Workflow section also names for Match Strategy are explicitly deferred to a future pass, same as how every other feature this project has built started as one narrow vertical slice.
