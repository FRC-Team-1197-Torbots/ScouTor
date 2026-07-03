from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import Base, engine
from app.models import (  # noqa: F401 — registers tables with Base.metadata
    alliance_simulation,
    match_strategy_plan,
    pit_scouting_record,
    scout,
    scouting_record,
)
from app.routers import alliance_sim, events, match_strategy, matches, pit_scouting, scouting, scouts, teams

app = FastAPI(
    title="ScouTor API",
    description="FRC scouting system backend",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(events.router, prefix="/api")
app.include_router(scouting.router, prefix="/api")
app.include_router(pit_scouting.router, prefix="/api")
app.include_router(scouts.router, prefix="/api")
app.include_router(teams.router, prefix="/api")
app.include_router(matches.router, prefix="/api")
app.include_router(alliance_sim.router, prefix="/api")
app.include_router(match_strategy.router, prefix="/api")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
