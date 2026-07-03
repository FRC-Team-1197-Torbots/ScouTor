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

- **Generic, evergreen** — `frontend/src/components/scouting/FieldMap.tsx`: a game-agnostic tap/drag picker. Props: a `label`, an optional current `{x, y}` marker, `onChange(pos)`, `markerColor`, an `aspectRatio` (defaults to square), an optional `crop: {xStart, xEnd}` window, and the diagram as `children`. Knows nothing about game rules or field art; reusable every season. The picker surface's CSS `aspect-ratio` always matches the SVG `viewBox`'s ratio exactly (crop included), so `getBoundingClientRect()`-based pointer math never has to account for letterboxing. `crop` only narrows the *visible* window — pointer math always remaps back to a fraction of the full, uncropped diagram, so `value` stays in absolute coordinates regardless of what's on screen (see Consequences).
- **Season-specific** — `frontend/src/components/scouting/games/2026/FieldDiagram2026.tsx`: renders the bundled `field.png` (co-located in the same directory) as a full-bleed SVG `<image>`, and exports `FIELD_ASPECT_RATIO` (derived from the image's native pixel dimensions) and `ALLIANCE_CROP` (red = left half, blue = right half — the one place this image's orientation is recorded) so the composing component can hand `FieldMap` matching `aspectRatio`/`crop` values — see asset note below.
- **Data model** — `startingPosition: { x: number; y: number } | null` added to `Auto2026` in both `frontend/.../games/2026/types.ts` and `backend/app/schemas/games/y2026.py` (new nested `Position2026` model, `x`/`y` bounded `[0, 1]`). Optional/nullable — a scout who skips it doesn't get blocked from submitting, consistent with every other Auto2026 field today.
- **Placement in the form** — the Pre-Match tab, not the Auto tab: starting position is known before the match even starts, same as alliance/team/driver-station position. `PreMatch.tsx` itself stays capability-generic (no season knowledge) per ADR-0003 — the season-specific field is rendered by a new `games/2026/PreMatchExtra2026.tsx`, exposed through `config/games/active.ts` as `PreMatchExtra` alongside the existing `PhaseAuto`/`PhaseTeleop`/`PhaseEndgame` exports, and rendered by `MatchScoutingForm.tsx` next to `<PreMatch>` when on the "pre" tab.

**Asset note:** the original version of this ADR called for an original SVG schematic, since no licensed FIRST/TBA field render was available and this tool has no way to fetch and clear licensing on external art itself. The team supplied an official 2026 REBUILT field render (`FE-2026-_REBUILT_Playing_Field_With_Fuel_With_Background.png`) directly, which is now bundled at `games/2026/field.png` and imported through Vite's normal asset pipeline — it's a build-time import, not a runtime fetch, so it's automatically included in the service worker's precache (`vite.config.ts`'s `globPatterns` already covers `png`) and the offline-first requirement holds.

## Consequences

- New reusable primitive (`FieldMap`) available to any future season or feature that needs point-on-field input (e.g. defense location, penalty location) without rebuilding tap/drag handling.
- Season-over-season, only the diagram (image/SVG, aspect ratio, alliance crop) and the `Position2026` field need to be revisited — the picker mechanics don't change.
- Coordinates are stored in absolute field-image space, not mirrored per alliance, even though `PreMatchExtra2026` crops the *view* to the scout's own alliance half (easier to tap precisely on a phone) and colors the marker by alliance. Anything that later aggregates/plots these points (e.g. a heatmap) must know which half is which alliance's — acceptable since alliance is already recorded on the same record. A starting position left over from before an alliance switch is auto-cleared (it can no longer be shown or valid), mirroring the existing team-number clear-on-switch behavior in `PreMatch`.
- No real field geometry is enforced (a scout could tap outside a legal starting area) — acceptable, this is optional descriptive data, not a scored/validated field.
