from typing import Literal
from pydantic import BaseModel, Field


class Position2026(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    # Degrees, 0-360 clockwise from "up" — direction the robot's front
    # (intake) faces. Defaults to 0 for records predating this field.
    rotation: float = Field(default=0, ge=0, lt=360)


class Auto2026(BaseModel):
    mobility: bool = False
    fuel_scored: int = Field(default=0, ge=0)
    level1_climb: bool = False
    starting_position: Position2026 | None = None


class Teleop2026(BaseModel):
    fuel_scored: int = Field(default=0, ge=0)
    played_defense: bool = False
    was_disabled: bool = False


ClimbResult = Literal["none", "level2", "level3", "failed"]


class Endgame2026(BaseModel):
    climb_result: ClimbResult = "none"
