"""Réponses de l'API : mêmes noms de champs que front/src/api/types.ts."""

from typing import Literal

from pydantic import BaseModel, Field


class Line(BaseModel):
    code: str
    mode: Literal["bus", "tram", "velo"]
    color: str
    name: str


class RecentTrip(BaseModel):
    id: str
    # `from` est un mot réservé en Python : l'alias garde le nom attendu par le front
    from_: str = Field(alias="from")
    to: str
    segments: list[str]
    duration: int
