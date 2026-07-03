# ADR-0007: On-Demand Cross-Check Against Statbotics' Live Simulation

**Date:** 2026-07-02
**Status:** Rejected — not pursued. Kept for reference: the research (scraping feasibility, Statbotics' actual page structure/methodology, the mean-vs-mode finding) may still be useful if this comes up again, but the team decided against building it.

## Problem

ADR-0006's addendum established that our own Monte Carlo projection (`_simulate_final_standings`) can't pull a precomputed result from Statbotics — their "live event simulation" runs client-side, in the visitor's browser, via a Web Worker. There's still real value in occasionally checking our numbers against theirs to catch a modeling bug or a divergence worth understanding — but only on demand, never as part of the normal ranking flow, since getting their numbers requires actually rendering their page.

Verified live, by loading the real page in a headless browser rather than guessing:

- `https://www.statbotics.io/event/{key}` has a "Simulation" tab. Clicking it triggers their Web Worker; the page's own copy states *"The entire event is simulated 1000 times... The simulation happens live, and may take a few seconds to load"* — confirmed empirically at ~20 seconds for a 40-team event, not "a few."
- Their results table columns: **Predicted Rank, Number, Team, EPA, Mean Rank, 5% Rank, Median Rank, 95% Rank, Mean RPs.** "Predicted Rank" is the row order, and it's driven by **mean rank across trials**, not the mode.
- There's a "Simulate from" slider (default position: "Before Schedule Release," i.e., simulating the *entire* event from scratch, not from the current actual state forward). Moving it via a scripted drag or `press("End")` did not reliably reach a "current state" position in testing — this needs real interaction-hardening during implementation, not something to assume works from one attempt.
- The page has 5 `<table>` elements; a naive `table tbody tr` selector picked up the wrong one (an EPA/breakdown table already present in the DOM) rather than the Simulation tab's table. Selectors must target by structure/header text, not table position.

Two real findings this surfaces beyond "is scraping possible":
1. **Statbotics' "most probable rank" is mean-rank-based, not modal.** Our implementation currently reports the mode. For the comparison to mean anything, ours should expose the same statistic they do.
2. **Their default simulation basis is different from ours.** They (by default) simulate the whole event from scratch; we simulate only the remaining matches on top of actual current results. A raw side-by-side diff without accounting for this would look like a modeling disagreement when it's really a different question being asked.

## Options Considered

### Getting Statbotics' numbers at all

**A — Reimplement their algorithm and never check against their actual output.** This is what we already do. Rejected as the answer to *this* request specifically — the whole point is an independent check, and re-deriving their formula isn't independent of anything.

**B — Headless-browser scrape of their live Simulation tab, on demand only.** Chosen (per explicit direction: an in-app "Verify vs Statbotics" trigger, not automatic). Requires a real browser renderer server-side — Playwright + Chromium — since the numbers exist only after their client-side JS runs; there is no faster/lighter path (confirmed no server-side field exists at all, ADR-0006).

### When it runs

**A — Automatically alongside every `generate`/`rankings` call.** Rejected outright — explicitly ruled out ("I don't want it to load every time"), and it shouldn't be automatic anyway: ~20s per call, and hammering a third party's site on every strategist click is inconsiderate to a free community resource ScouTor doesn't operate.

**B — A dedicated, separate, on-demand endpoint/button, with a short result cache so repeated clicks within a few minutes reuse the last scrape instead of re-hitting Statbotics.** Chosen. Same shape as the existing TBA/Statbotics TTL-cache pattern (`_CACHE` + TTL in `services/tba.py`/`services/statbotics.py`), just with a longer TTL (this is a slow, occasional check, not a live data feed) and its own service module so a scraping failure can never affect the main ranking path.

### Aligning "most probable rank" with what we're checking it against

**A — Leave `projected_rank` as the mode.** Rejected — makes the cross-check numbers not directly comparable to what's on screen, for no benefit (mean rank is also the more standard choice for this kind of Monte Carlo output; it uses the whole trial distribution rather than collapsing to one bucket).

**B — Change `_simulate_final_standings` to compute mean rank instead of modal rank for `projected_rank`.** Chosen. `rank_counts` per team already accumulates every trial's rank; switching the reduction from "most frequent key" to "average of all recorded ranks" is a small, contained change with no new data requirements.

### Comparison basis (whole-event vs. remaining-only)

**A — Try to force their slider to "current state" every time, silently.** Rejected as the sole approach — verified in testing that this interaction isn't reliably scriptable in one attempt; treating it as guaranteed would produce a comparison that's silently wrong exactly when the slider drag fails.

**B — Best-effort drive the slider to the latest position; always label which basis was actually achieved in the result.** Chosen. If the slider can be moved and verified (read back its own displayed position/label), compare directly. If not, still show Statbotics' whole-event numbers, but the comparison view says so explicitly ("Statbotics: full-event simulation" vs. "Statbotics: from now" — whichever was actually obtained) rather than presenting a false apples-to-apples diff.

## Decision

B (scrape) + B (on-demand, cached) + B (mean rank) + B (labeled comparison basis).

- **New dependency:** `playwright` (Python) added to `backend/requirements.txt`, plus the Chromium browser binary and its OS-level shared libraries. This is a real, substantial addition — flagging its cost explicitly rather than downplaying it:
  - `backend/Dockerfile` and `Dockerfile.dev` need a `playwright install --with-deps chromium` build step. This meaningfully grows image size (Chromium + deps is on the order of several hundred MB) and build time, on top of the existing `build-essential`/pip install steps.
  - Runs headless (`--no-sandbox`, matching how this was verified in this session's own sandbox) since the container has no display.
- `backend/app/services/statbotics_scrape.py` (new, isolated from `services/statbotics.py`'s API client — a scraper and an API client are different failure domains and shouldn't share a module): `async def scrape_simulation(event_key: str) -> list[ScrapedSimEntry]`, using Playwright's **async** API (not the sync API used for this session's throwaway verification scripts) so it doesn't block FastAPI's event loop for ~20 seconds per call. Own `_CACHE`/TTL (e.g. 15 minutes — long enough that repeated clicks within a strategist's working session don't re-scrape, short enough that a mid-event re-check reflects newer results).
  - Selectors target by header text (`"Predicted Rank"`, `"Mean Rank"`, etc.) to locate the correct table among the page's several, not DOM position.
  - Slider handling: attempt to move it to the latest position and read back the resulting label; record whatever basis was actually achieved (`"before_schedule"` or `"current_state"`) on the result so the frontend can say so honestly.
  - Wrapped in a generous timeout (e.g. 45s) and a try/except that surfaces a clear "Statbotics comparison unavailable right now" failure — this must never take down or slow the primary ranking flow, consistent with the project's "external data supplements; it never replaces" integration principle.
- `backend/app/services/alliance_sim.py` — `_simulate_final_standings`'s `projected_rank` becomes the **mean** rank across trials (rounded for display), not the mode. `rank_counts` accumulation logic is reused; only the final reduction changes.
- `backend/app/routers/alliance_sim.py` — new endpoint, e.g. `POST /api/alliance-sim/{event_key}/verify-statbotics`, entirely separate from `/rankings` and `/generate`. Calling it is the only way this code path ever runs.
- Frontend: a "Verify vs Statbotics" button in the Alliance Sim page (not auto-triggered), showing a loading state for the realistic ~20s wait, then a comparison table (our `projected_rank`/`projected_final_rps` vs. their `Mean Rank`/`Mean RPs`, per team, with the achieved comparison basis labeled) and a clear, non-alarming failure state if the scrape fails or times out.

## Consequences

- This is the first server-side headless-browser dependency in the codebase — a meaningfully heavier and more fragile piece of infrastructure than anything else integrated so far (TBA/Statbotics are typed JSON APIs; this is scraping an unversioned third-party UI). It will break silently if Statbotics changes their frontend's structure, and there's no practical way to detect that in advance — accepted, because the feature is explicitly a manual, occasional sanity check, not something anything else depends on.
- Backend image size and build time grow noticeably from the Chromium install. Worth revisiting if this ever becomes a pain point (e.g., a separate lightweight "scraper" service/image rather than bundling headless Chromium into the main API container) — not needed at today's scale.
- Switching `projected_rank` from modal to mean rank changes the number shown in the main Alliance Sim ranked list, not just the comparison view — a strategist who already looked at the previous (modal) values will see numbers shift slightly. This is a deliberate, one-time correction toward the more standard statistic, not a regression.
- The "comparison basis" label is a real caveat baked into the UI on purpose: this feature can't promise a like-for-like diff every time, and showing a false one would be worse than showing an honest, sometimes-not-perfectly-aligned one.
