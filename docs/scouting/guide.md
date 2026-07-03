# Scouting Guide

> Field-side instructions for scouts.

## Roles

- **Scout** — one per robot per match; records observations during the match
- **Pit Scout** — visits team pits to collect robot capability data
- **Lead Scout** — manages scout assignments and reviews data quality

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
