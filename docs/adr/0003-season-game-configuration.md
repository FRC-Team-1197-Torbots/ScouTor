# ADR-0003: Season Game Configuration Location

**Date:** 2026-07-02
**Status:** Accepted

## Problem

ADR-0002 decided *how* season-specific match data is shaped (per-season Pydantic models validating a JSON blob), but not *where* that season-specific code should live relative to generic capability code, and not what to do with the frontend's season-specific display literals (labels, hint text, point values, phase durations, option lists).

Today, the 2026 game's rules are hardcoded directly inside files that are meant to be generic and reusable across seasons: `useMatchTimer.ts` (phase durations), `PhaseAuto.tsx`/`PhaseTeleop.tsx`/`PhaseEndgame.tsx` (labels, point text, `CLIMB_OPTIONS`), `types/scouting.ts` and `schemas/scouting.py` (season-specific type/model definitions mixed into the generic record contract). Every new season forces edits to these shared files, and there is no isolation protecting a prior season's now-historical code path from accidental breakage.

## Options Considered

### Option A — Leave season data inline in generic files, rely on discipline
No structural change; developers are expected to be careful when adding a new season. Rejected: this is exactly the pattern that caused the problem, and it doesn't scale past one season.

### Option B — Per-season JSON config for display values + per-season directories for structural code, with a single "active" indirection file per side
Pure display/rule values (labels, hints, point values, durations, option lists) move to `frontend/src/config/games/<year>.json`. Structural code that must be typed (Pydantic models, TS interfaces, the Phase components that render them) moves to `games/<year>/` directories, isolated from generic capability files. One `active.ts` / `active.py` file per side is the only place a specific year is ever named; everything else imports through it.

Chosen: keeps generic files season-agnostic, makes adding a season purely additive (new files, one indirection flip), and keeps prior seasons' code untouched and readable as history.

### Option C — Fully generic, schema-driven form renderer
Build a generic form-rendering engine that reads the JSON config and renders arbitrary field types (counter, toggle, select) without any per-season component code at all.

Rejected for now: over-engineered for a single season's data point. The field *shapes* differ enough between seasons (data types, validation, conditional logic) that per-season components remain simpler and more auditable than a generic renderer. Revisit if a third season reveals a stable enough pattern.

## Decision

Option B.

- `frontend/src/config/games/<year>.json` — season display config: match durations, phase duration hints, field labels/hints, option lists with point values.
- `frontend/src/components/scouting/games/<year>/` — season-specific TS types, default values, and the Phase components that read the JSON config above.
- `backend/app/schemas/games/<year>.py` — season-specific Pydantic models (structure only; no display literals exist on the backend today).
- `frontend/src/config/games/active.ts` and `backend/app/schemas/games/active.py` — the sole indirection point per side, naming the current season and re-exporting its config/components/models. Generic capability files (`MatchScoutingForm.tsx`, `useMatchTimer.ts`, `types/scouting.ts`, `schemas/scouting.py`, routers) import only from `active`, never from a dated file directly.

Adding a new season: add new files under `games/<year>/`, flip the two `active` files. No edits to prior-season files or generic files required.

## Consequences

- Generic capability files stay season-agnostic; a new season is additive, not a shared-file edit.
- Prior seasons' components/models remain in place, untouched, readable as history — consistent with the historical-data retention principle.
- Slight duplication risk: frontend JSON and backend Pydantic models both describe the same season's rules independently (frontend owns display, backend owns structure/validation). Acceptable — mirrors the existing Pydantic/TS type duplication from ADR-0002. If backend scoring logic is added later, its point values must be sourced from config, not hardcoded literals.
- One more level of indirection (`active.ts`/`active.py`) to trace through when reading the code for the first time, in exchange for a single, obvious place to switch seasons.
