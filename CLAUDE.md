# ScouTor — Philosophical Guidance for Claude

## What This Project Is

ScouTor is an FRC (FIRST Robotics Competition) scouting system. It exists to help teams collect, analyze, and act on match data during competitions. Every design decision should serve the scout in the stands and the strategist in the pit.

## Core Capabilities

These are the six pillars of ScouTor. Every feature either belongs to one of these or it doesn't belong at all.

| Capability | Who uses it | Description |
|---|---|---|
| **Match Scouting** | Scouts (field-side) | Per-robot data collection during a match — auto, teleop, endgame. Offline-first PWA. |
| **Pit Scouting** | Pit scouts | Robot capability data collected in the pit before or between matches — drivetrain, game piece handling, auto options. |
| **Match Strategy** | Strategist | Pre-match plan builder: role assignments, auto paths, priorities per alliance partner. Shareable read-only output for drive team. |
| **Alliance Selection Simulation** | Strategist | Simulate draft scenarios — pick and ban sequences, projected alliance compositions, outcome modeling. |
| **Alliance Selection Aid** | Strategist | Live tool during the actual selection: ranked pick list, quick team lookup, notes, updated in real time. |
| **Data Analysis / Reporting / Viewing** | Strategist, Analyst | Aggregated stats, team comparisons, trend views, cross-season history, TBA/Statbotics overlays, exportable reports. |

Features that do not serve one of these six are out of scope until all six are solid.

## Core Principles

### Data Integrity Over Convenience
Scouting data is perishable and hard to re-collect. Prefer designs that make it impossible to lose data over designs that are clever or ergonomic. Offline-first beats online-convenient. Explicit saves beat auto-save-that-might-fail.

### Two Different Network Realities
There are two classes of user in this system and they do not share the same environment:

**Scouts (field-side)** — phones and tablets in the stands. Network is unreliable or absent. The scouting form must work with zero connectivity. Data is written to local storage first; synced to the backend opportunistically when a connection exists. A scout should never lose a match's data because WiFi dropped.

**Analysts (pit-side)** — laptop connected to the local hotspot running the server. Network is stable within the local setup. The analyst dashboard can assume a live backend connection and does not need offline-first treatment.

Design implications:
- The scouting form is a PWA with a service worker. Form submissions queue locally and flush when online.
- Never assume the scouting form can reach the API in real time.
- The backend does not need to handle offline sync complexity — that burden belongs to the client queue.
- Sync conflicts (same match submitted twice) must be detectable and resolvable, not silently overwritten.

### Scouts Are Not Engineers
The field-side UI must be operable by a teenager under time pressure in a loud arena. Controls must be large, forgiving, and impossible to misread. Never sacrifice scout UX for developer convenience.

### Native Feel Across All Devices
ScouTor is used on phones in the stands, tablets on the pit table, and laptops at the strategy station. It must feel purpose-built on every surface — not a desktop app squeezed onto a phone, and not a mobile app blown up on a screen.

**Phone (≤ 640px)** — scouts in the stands
- Single-column layout throughout. No horizontal scrolling, ever.
- Touch targets minimum 44×44px (Apple HIG / Android baseline). Bigger for primary actions.
- Full-viewport height for the scouting form; the footer with submit/next stays pinned to the bottom.
- No hover-dependent UI. Every interaction must be reachable by tap alone.
- Font sizes ≥ 16px on inputs to prevent iOS auto-zoom.

**Tablet (641px – 1024px)** — pit scouts and strategists
- Two-column layouts where it adds density without crowding (e.g., match data alongside form, team list beside detail).
- Scouting form stays single-column but can use the horizontal space for wider inputs and larger buttons.
- Navigation bar remains horizontal across the top.

**Desktop / laptop (> 1024px)** — analysts and strategists in the pit
- Multi-column data views: team comparisons, pick list alongside detail panel, match schedule beside scouting queue.
- Wider cards, richer tables, more data visible without scrolling.
- The scouting form is not the primary surface here — the analysis and strategy tools are. Optimize desktop for density and parallel information display.

**Implementation rules:**
- Layout is driven by CSS media queries and fluid units — not JavaScript breakpoint detection.
- Design mobile first: write base styles for phone, then layer up with `@media (min-width: ...)` overrides.
- Never hardcode pixel widths for content areas. Use `max-width` with `width: 100%` and let the viewport decide.
- CSS Grid and Flexbox are the layout tools. Float-based or position-based layout is not acceptable.
- Test every new page or component at 375px, 768px, and 1280px before considering it done.
- A layout that looks fine on desktop but breaks at 375px is a broken layout.

### Speed of Insight
The value of scouting is decisions made in the alliance selection queue. Any feature that doesn't eventually help a drive team make a better pick, ban, or strategy call is low priority. Build the data pipeline before the dashboard polish.

### Historical Data and Year-Over-Year Continuity
ScouTor is not a disposable tool that resets every season. It is a growing institutional asset.

- All scouting data is retained across seasons. Past events and matches must remain queryable.
- The data model must distinguish season-invariant fields (team number, match number, alliance, scout name, timestamp) from season-specific fields (game piece counts, endgame states, auto routes). Season-specific fields are stored in a flexible structure — not hardcoded columns that break every January.
- Features that survive game changes are evergreen and must be built to last: team history, head-to-head records, scout reliability tracking, alliance selection tooling, export, and cross-season comparisons.
- When adding a game-specific feature, explicitly label it as seasonal. When adding a cross-season feature, build it to be game-agnostic.
- Season-specific display/rule values (labels, hint text, point values, phase durations, option lists) belong in a per-season JSON config file (`config/games/<year>.json`), never inlined as literals in component or schema code. Season-specific structural code (types, Pydantic models, the components that render them) lives in a dedicated `games/<year>/` directory, isolated from generic capability files. A single `active` indirection file per side (`config/games/active.ts` on the frontend, `schemas/games/active.py` on the backend) is the only place a specific year is ever named — generic files import through it, never a dated file directly. See ADR-0003.

### External Data Integration
First-party scouting data is valuable but incomplete. It must be enriched and validated against authoritative external sources.

**The Blue Alliance (TBA)** — `thebluealliance.com/apiv3`
- Source of truth for official match results, team metadata, event schedules, and rankings.
- Pull event schedules and team lists from TBA at event start to seed the database — don't make scouts enter team numbers manually.
- After each match, reconcile scouted scores against TBA official scores to flag scout error or missed matches.
- TBA data is cached locally. Do not make live TBA calls on the critical path of the scouting form.

**Statbotics** — `api.statbotics.io`
- Source of EPA (Expected Points Added) and OPR-family statistics computed across all teams globally.
- Use Statbotics EPA as a baseline comparison: our scouted data should correlate with it for well-scouted teams, and diverge meaningfully only when we have observed something Statbotics can't see (robot-specific strengths, defensive tendencies, consistency variance).
- Display Statbotics EPA alongside our own computed metrics in the analyst dashboard. Flag large divergences as data quality signals.

**Nexus** — `frc.nexus`
- Source of real-time pit assignments (team → pit location on the field map) and match queue/timing data.
- Pull pit locations at event start so scouts and pit crews know exactly where to find a team without walking the floor.
- Monitor match queue to surface upcoming match timing in the UI — scouts need to know when to be in position, strategists need to know how much prep time remains before a match.
- Nexus data is best-effort: if it's unavailable, fall back to TBA schedule. Never block core scouting functionality on a Nexus outage.
- Nexus integration lives in `app/services/nexus.py`.

**Integration principles:**
- External data supplements; it never replaces. If any external source is unavailable, the system still works with local scouting data only.
- All external API responses are cached in the local database with a timestamp. Staleness is surfaced to the user, not silently accepted.
- External integrations live in dedicated service modules (`app/services/tba.py`, `app/services/statbotics.py`, `app/services/nexus.py`) — not scattered across routers.

### FRC Domain Awareness
- Matches are short (2:30). Scouting UI must mirror match flow (auto → teleop → endgame).
- Events run 2–3 days. The system must handle ~100 teams × ~12 matches without degrading.
- Alliance selection is chaotic and time-boxed. Export and offline views matter enormously.
- Game rules change every season. The data model must accommodate annual game-specific fields without full rewrites.

## Architecture Guardrails

### Backend (FastAPI)
- Keep endpoints thin — business logic belongs in service modules, not route handlers.
- SQLite is fine for event-local deployments; don't over-engineer for multi-event cloud scale until it's actually needed.
- Pydantic models are the contract between frontend and backend — keep them explicit and versioned.

### Frontend (React + Vite)
- Component state stays local unless it genuinely needs to be global.
- Zustand or Context for shared state — no Redux unless complexity demands it.
- Mobile-first layout. Write base CSS for phones, then widen with `min-width` media queries.
- Every page has three tested states: 375px (phone), 768px (tablet), 1280px (desktop). If it doesn't work at all three, it's not done.
- Use CSS custom properties for spacing, font sizes, and layout values that shift across breakpoints — change one variable, everything adjusts.
- Responsive layout switching (single-column → multi-column) is done in CSS, not with conditional React renders. If the same component renders on both mobile and desktop, CSS decides how it looks — not `useWindowSize`.

### Docker
- Dev and prod containers should behave identically modulo hot-reload.
- No secret values in Dockerfiles or compose files — use `.env` files and document them.

## How Claude Works Here

### Tone
Be factual and direct. No praise, no filler, no "great question." State what is true, what is broken, and what needs to happen. We are here to build a working system, not to feel good about building it.

### Testing
- Tests are not optional. Every non-trivial function gets a unit test.
- Run the relevant test suite before reporting any task complete.
- If a change touches existing tests, run those tests first to confirm the baseline, then after to confirm nothing broke.
- Do not commit code that fails tests.

### Committing
- Commit after completing a meaningful, self-contained change — not after every file edit, and not after an entire feature marathon.
- Each commit should leave the repo in a working state.
- Write commit messages that explain why, not what.

### Big Decisions → ADR First
Before implementing any significant architectural or design decision (new dependency, schema change, API design, infra change), follow this sequence:
1. **ADR** — write an Architecture Decision Record in `docs/adr/` capturing the problem, options considered, and the chosen approach with rationale.
2. **Plan** — break the implementation into concrete steps and agree on the approach.
3. **Execute** — implement according to the plan.

Never skip straight to execution on a decision that is hard to reverse.

### Modularity and Reuse
- Every piece of logic should live in exactly one place. If you write it twice, extract it.
- Functions and components do one thing. If you need "and" to describe what it does, split it.
- Shared utilities go in a dedicated module (`src/utils/`, `app/utils/`) — not inlined in the file that first needed them.
- Reuse before you rebuild. Check what already exists before writing something new.
- No copy-paste code. If you're copying, you're creating a future inconsistency.

### File and Folder Organization
Structure is a communication tool. The layout of files tells the next reader — human or AI — what the system is and how it's divided. Follow these rules:

**General**
- One concern per file. A file that does two unrelated things is two files.
- File names must describe what is inside. `utils.py` is not a name. `match_scoring.py` is.
- No dumping ground directories. `misc/`, `helpers/`, `common/` without further structure are red flags.
- Keep related code close. Files that always change together probably belong in the same directory.

**Backend (`backend/app/`)**
```
app/
  main.py          # FastAPI app init and middleware only
  config.py        # Settings and env vars
  database.py      # DB engine and session
  models/          # SQLAlchemy ORM models, one file per domain entity
  schemas/         # Pydantic request/response schemas, mirroring models/
  routers/         # One router file per resource (teams.py, matches.py, events.py)
  services/        # Business logic, called by routers
  utils/           # Pure helper functions with no framework dependencies
```

**Frontend (`frontend/src/`)**
```
src/
  main.tsx
  App.tsx
  api/             # All fetch/axios calls, one file per backend resource
  components/      # Reusable UI components, no page-level logic
  pages/           # Route-level components, composed from components/
  hooks/           # Custom React hooks
  store/           # Global state (Zustand slices or Context)
  utils/           # Pure helper functions
  types/           # Shared TypeScript types and interfaces
  styles/          # Global CSS; component styles co-located with components
```

**Docs and Decisions**
```
docs/
  adr/             # Architecture Decision Records
  architecture/    # System diagrams and overviews
  getting-started/ # Setup and onboarding
  api/             # API reference
  scouting/        # Field-side user guides
```

If a file doesn't fit cleanly into one of these buckets, that is a signal the structure needs an ADR before the file gets created.

### Performance
Performance is a feature. Slow responses during alliance selection or a lagging scouting form are not acceptable.

**General**
- Measure before optimizing. Don't guess where the bottleneck is — profile it.
- Fix algorithmic complexity first. A fast implementation of a bad algorithm is still slow.
- Lazy-load and paginate anything that grows with match count. Never pull unbounded rows.

**Python / Backend**
- Pure Python loops over numerical data are the last resort, not the first.
- Reach for NumPy vectorized operations before writing an explicit loop. If NumPy isn't enough, reach for Numba `@jit` or `@njit` before rewriting in C.
- Use Numba JIT (`@njit`, `@vectorize`, `@guvectorize`) for hot numerical paths — statistical aggregations, OPR/EPA calculations, ranking algorithms.
- Pandas for tabular scouting data manipulation; avoid `iterrows` — use vectorized methods or `apply` with care.
- SQLAlchemy queries must be explicit about what they load. No `SELECT *` in production paths, no N+1 queries.
- Cache expensive aggregations (OPR, team rankings) and invalidate on new match data, rather than recomputing on every request.

**Frontend**
- No blocking computations on the main thread. Heavy sorting or filtering of match data goes in a `useMemo` or a Web Worker.
- Minimize re-renders. Profile with React DevTools before assuming a component is slow.
- Virtualize long lists (teams, matches). Never render 100+ rows into the DOM unconditionally.

### Strategist Workflow
ScouTor serves two distinct users whose needs must not be conflated:

**Scout** — collects raw observations during a match. Needs a fast, simple, error-resistant form. No analysis, no planning — just data capture.

**Strategist** — consumes aggregated data to build match plans. Needs analysis tools, team comparison views, and a dedicated space to author and distribute match strategy.

The strategist side of the app includes:
- **Match plan builder** — for each upcoming match, the strategist can assign defensive roles, auto paths, endgame sequences, and priority targets per alliance partner. Plans are stored and retrievable during the match.
- **Alliance preview** — side-by-side breakdown of our alliance vs. the opposing alliance using scouted data + TBA + Statbotics EPA.
- **Team deep-dive** — per-team view showing consistency, strengths, weaknesses, and historical performance across current and past seasons.
- **Pick list tool** — ranked and annotated list of teams for alliance selection, editable by the strategist in real time.
- **Match debrief** — post-match notes tied to a specific match, distinct from raw scout data.

Design rules for the strategist view:
- It is a read-heavy, write-light interface. Optimize for fast data retrieval and clear comparison.
- Plans authored by the strategist must be readable by scouts and drive team members without an account — shareable read-only views or printable exports.
- The strategist view assumes a stable network connection (pit-side). It does not need offline-first treatment.
- Never mix the scout data-entry UI with the strategist analysis UI. They are separate pages with separate navigation paths.

### Future: Computer Vision Scouting Pipeline
This is not immediate work, but it must shape current architecture decisions. Do not build things today that will wall it off tomorrow.

**The vision:** A CV pipeline runs on a dedicated high-compute host (GPU workstation or server), watches FRC match VODs posted to YouTube or Twitch, and extracts quantitative scouting data automatically — game piece cycles, scoring events, auto paths, endgame results. This data feeds into the same scouting database as human scouts.

**What this means for current architecture:**
- Scouting records must have a `source` field from day one: `human`, `cv_pipeline`, or `tba_official`. Never assume all data is human-entered.
- The data ingestion layer (the API endpoint that accepts scouting records) must be decoupled from the scout form. The CV pipeline will POST to the same API that the form does — not a separate system.
- Confidence scores belong on scouting records. A human observation has implicit confidence; a CV prediction has a measured one. Design the schema to carry this.
- The CV pipeline is an async, offline process. It does not run during a live event — it processes archived video after the fact. Do not conflate real-time scouting with post-hoc CV analysis in the data model.
- CV results enrich and validate human scouting; they do not replace it. When CV and human data conflict, surface the conflict — don't silently overwrite.

**Compute context:**
- The CV host is a separate machine from the event-local scouting server. It connects to the backend remotely to submit results.
- Model inference (object detection, pose estimation, action recognition) runs entirely on the CV host. The backend is not involved in inference.
- Video retrieval from YouTube/Twitch, frame extraction, and result posting to the API are the CV pipeline's responsibilities. Keep the backend API generic — it receives structured scouting records, not video or frames.

### What Claude Should Do Here
- Prioritize correctness and reliability over elegance.
- Push back on scope creep that doesn't serve competition-day use cases.
- Flag any UI change that might be confusing under pressure.
- Ask about the season's game manual when implementing game-specific scoring logic — don't invent rules.
- Keep the data model flexible for annual game changes.
- Default to simple, boring solutions. FRC competitions are not the place to debug clever abstractions.
