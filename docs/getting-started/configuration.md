# Configuration

All configuration is via environment variables. Copy `.env.example` to `.env` and edit.

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./scoutor.db` | SQLAlchemy database URL |
| `SECRET_KEY` | — | App secret; change in production |
| `CORS_ORIGINS` | `http://localhost:5173` | Allowed CORS origins |
| `VITE_API_URL` | `http://localhost:8000` | Backend URL seen by the browser |
