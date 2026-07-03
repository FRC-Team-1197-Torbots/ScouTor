# ADR-0010: Pit Scouting Record Schema, Photo Capture, and Offline Sync

**Date:** 2026-07-03
**Status:** Accepted

## Problem

Pit Scouting is one of the six core capabilities and is currently an unbuilt stub. It needs a record schema (robot capability data, per CLAUDE.md: drivetrain, game piece handling, auto options) and, as the flagship feature, the ability to capture and reliably save a photo of each robot.

Two sub-problems need deciding before writing code:

1. **Schema shape** — pit data is a mix of season-invariant facts (team, event, scout, timestamp) and season-specific capability fields (this year's game pieces, this year's auto options), the same tension ADR-0002 already solved for match scouting.
2. **Photo reliability** — a pit scout's tablet is not guaranteed to reach the pit hotspot at the moment a photo is taken, and a photo, once taken, is expensive to redo (the robot may already be back on the field). It must not be silently lost. But a robot photo is orders of magnitude larger than a match-scouting record, and ADR-0005's QR relay (built for exactly this "device can't reach the backend" problem) was sized and justified around ~1KB text records.

## Options Considered

### Schema

**A — Reuse ADR-0002's pattern exactly:** fixed invariant columns + a `game_data` JSON column validated per-season via the same `active.py` Pydantic indirection already used for `auto`/`teleop`/`endgame`. Chosen — no new pattern to learn, schema survives game changes the same way match scouting already does.

**B — A new flexible key-value schema for pit data.** Rejected — solves a problem that doesn't exist yet; ADR-0002 already settled this question for the codebase.

### Photo storage location

**A — Store the photo as a blob/base64 in the database.** Rejected — CLAUDE.md is explicit that SQLite is for event-local deployments, not to be over-engineered; a growing table of multi-hundred-KB blobs works against that, and `SELECT *` accidents become expensive in a way they aren't today.

**B — Filesystem, path referenced from the DB row.** Chosen. Boring, and consistent with "don't over-engineer for multi-event cloud scale until it's actually needed." Photos are re-encoded server-side (Pillow, new dependency) to a bounded size/format on the way in, so disk growth is predictable.

### Photo sync when the capturing device can't reach the backend

**A — Extend the existing QR relay to carry photo bytes.** Rejected for now. ADR-0005 measured a full text `QueuedRecord` (~1KB) as already needing 4-6 frames at a ~280-byte/frame budget chosen for *reliable phone-camera scanning*, and called that "large, dense, slow-to-scan." A photo, even compressed hard on-device (target ~50-150KB after resize/JPEG compression), is 50-150x that — on the order of 200-500+ animated QR frames. That fails "operable by a teenager under time pressure" outright; it is not a smaller version of the same problem, it's a different problem that would need its own transport (e.g. actual peer-to-peer file transfer), which is out of scope for this feature.

**B — Photo bytes always wait for the capturing device to get a direct connection; local storage guarantees nothing is lost in the meantime.** Chosen. Pit scouting happens physically in/near the pit, next to the hotspot-connected analyst laptop (CLAUDE.md's "Analysts (pit-side)" network reality) — a pit scout's tablet being permanently unable to ever reach that hotspot for the rest of the event is a much rarer failure mode than a field-side scout's phone in the stands. The record's *metadata* (team, capability fields, notes) is small and CAN reuse the QR relay's existing framing/ack protocol exactly as ADR-0005 anticipated ("Extending this pattern to pit scouting later should reuse the same framing/ack protocol") — but that extension is not built in this change (see Consequences).

### Client-side local storage for the queued photo

**A — `localStorage`, like `scoutingQueue.ts`.** Rejected — `localStorage` only holds strings (would mean base64-encoding the photo, ~33% size overhead) and has a small total quota (typically 5-10MB) shared with everything else in the origin; a handful of queued photos could blow through it.

**B — IndexedDB, storing the photo as a native `Blob`.** Chosen. Real quota (typically hundreds of MB+), no base64 tax, no new dependency (native browser API).

## Decision

- **Schema:** `PitScoutingRecord` — invariant columns `id`, `client_id` (client-generated UUID, unique — idempotent resubmission and the lookup key any future relay extension would need), `event_key`, `team_number`, `scout_name`, `timestamp`, `source`, `confidence`, `season`, `photo_filename`, `photo_content_type`, `photo_status` (`pending`/`captured`) + `game_data` JSON holding season-specific capability fields, validated via a new `ActivePit` entry in `schemas/games/active.py` (and the frontend's `config/games/active.ts`), same indirection as `ActiveAuto`/`ActiveTeleop`/`ActiveEndgame`.
  - The 2026 REBUILT `game_data` shape is an intentionally minimal starter (drivetrain type, weight, dimensions, game piece handling notes, auto capability notes, free-text notes) — CLAUDE.md says not to invent season-specific rules without checking the game manual, so the full field checklist is a fast follow, not a blocker for shipping photo capture.
- **Photo processing:** Pillow (new backend dependency) validates the upload is a decodable image, auto-orients from EXIF then strips EXIF (privacy — a scout's phone may embed GPS location), caps the longest dimension at 1600px, re-encodes as JPEG. Stored at `PIT_PHOTOS_DIR/{event_key}/{team_number}/{uuid}.jpg`. Served through `GET /api/pit/records/{id}/photo`, not a raw static mount, so access always goes through a record lookup.
- **Submission:** single atomic `multipart/form-data POST /api/pit/records` (JSON `record` part + optional `photo` file part) — no partial-record state in the common (connected) case. Upserted by `client_id`, so a retried submit is idempotent rather than creating a duplicate row.
- **Offline queue:** `pitScoutingQueue.ts`, IndexedDB-backed, mirrors `scoutingQueue.ts`'s `QueuedRecord` shape (`id`/`createdAt`/`record`/`synced`) plus a `photo: Blob | null`. Submission attempts direct upload opportunistically (same `navigator.onLine`-gated pattern `MatchScoutingForm.tsx` already uses), plus a new `online` event listener and a manual "Sync Pending" affordance to retry anything still queued.

## Consequences

- Photo access always requires a record id round-trip (no CDN-style static URL) — simpler to reason about, marginally more backend load per photo view; acceptable at event scale (~100 teams).
- **QR relay extension for pit records is explicitly not built in this change.** A pit scout whose tablet never once reaches the hotspot for the rest of the event is stuck holding an unsynced record+photo locally, same as ADR-0005's own documented gap (no retry loop existed before this ADR's `online`-listener addition). Follow-up: relay the small metadata JSON via the existing frame/ack protocol keyed on `client_id`, with the photo attached in a separate follow-up upload once that specific device gets direct connectivity — not built now because it's meaningfully more infrastructure than the actual ask (reliable photo capture) requires for the realistic pit-side failure mode.
- `docker-compose.prod.yml` had no persistent volume for the backend at all before this change — meaning the sqlite DB was already wiped on every container recreate. Adding photos on disk would make that strictly worse, so this change also adds a `backend_data` volume covering both the DB file and `PIT_PHOTOS_DIR` (see `docs/getting-started/configuration.md`).
- New dependency: Pillow. Justified — decoding/validating/normalizing arbitrary user-uploaded images by hand is not a place to hand-roll.
- Each new season needs a small `PitCapabilities<year>` Pydantic/TS model, same maintenance cost ADR-0002 already accepted for match scouting.
