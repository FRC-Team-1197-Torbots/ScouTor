from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class RobotPosition(BaseModel):
    team_number: int = Field(ge=1)
    alliance: Literal["red", "blue"]
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    rotation: float = Field(default=0, ge=0, lt=360)


class MatchStrategyPlanIn(BaseModel):
    event_key: str = Field(min_length=1)
    robot_positions: list[RobotPosition] = []
    notes: str = ""


class MatchStrategyPlanOut(BaseModel):
    match_key: str
    event_key: str
    robot_positions: list[RobotPosition]
    notes: str
    updated_at: datetime | None = None
