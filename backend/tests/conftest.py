import os

# Force-set clean env vars before any app module is imported.
os.environ["CORS_ORIGINS"] = '["http://localhost:5173"]'
os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ.setdefault("TBA_API_KEY", "test-key")
