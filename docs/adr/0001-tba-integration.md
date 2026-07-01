# ADR-0001: The Blue Alliance Integration

**Date:** 2026-07-01
**Status:** Accepted

## Problem

ScouTor needs official match results, event schedules, team lists, and rankings. Entering this data manually is error-prone and slow. TBA exposes all of it via a free REST API.

## Options Considered

### Option A — Direct frontend calls to TBA
Browser fetches TBA directly. Simple, no backend work.

Rejected: exposes the API key in the browser, bypasses caching, and creates a hard dependency on connectivity for the analyst dashboard at event time.

### Option B — Backend proxy with in-memory cache
Backend service module calls TBA, caches responses in memory, exposes cleaned endpoints to the frontend.

Chosen: API key stays server-side, cache survives frontend reloads, single integration point for all TBA data across the app.

### Option C — Backend proxy with DB cache
Same as B but persists cached responses to SQLite with a staleness timestamp.

Deferred: correct long-term design (aligns with CLAUDE.md philosophy of surfacing staleness), but the DB schema isn't finalized. Migrate to DB cache in a follow-up ADR once models are established.

## Decision

Option B now, with a clean migration path to Option C.

- `app/services/tba.py` — all TBA calls, in-memory TTL cache, no logic in routers
- `app/schemas/tba.py` — Pydantic models mirroring TBA response shapes
- `app/routers/events.py` — thin router exposing `/api/events/{year}`
- `TBA_API_KEY` env var; key never leaves the backend
- Cache TTL: 5 minutes for event lists, 60 seconds for live match data

## Consequences

- Frontend never calls TBA directly — always goes through `/api/`
- If TBA is unreachable the backend returns a 503; frontend must handle gracefully
- In-memory cache resets on server restart — acceptable for now, not for production
