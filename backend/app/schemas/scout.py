from pydantic import BaseModel, Field


class ScoutIn(BaseModel):
    name: str = Field(min_length=1)


class ScoutOut(BaseModel):
    id: str
    name: str
