from pydantic import BaseModel, Field, model_validator


class PitCapabilities2026(BaseModel):
    drivetrain_type: str = ""
    weight_lbs: float = Field(default=0, ge=0)
    length_in: float = Field(default=0, ge=0)
    width_in: float = Field(default=0, ge=0)
    game_piece_handling: str = ""
    auto_capabilities: str = ""
    notes: str = ""
    hopper_capacity: int | None = Field(default=None, ge=1)
    no_hopper: bool = False

    @model_validator(mode="after")
    def _require_hopper_capacity_or_no_hopper(self) -> "PitCapabilities2026":
        if not self.no_hopper and self.hopper_capacity is None:
            raise ValueError(
                "hopper_capacity is required unless no_hopper is set — "
                "a robot either has a hopper with a known capacity, or is marked as having none"
            )
        return self
