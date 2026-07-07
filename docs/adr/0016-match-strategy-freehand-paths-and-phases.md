# ADR-0016: Match Strategy — Freehand Paths + Per-Phase Boards

**Date:** 2026-07-05
**Status:** Accepted

## Problem

ADR-0013 built the Match Strategy field board with two deliberate scope cuts: one shared board per match, and a single draggable position+facing per robot rather than a drawn path — the faster option to build at the time. The user now wants both reopened: a freehand-drawable path per robot, and three independent boards (Auto / Teleop / Endgame) switchable via tabs on the same match-strategy page, saved together as one plan.

Clarified with the user directly (AskUserQuestion), since each answer materially changes the data model:
- Each path is tied to a specific robot (drawn in that robot's alliance color), not a generic annotation layer.
- The 6 markers (position + facing) are independent per phase, not just the paths.
- A robot can have more than one path stroke per phase; strokes are erasable.

## Options Considered

### Data model shape

**A — Keep one flat `robot_positions` list, add an optional `phase` tag per entry.** Rejected — would allow malformed states (a robot missing an entry for one phase, duplicate entries for the same team+phase) that a typed three-list structure rules out by construction.

**B — Three independent lists (`auto`, `teleop`, `endgame`), each `list[RobotPosition]`, `RobotPosition` gains `paths: list[PathStroke]`.** Chosen. Mirrors the `Auto2026`/`Teleop2026`/`Endgame2026` naming convention this codebase already uses everywhere else for phase-scoped data (ADR-0002) — not a new pattern, an application of an existing one. `notes` stays one shared field for the whole match; the user asked for the *drawings* to be per-phase, not the discussion notes.

### Schema migration

This project has no migration tooling (confirmed: no Alembic versions directory; `Base.metadata.create_all()` only creates missing tables, never alters existing ones). Restructuring `robot_positions` into `phases` is a breaking change to that column's JSON shape.

**A — Add `phases` alongside the old `robot_positions`, read either shape at runtime.** Rejected — real complexity (branching read logic, a permanent dual-shape column) to preserve data that, in practice, is only this session's own test rows; not proportionate.

**B — Rename the column outright; accept that any existing saved plans won't parse under the new shape, and clear the dev DB's existing rows as part of this change.** Chosen, called out explicitly rather than glossed over per CLAUDE.md's data-integrity stance — this is safe *only* because there's no real deployed data at stake yet. A real migration tool becomes necessary the moment that stops being true.

### Draw interaction

**A — Infer intent from the drag itself** (e.g., dragging from directly on a marker moves it; dragging from empty space near it draws). Rejected — an ambiguous "did they mean to move the robot or draw a line" gesture is exactly the kind of thing that goes wrong under the time pressure CLAUDE.md calls out repeatedly for this app's users.

**B — An explicit Move/Draw mode toggle on the board.** Chosen. In Move mode, behavior is exactly ADR-0013's existing drag-to-reposition / drag-handle-to-rotate, unchanged. In Draw mode, tapping a robot's marker *selects* it (no reposition); dragging anywhere else on the board draws a freehand stroke attributed to whichever robot is selected, committed on pointer-up. Rotate handles are hidden in Draw mode — nothing to rotate, and one fewer stray hit-target.

### Erasing a stroke

**A — Tap a specific stroke on the board to delete just that one.** Rejected for this pass — a thin freehand polyline is a small, fiddly tap target on a touch surface, and precise hit-testing against an arbitrary polyline is meaningfully more code for a marginal UX gain here.

**B — "Erase last stroke" for the currently selected robot** (pops the most recent stroke). Chosen. Still satisfies "individually erasable" — strokes come off one at a time — just in last-drawn-first order, the same undo shape the traditional ball counter's `-1` already uses elsewhere in this app.

### Point sampling during a drag

Chosen: only append a new point once the pointer has moved past a small distance threshold from the last recorded point. Keeps a stroke from ballooning into thousands of near-duplicate points per drag without needing real curve-fitting — straight segments between close-together sampled points already read as a smooth freehand line.

### One board component vs. three

**Chosen:** one `StrategyFieldBoard` instance, fed a different phase's array via a parent-owned `activePhase` tab state in `MatchStrategyDetail.tsx` — not three separately-mounted board instances. One interaction implementation to maintain, per the reuse-before-rebuild principle.

## Decision

B in every dimension above.

- `backend/app/schemas/match_strategy.py` — `PathPoint`, `PathStroke`, `RobotPosition.paths`, `MatchStrategyPlanIn`/`Out` restructured to `auto`/`teleop`/`endgame` lists.
- `backend/app/models/match_strategy_plan.py` — `robot_positions` renamed to `phases` (one JSON blob holding all three lists, same typed-columns-plus-blob split as ADR-0013).
- `backend/app/routers/match_strategy.py` — reads/writes the three phases; default-empty `GET` returns empty lists for all three.
- `frontend/src/types/matchStrategy.ts`, `api/matchStrategy.ts`, `hooks/useMatchStrategyPlan.ts` — mirror the three-phase shape; `useMatchStrategyPlan` keeps one shared `dirty`/`save()` spanning all three phases, matching the existing explicit-save design.
- `frontend/src/components/matchStrategy/StrategyFieldBoard.tsx` — `mode: "move" | "draw"`, robot selection, freehand stroke capture/render.
- `frontend/src/pages/MatchStrategyDetail.tsx` — phase tabs, Move/Draw toggle, Erase-last-stroke control.

## Consequences

- Existing `match_strategy_plans` rows (this session's test data only) are cleared as part of this change, not migrated — acceptable now, not acceptable once this is carrying real teams' saved plans. The absence of any migration tooling in this project is a gap worth closing before that point.
- The board's interaction surface grows from one mode to two (Move/Draw) — a real increase in what a first-time user has to learn, mitigated by keeping Move mode's behavior completely unchanged from ADR-0013 and only adding the new mode alongside it.
- Because paths are per-phase and per-robot, a robot's full auto→teleop→endgame movement story is only visible by switching tabs, not as one continuous picture — acceptable per the user's explicit choice (independent boards, not one shared canvas), but worth knowing if a future request asks for a combined view.
- "Erase last stroke only" is a real scope cut from true per-stroke deletion — noted here so it's a visible, revisitable decision rather than a silent limitation.
