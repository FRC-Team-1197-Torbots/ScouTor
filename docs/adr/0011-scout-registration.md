# ADR-0011: Scout Registration and Name Dropdown

**Date:** 2026-07-03
**Status:** Accepted

## Problem

"Scout Name" is a free-text field in both the match scouting and pit scouting forms, retyped fresh every submission. That's a data-quality problem, not just friction: "Alice", "alice", and "Alice " are three different strings in the database. CLAUDE.md lists scout reliability tracking as an evergreen, cross-season capability — that only works if a scout's submissions can be reliably attributed to one identity, which free text doesn't guarantee.

## Options Considered

### Roster scope

**A — Event-scoped roster.** Re-register at every competition. Rejected — scout reliability tracking is explicitly evergreen (CLAUDE.md), and most scouts on a team work multiple events across a season; forcing re-registration per event actively works against that.

**B — Global roster.** Register once, usable at every event, every season. Chosen. First non-event-scoped table in the schema — a deliberate exception, not an oversight, since a scout's *identity* isn't a property of any one event.

### Registration friction

**A — Real accounts (password/PIN).** Rejected — this is a data-quality/convenience mechanism, not a security boundary. Adding auth for "which teenager typed this" fails "Scouts Are Not Engineers" and the zero-friction ethos of the rest of the scouting UI for no real benefit; nothing here is sensitive or needs to be protected from other scouts.

**B — Name-only registration, idempotent by normalized name.** Chosen. Registering "Alice" or "alice " both resolve to the same scout row (trim + case-insensitive match before insert) — same idempotency spirit as pit records' `client_id` (ADR-0010), but the natural key here is the normalized name itself. Two real people sharing a first name is an accepted, out-of-scope limitation — a small team just uses distinguishing names ("Alex T", "Alex R").

### Offline behavior

**A — Full offline queue for registration (IndexedDB, sync-on-reconnect), matching the scouting-record pattern.** Rejected as over-scoped. ADR-0002 and ADR-0010 build real offline infrastructure because losing a match record or a robot photo is expensive to redo mid-event. Losing "couldn't add a new scout name right this second" isn't in that category.

**B — Graceful fallback to today's free-text input when the roster can't be reached.** Chosen. If the roster fetch fails or a new registration can't reach the backend, the picker degrades to a plain text `<input>` — identical to current behavior — so a scout is never blocked from submitting real scouting data over a roster-fetch failure. No new offline infrastructure.

### Remembering a scout's own name locally

**A — Always start blank; re-pick every time.** Rejected — pure friction with no benefit; the whole point is to reduce repeated typing/picking.

**B — Persist the last-picked name in `localStorage`, pre-select it, but keep it editable.** Chosen — reuses the exact shape already established by `MatchScoutingForm.tsx`'s `TRANSITION_HOLD_KEY` (a `localStorage`-backed preference, not offline sync data). Stays editable rather than locked, since devices get handed between scouts during a shift change.

## Decision

- New global `Scout` table: `id`, `name`, `created_at`. No `event_key`.
- `POST /api/scouts` — trims/normalizes the name, returns the existing scout if a case-insensitive match exists, otherwise creates one. Idempotent from the client's perspective.
- `GET /api/scouts` — full roster, sorted by name. No pagination — a team's scout roster is tens of names, not thousands; matches "don't over-engineer" for a table this size.
- Shared `ScoutNamePicker` component used by both `PreMatch.tsx` (match scouting) and `PitScoutingForm.tsx` (pit scouting) — one control, one roster, one registration flow, instead of two independent implementations.
- `localStorage`-remembered last-picked name, editable, not enforced.

## Consequences

- First global (non-event-scoped) table — a real precedent change, called out explicitly rather than snuck in.
- Name collisions between distinct real people are possible and unresolved by this design; acceptable at FRC team scale, revisit only if it actually causes confusion in practice.
- Registration has no offline guarantee — a scout with a brand-new name on an unreachable device falls back to typing it freely, same as today, rather than being blocked. This is a conscious scope line, not a gap left for later like ADR-0010's QR-relay-for-photos follow-up — there's no planned follow-up here because the cost of *not* having one is low.
- Sets the shape (idempotent-by-normalized-key, name-only, no auth) that any future roster-like evergreen entity (e.g. "strategist" identities for match plans) could reuse.
