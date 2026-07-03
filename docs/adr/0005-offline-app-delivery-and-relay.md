# ADR-0005: Offline App Delivery and Device-to-Device Data Relay

**Date:** 2026-07-02
**Status:** Accepted

## Problem

CLAUDE.md states "the scouting form is a PWA with a service worker" and that scouts must be able to operate with zero connectivity. Neither is actually true today. There are two distinct gaps:

1. **No app is cached anywhere.** There is no service worker, no web app manifest, and no PWA plugin in `frontend/package.json` — `index.html` is a bare shell with no `<link rel="manifest">` or SW registration. Every page load fetches the JS/CSS bundle from the server. A device that has never once reached the backend cannot load the app at all, today, regardless of how good the in-app offline queue is.
2. **A queued record has no path off a device that can't reach the backend.** `frontend/src/utils/scoutingQueue.ts` already buffers scouting records in `localStorage` (season-invariant `QueuedRecord` wrapper: `id`, `createdAt`, `record`, `synced`). But `MatchScoutingForm.tsx` only ever attempts a sync once, optimistically, at submit time, gated on `navigator.onLine`:
   ```ts
   if (navigator.onLine) {
     submitMatchRecord(record).then(() => markSynced(queued.id)).catch(() => {/* will sync later */});
   }
   ```
   `navigator.onLine` reflects "has *some* network interface active," not "can reach our backend" — a phone on cellular data is "online" but still can't reach a server only exposed on the pit hotspot's private IP. There is no retry loop anywhere that re-attempts a pending record when connectivity to the backend actually becomes available, and the comment `/* will sync later */` describes a mechanism that doesn't exist yet.

Both gaps have the same root cause: nothing in this app has ever needed to move bytes to or from a device with zero path to the local hotspot. This ADR covers both, since they're the two moments a scout can get stuck — before the app is installed, and after, while holding data it can't send.

## Options Considered

### App delivery (gap 1)

**A — Build a device-to-device transfer mechanism for the app bundle itself** (QR, Bluetooth, AirDrop/Nearby Share). Rejected. The built JS/CSS/HTML bundle is on the order of 100KB–1MB+; even a single scouting record with a full timeline and notes measures ~1KB and already pushes into large, dense, slow-to-scan QR territory (see gap 2 below) — an app bundle is 100-1000x that. Bluetooth/AirDrop can move the raw bytes, but there's no standard way for a mobile browser to "install" a PWA from a received file — the OS-level "Add to Home Screen" flow is URL-driven, so the receiving device still needs to point a browser at a URL it can reach. This is building custom infrastructure for a problem PWAs already have a standard answer to.

**B — Add a real service worker + web app manifest, and accept that first load needs one moment of genuine connectivity** (venue Wi-Fi, cellular, a teammate's hotspot, or the pit hotspot itself before the device ever leaves range). After that one load, the service worker caches the app shell and it works with zero network indefinitely — the same pattern every offline-capable PWA (including ones with far larger install footprints) already uses. Chosen.

### Data relay (gap 2)

**A — Do nothing beyond current best-effort optimistic sync.** A device that can't reach the backend just holds its queue until it eventually can. Rejected as the sole answer: "eventually" can mean after the event's decision window has closed — the data exists but is functionally lost for the purpose it was collected for, which is exactly what Data Integrity Over Convenience says to avoid.

**B — Single-frame QR per record.** Rejected as the primary mechanism. Measured a realistic full `QueuedRecord` (event/match/team fields, a populated auto/teleop/endgame block, a 7-event timeline, and a one-sentence note) at **1068 bytes** as compact JSON. That size requires one of the largest, densest QR versions to encode in one frame — slow and unreliable to scan with a phone camera under arena lighting — or silently dropping fields (notes, timeline) to fit, which has no reconciliation path today since the backend only exposes a one-shot `POST /api/scouting/match`; a later "fuller" resubmission would look like an ambiguous duplicate, not an enrichment.

**C — Chunked, multi-frame animated QR relay carrying the full, unmodified record, with a return ack QR confirming delivery.** The same pattern used by airgapped hardware-wallet signing flows: the sending device loops through a sequence of small QR frames (each easily scannable, no field dropped — a 1068-byte record needs roughly 4-6 frames at a conservative ~200-300 bytes/frame budget chosen for scan reliability over frame count); the receiving device collects frames by index until it has the full set, reassembles, and POSTs to the existing endpoint. Critically, the receiving device then renders its own short ack QR (record id + server outcome: created or duplicate) which the *original* device scans back — only that positive confirmation triggers `markSynced()` locally. Chosen. No record data is ever dropped, and "synced" only ever means "a server actually confirmed it," matching ADR-0002's stance that sync conflicts must be surfaced, not silently assumed away.

**D — Web Bluetooth for direct device pairing.** Rejected. Web Bluetooth has no support in iOS Safari, and FRC teams run mixed iOS/Android device fleets — a sync mechanism that silently doesn't work on half the team's phones fails "native feel on every device." Camera-based QR scanning, using a pure-JS decoder (e.g. jsQR) rather than the browser-native `BarcodeDetector` API (which has the same iOS gap), works identically on any device with a camera and a browser — no pairing, no platform-specific capability check.

## Decision

B (service worker + manifest) for app delivery, C (chunked QR relay with return ack) for data relay.

**Service worker / manifest:**
- Add `vite-plugin-pwa` (Workbox under the hood) — boring, standard for the Vite ecosystem, avoids hand-rolling cache-invalidation logic. This is a new dependency; flagging it here rather than adding it silently.
- Cache-first strategy for the built app shell (JS/CSS/HTML/icons) only. Runtime API calls (`/api/...`) must stay network-only/network-first — the service worker must never serve a cached API response as if it were current data. Caching a stale team roster or a cached POST response would be a silent correctness bug, not a convenience.
- Manifest needs real app icons and a `theme-color`; none exist in `frontend/public/` today — placeholder/branding work, not architectural, left to implementation.

**QR relay:**
- Two roles, not two apps: **Displayer** (any device with pending records in `scoutingQueue.ts` and no backend path) and **Relay** (any *other* device that currently has one — another scout's phone, the pit laptop, anyone). Either device can be either role; nothing new to install.
- Reuses the existing `QueuedRecord` shape verbatim — no new record schema, no backend schema change. The relay is purely a client-side transport alternative to a direct HTTP connection; `POST /api/scouting/match` doesn't know or care whether the bytes arrived over Wi-Fi or a camera.
- Framing: each record's JSON is chunked into small, fixed-size frames (id + frame index + frame count + payload chunk) rendered as a looping QR sequence; the Relay's scan UI shows live capture progress ("4/6 frames") and reassembles once complete.
- Batching: a Displayer with several pending records queues them into one relay session (each record still separately framed) rather than a full display→scan→ack→scan round trip per record — cuts the number of physical "hold phones up to each other" interactions for a scout who's been stuck offline a while.
- Ack: the Relay only marks anything on the Displayer's side indirectly — it renders a compact ack QR (record ids + server outcome per id) that the Displayer scans back. This is the only event that calls `markSynced()`. No optimistic "assume it worked."

## Consequences

- First real service worker in the repo — needs discipline that its cache scope stays limited to the static app shell; this is a place a well-intentioned cache-everything default would quietly break data freshness.
- The relay mechanism only needs *one* backend-reachable device to exist anywhere at the event, not the Displayer itself — meaningfully lowers the bar versus requiring every single device to eventually reach the hotspot.
- Adds a real UI surface (Displayer's "Sync via QR" flow, Relay's scan-and-confirm flow) that must clear the same "operable by a teenager under time pressure" bar as the rest of the scouting UI — camera-permission failures need forgiving, clear messaging, not a silent dead end.
- Reuses the existing record schema and endpoint entirely — no backend changes beyond, if needed later, an explicit duplicate-detection response shape so the Relay's ack can distinguish "created" from "already existed" (today's `POST /api/scouting/match` doesn't attempt de-duplication at all; that gap is inherited here, not created by it, and would need its own follow-up if it isn't already handled by the time this is built).
- Does not cover pit scouting or any other capability's offline relay — match scouting is the only capability with a queue to relay today. Extending this pattern to pit scouting later should reuse the same framing/ack protocol rather than inventing a second one.
- A device with no working camera, or an event where literally no device anywhere ever reaches the backend, is still an unrecoverable case — accepted; no relay design fixes a total connectivity failure across an entire team's device fleet.
