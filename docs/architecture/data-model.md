# Data Model

> This page will be fleshed out as the schema stabilizes.

Core entities:

- **Event** — an FRC event (district event, regional, championship)
- **Team** — an FRC team (identified by team number)
- **Match** — a qualification or playoff match within an event
- **ScoutingRecord** — one scout's observations for one team in one match
- **PitScoutingRecord** — one pit scout's robot capability observations for one team at one event, plus an optional robot photo (ADR-0010)
- **GameData** — flexible key/value store for season-specific game fields
