from typing import Literal
from pydantic import BaseModel, Field


class Auto2026(BaseModel):
    mobility: bool = False
    fuel_scored: int = Field(default=0, ge=0)
    level1_climb: bool = False


class Teleop2026(BaseModel):
    fuel_scored: int = Field(default=0, ge=0)
    played_defense: bool = False
    was_disabled: bool = False


ClimbResult = Literal["none", "level2", "level3", "failed"]


class Endgame2026(BaseModel):
    climb_result: ClimbResult = "none"
