# ADR-0014: Fraction-of-Hopper Fuel Scoring + Shot-Location Heat Map

**Date:** 2026-07-03
**Status:** Accepted

## Problem

Fuel scoring today is one-ball-at-a-time counting via a generic `Counter`. Some robots carry fuel in a hopper, and a scout can more reliably estimate "how much of the hopper it just emptied" than count individual balls flying out. We want: an alternative fraction-of-capacity input (converted to a ball count using a pit-scouted hopper capacity), a tap-to-record shot location per scoring event feeding a future heat map (with driver-station context, since a scout's own vantage point can bias where they perceive a shot), and a toggle back to plain counting for robots without a hopper or scouts who prefer it.

"Hopper capacity" is a game concept with zero precedent anywhere in this codebase — confirmed via search before any schema was touched, since CLAUDE.md requires confirming game-specific rules rather than inventing them. Resolved directly with the user (not from a manual, which this session has no access to) via AskUserQuestion:
- A robot's max hopper capacity is pit-scouted; a match-time fraction (e.g. 0.75) converts to `round(fraction × capacity)` balls for that scoring event, feeding the same point-per-ball math already in place.
- Shot location is a free tap on the field diagram (reuses the existing starting-position picker interaction), not a fixed zone list.
- Fraction + location apply the same way in auto and teleop.
- The mode toggle is a persisted per-scout preference (localStorage), not reset every match.

This is one tightly-coupled vertical slice — the fraction input is meaningless without pit-scouted capacity (Phase A), match scouting is where that capacity gets used (Phase B), the backend must convert fraction→points using per-team data at reconstruction time, which the existing reconstruction function has never needed before (Phase C), and the heat map only has data once B exists (Phase D).

## Options Considered

### Enforcing hopper capacity in pit scouting

**A — Make `hopper_capacity` unconditionally required.** Rejected — breaks the explicitly-requested escape hatch for robots without a hopper; there's no way to submit a "no hopper" pit record at all.

**B — `hopper_capacity: int | None` + `no_hopper: bool`, enforced by a conditional-required validator (`model_validator(mode="after")`): submission fails unless exactly one of "has a capacity" or "explicitly has no hopper" is true.** Chosen. This is the first conditional-required validator anywhere in this codebase (confirmed: zero `@validator`/`model_validator` usage exists today, every schema relies on independent per-field `Field(...)` constraints) — a genuinely new pattern, not a copy of an existing one.

### What happens when a team is scouted before it's pit-scouted

There's no DB constraint tying a `ScoutingRecord` to a `PitScoutingRecord` existing first, and pit scouting explicitly happens "before or between matches" (CLAUDE.md) — order isn't guaranteed. So a scout whose *preference* is fraction mode can still face a team with unknown capacity.

**A — Block match scouting until the team is pit-scouted.** Rejected — violates CLAUDE.md's field-side design rules directly (scouts must never be blocked from capturing data by a missing upstream step) and the offline-first stance (pit data may not have synced yet).

**B — Silently fall back to the traditional counter whenever capacity is unknown (not yet pit-scouted, or pit-scouted with `no_hopper`), regardless of the scout's saved mode preference.** Chosen. Never record a fraction that can't be converted to real points later — CLAUDE.md's data-integrity principle taken literally. The toggle only has an effect once capacity is actually known for the team being scouted.

### Timeline event shape for a fraction-based scoring action

**A — Reuse the existing `"fuel"` event type, widening `value` to accept either a signed int or a `{fraction, x, y}` object.** Rejected — this codebase's scoring config already dispatches purely on event *type* (ADR-0008); shape-sniffing a single type's `value` at reconstruction time would be the first place that dispatch convention breaks.

**B — A new `"fuel_shot"` event type, `value: {fraction, x, y}`, alongside the unchanged `"fuel"` type used by the traditional counter.** Chosen. Backend `ScoringEvent.value: Any` (`schemas/scouting.py`) already accepts this with zero backend schema change; only the frontend `ScoringEvent.value` type (currently `number | string`) needs widening.

### Where fraction→points conversion happens, and where hopper capacity comes from at reconstruction time

**A — Have the frontend convert fraction to a ball count before logging the event**, so the timeline only ever carries plain numbers like today. Rejected — the frontend doesn't always know the authoritative capacity at logging time in a way that's safe to bake in permanently (a pit record could be corrected after the fact; the *raw* fraction and location are the actual observation and should be preserved, with points computed from them, not the reverse). Also would silently lose the ability to recompute if a pit record changes.

**B — Store the raw `{fraction, x, y}` observation; compute points at reconstruction time using a per-team hopper-capacity lookup.** Chosen. `reconstruct_match_series()` (`backend/app/services/scouting_analysis.py`) gains a new optional `team_context: dict | None = None` parameter (default preserves every existing call site/test) and a new `FractionEventConfig` scoring-config kind (`backend/app/schemas/games/y2026_scoring.py`, alongside the existing `incremental`/`state` kinds) — the first kind whose computation needs data outside the event+config tuple. `get_team_scoring_timeline()` and `get_match_scouting_overlay()` each gain one small `PitScoutingRecord` lookup per team to build `team_context`; missing capacity contributes `0` points for that event (safe default, not a fabricated number).

### Where the heat map lives in Data Analysis

**A — A new, separate section with its own team picker.** Rejected — it's team-scoped exactly like the existing "Team Scoring Over Time" section; asking the strategist to pick the same team twice is friction with no benefit.

**B — Inside the existing team-scoped section, reusing the same `TeamPicker`/selected-team state.** Chosen.

### Driver-station context on the heat map

No exact driver-station geometry exists anywhere in this codebase or was specified by the user. Rather than inventing precise coordinates (which would be exactly the kind of unconfirmed game-specific fact CLAUDE.md warns against), the heat map labels the field diagram's outer edges "Red Driver Station" / "Blue Driver Station" using the same red-left/blue-right convention `ALLIANCE_CROP` already establishes (ADR-0009) — a generic orientation aid, not a scored-geometry claim.

## Decision

B in every dimension above, as described. Deferred, explicitly out of scope for this pass: an "undo last shot" affordance for fraction mode (the traditional counter's `-1` remains the correction path — a scout who mis-taps can switch modes for that shot), and any persistent visual trail of already-logged shots on the in-match mini field map (only the in-progress tap is shown live; the full picture lives in the heat map afterward). Consistent with this project's narrow-vertical-slice convention.

- `backend/app/schemas/games/y2026_pit.py` — `hopper_capacity`/`no_hopper` + conditional validator.
- `frontend/src/components/scouting/games/2026/{types,defaults,PitFields2026}.ts(x)`, `config/games/2026.json`, `components/pitScouting/PitScoutingForm.tsx`, `api/pitScouting.ts` — pit form + submission gating.
- `frontend/src/utils/fuelInputMode.ts` (new) — persisted scout preference.
- `frontend/src/types/scouting.ts`, `components/scouting/MatchScoutingForm.tsx`, new `components/scouting/FuelShotInput.tsx`, `games/2026/{PhaseAuto,PhaseTeleop}.tsx` — the fraction+location input, with fallback to `Counter`.
- `backend/app/schemas/games/y2026_scoring.py`, `backend/app/services/scouting_analysis.py` — `FractionEventConfig`, `team_context`, per-team capacity lookups.
- `backend/app/schemas/scouting.py`, `backend/app/routers/scouting.py`, new frontend `types/shotLocations.ts`/hook/API function, new `components/dataAnalysis/ShotHeatMap.tsx` (built with the `dataviz` skill), `pages/DataAnalysis.tsx` — the heat map.

## Consequences

- Existing scouted data is unaffected: `"fuel"` events and `IncrementalEventConfig`/`StateEventConfig` are untouched; `reconstruct_match_series`'s new parameter defaults to `None`, so every existing caller and test keeps working without modification.
- A team's cumulative-score chart now depends on that team's own pit record at read time, not only on the match record itself — a pit record edited or added later changes the *reconstructed* score for already-scouted matches (this is intended: it corrects previously-unconvertible fraction events once capacity becomes known) but is a new kind of retroactive effect this codebase hasn't had before, worth knowing about if scores appear to shift after a pit record is added.
- Introduces this codebase's first conditional-required validator (pit) and first scoring-config kind needing external context (fraction) — both are new patterns future seasons may reuse, not one-offs specific to hoppers.
- The heat map and driver-station labels are visualization only; they don't feed back into scoring or any other computed metric.
