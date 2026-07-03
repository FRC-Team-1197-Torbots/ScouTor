from pydantic import BaseModel, Field


class PitCapabilities2026(BaseModel):
    drivetrain_type: str = ""
    weight_lbs: float = Field(default=0, ge=0)
    length_in: float = Field(default=0, ge=0)
    width_in: float = Field(default=0, ge=0)
    game_piece_handling: str = ""
    auto_capabilities: str = ""
    notes: str = ""
