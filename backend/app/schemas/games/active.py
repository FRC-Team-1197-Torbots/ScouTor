from app.schemas.games.y2026 import Auto2026, ClimbResult, Endgame2026, Teleop2026
from app.schemas.games.y2026_pit import PitCapabilities2026
from app.schemas.games.y2026_scoring import (
    EventConfig,
    MATCH_DURATION_SECONDS_2026,
    SCORING_CONFIG_2026,
)

ACTIVE_SEASON = 2026
ActiveAuto = Auto2026
ActiveTeleop = Teleop2026
ActiveEndgame = Endgame2026
ActivePit = PitCapabilities2026
ActiveClimbResult = ClimbResult
ActiveScoringConfig: dict[str, EventConfig] = SCORING_CONFIG_2026
ActiveMatchDurationSeconds: int = MATCH_DURATION_SECONDS_2026
