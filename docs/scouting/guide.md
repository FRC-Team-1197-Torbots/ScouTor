# Scouting Guide

> Field-side instructions for scouts.

## Roles

- **Scout** — one per robot per match; records observations during the match
- **Pit Scout** — visits team pits to collect robot capability data
- **Lead Scout** — manages scout assignments and reviews data quality

## Registering as a Scout

The first time you use ScouTor, pick **+ Add yourself** from the Scout Name dropdown on either the match or pit scouting form and type your name once. After that, your name is in the list for every scout on the team, on any device, at any event — pick it from the dropdown instead of retyping it. Your device also remembers your last pick, so it's pre-filled next time (still editable, since phones/tablets get handed off between scouts). If the roster can't be reached (no connection), the field falls back to plain typing so you're never blocked from submitting real data — see ADR-0011.

## Filling Out a Match

The scouting form has four tabs, in order:

1. **Pre-Match** — before the match starts. Set the match number, pick your alliance color, then pick the team (the picker is narrowed to just the 6 teams scheduled for that match, then to the 3 on your chosen alliance once picked from TBA's schedule — pick alliance before team). Driver-station position auto-fills from the team you pick, but can be corrected manually. Tap the field diagram to mark where the robot lines up for auto — the map shows only your alliance's half.
2. **Auto** — mobility, scoring, and auto-climb during the autonomous period.
3. **Teleop** — scoring and defense during driver control.
4. **Endgame** — climb/park result at the end of the match.

Phase durations follow the current season's config (`config/games/<year>.json` — source of truth if these ever look wrong). For the 2026 season (REBUILT):

1. **Autonomous** (first 20 seconds) — robot operates without driver input
2. **Teleoperated** (1 minute 50 seconds) — driver controls robot
3. **Endgame** (last 30 seconds) — climb attempts

## Pit Scouting

Visit each team's pit to record robot capability data — drivetrain, weight and dimensions, game piece handling, auto capabilities, and free-text notes — plus a photo of the robot.

1. Pick the team.
2. Tap **Take Robot Photo** — opens the device camera directly on phones/tablets, or a file picker on desktop. The photo is resized and compressed on-device before it's saved.
3. Fill in the capability fields. All are optional except team and scout name — partial data is still useful, don't block on a field you can't answer yet.
4. Enter your name and tap **Save Pit Record**.

Like match scouting, pit records (including the photo) are queued on the device first and sync automatically once it reaches the backend — nothing is lost if the pit is in a dead zone when you save. If records are still pending after you've moved somewhere with a connection, use **Retry now** on the pending banner at the top of the page. Unlike match records, pit records currently have no QR hand-off path to another phone (see ADR-0010) — if a device truly can't reach the backend, its queued pit records (and photos) wait until it can.
