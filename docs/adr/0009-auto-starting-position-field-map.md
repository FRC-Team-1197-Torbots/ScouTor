# ADR-0009: Auto Starting Position via Field Map

**Date:** 2026-07-03
**Status:** Accepted

## Problem

The pre-match `alliancePosition` field (1/2/3) captures driver-station slot, not where the robot physically lines up on the field for auto — those are different facts, and the codebase only tracks the first one. We want to record where a robot starts, captured by a scout tapping/dragging a marker onto a field diagram, rather than typing coordinates or picking from a text list.

This touches a data model change (a new field on the auto-phase record) and a new interaction pattern (an image-based click/drag picker) that doesn't exist anywhere in the app yet, so it needs a decision on shape and placement before writing code.

## Options Considered

### Option A — Discrete starting zones (enum)
A fixed small set of named zones (e.g. `left` / `center` / `right` per alliance), rendered as tappable regions.

Rejected as the primary model: less precise than what was asked for, and some games' legal starting areas aren't naturally three equal slots. Kept in mind as a fallback if free-form coordinates prove noisy in practice.

### Option B — Free-form normalized x/y coordinate
Scout taps or drags a marker anywhere on a field diagram; store the release point as `{ x, y }` fractions (0–1) of the diagram's width/height, in absolute field-image space (not alliance-relative or mirrored).

Chosen. Matches the requested interaction directly, requires no predefined zone geometry we'd have to source from a game manual, and normalized coordinates are resolution-independent and trivially re-plottable later (heatmaps, overlays) without unit conversion.

### Option C — Reuse the field diagram for a full auto-path trace, not just a start point
Capture a path (sequence of points) instead of a single starting point, foreshadowing future auto-path scouting.

Rejected for now: scope creep beyond what's asked. A single start point is a self-contained, useful data point; path tracing is a separate feature with its own timing/replay concerns and should get its own ADR if pursued.

## Decision

Option B, split generic-vs-seasonal per ADR-0003:

- **Generic, evergreen** — `frontend/src/components/scouting/FieldMap.tsx`: a game-agnostic tap/drag picker. Props: a background image/SVG node, an optional current `{x, y}` marker, and `onPick(x, y)`. Knows nothing about game rules or field art; reusable every season.
- **Season-specific** — `frontend/src/components/scouting/games/2026/FieldDiagram2026.tsx`: an inline SVG schematic (top-down rectangle, alliance-colored halves, no licensed field art — see asset note below) passed into `FieldMap` from `games/2026/PhaseAuto.tsx`.
- **Data model** — `startingPosition: { x: number; y: number } | null` added to `Auto2026` in both `frontend/.../games/2026/types.ts` and `backend/app/schemas/games/y2026.py` (new nested `Position2D` model, `x`/`y` bounded `[0, 1]`). Optional/nullable — a scout who skips it doesn't get blocked from submitting, consistent with every other Auto2026 field today.
- **Placement in the form** — top of the Auto tab in `PhaseAuto.tsx`, above the existing mobility/fuel/climb controls, since it's known before auto begins and directly informs auto-path expectations.

**Asset note:** no licensed FIRST/TBA field render is bundled. The diagram is an original schematic built from SVG primitives, both so the offline-first PWA never depends on a network fetch for it and so there's no licensing question to resolve. It can be swapped for an official render later (as a static asset) without touching the coordinate logic, since `FieldMap` just needs *something* to render behind the marker.

## Consequences

- New reusable primitive (`FieldMap`) available to any future season or feature that needs point-on-field input (e.g. defense location, penalty location) without rebuilding tap/drag handling.
- Season-over-season, only the SVG diagram and the `Position2D` field need to be revisited — the picker mechanics don't change.
- Coordinates are stored in absolute field-image space, not mirrored per alliance. Anything that later aggregates/plots these points (e.g. a heatmap) must know which half is which alliance's — acceptable since alliance is already recorded on the same record.
- No real field geometry is enforced (a scout could tap outside a legal starting area) — acceptable, this is optional descriptive data, not a scored/validated field.
