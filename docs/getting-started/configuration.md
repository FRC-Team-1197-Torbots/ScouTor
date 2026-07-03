# Configuration

All configuration is via environment variables. Copy `.env.example` to `.env` and edit.

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./data/scoutor.db` | SQLAlchemy database URL — lives under `./data/` so it's covered by the `backend_data` volume in `docker-compose.prod.yml` (ADR-0010) |
| `SECRET_KEY` | — | App secret; change in production |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed CORS origins |
| `TBA_API_KEY` | — | [The Blue Alliance](https://www.thebluealliance.com/apidocs) read API key; required for event/team/match sync (ADR-0001) |
| `PIT_PHOTOS_DIR` | `./data/pit_photos` | Directory pit scouting robot photos are stored under (ADR-0010) |
| `VITE_API_URL` | `http://localhost:8000` | Backend URL seen by the browser |
| `VITE_HOME_TEAM` | `1197` | Team number pinned to the top of the event selector for quick access |
