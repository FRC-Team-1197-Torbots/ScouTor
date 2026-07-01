# ADR-0002: Match Scouting Record Schema

**Date:** 2026-07-01
**Status:** Accepted

## Problem

Match scouting records must survive annual game changes. The 2026 game (REBUILT) has fuel counting and tower climbing. The 2027 game will be completely different. Hardcoding game-specific columns breaks every January.

## Options Considered

### Option A — Flat table with nullable seasonal columns
One table, all columns present, seasonal ones nullable. Simple to query, breaks every season.

Rejected: schema migrations every year, historical data comparisons across seasons are ugly.

### Option B — Season-invariant table + JSON game_data column
Invariant fields (team, match, alliance, scout, timestamp, source, confidence) in fixed columns. Season-specific fields stored as JSON in a `game_data` column, validated by Pydantic at the API boundary.

Chosen: schema never changes, Pydantic enforces structure per season, historical data stays queryable.

### Option C — Separate table per season
Full isolation, no schema pressure. Hard to write cross-season queries or unified exports.

Rejected: too much infrastructure overhead for the benefit.

## Decision

Option B. Pydantic models define the shape per season (e.g. `Auto2026`, `Teleop2026`). The backend validates on ingest; the database stores raw JSON. Cross-season invariant fields are always available for aggregate queries without touching game_data.

## Scouting Record Structure (2026 REBUILT)

**Invariant fields:** event_key, match_number, team_number, alliance, alliance_position, scout_name, timestamp, source (human/cv_pipeline/tba_official), confidence, season

**Auto (20s):**
- mobility (bool) — left starting zone
- fuel_scored (int) — fuel in hub during auto, 1pt each
- level1_climb (bool) — tower Level 1, 15pts, max 2 robots

**Teleop (2:20):**
- fuel_scored (int) — fuel in active hub, 1pt each
- played_defense (bool)
- was_disabled (bool)

**Endgame:**
- climb_result: none | level2 (20pts) | level3 (30pts) | failed

**Notes:** free-text observations

## Offline Queue

Scouts are offline-first. The form queues records in localStorage and flushes when the device reaches the backend. The queue stores the full record + a local UUID + synced flag. Sync conflicts (same match+team submitted twice) are flagged at ingest, not silently overwritten.

## Consequences

- Each new season needs a new Pydantic model (small, explicit, auditable)
- JSON game_data is opaque to SQL — aggregate stats require the application layer
- Cache aggregations at read time; don't compute from raw JSON on every request
