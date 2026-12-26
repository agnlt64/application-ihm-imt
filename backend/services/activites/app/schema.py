"""Schéma GraphQL. Strawberry convertit les noms en camelCase (short_name -> shortName)."""

import strawberry

from app import repository
from app.auth import Context

Info = strawberry.Info[Context, None]


@strawberry.type
class CategoryStyle:
    name: str
    fg: str
    bg: str


@strawberry.type
class Activity:
    id: strawberry.ID
    name: str
    short_name: str
    category: str
    address: str
    distance_km: float
    travel: str
    icon: str
    tags: list[str]
    description: str
    position: list[float] = strawberry.field(description="[longitude, latitude]")
    indoor: bool
    free: bool
    price_label: str
    opening_hours: str
    duration_minutes: int
    co2_saved_kg: float


@strawberry.type
class WheelState:
    wheel: list[strawberry.ID]
    spins_left: int
    outing: list[strawberry.ID]


@strawberry.type
class Query:
    @strawberry.field
    def activities(
        self,
        category: str | None = None,
        max_distance_km: float | None = None,
        tags: list[str] | None = None,
    ) -> list[Activity]:
        """Filtres combinés : catégorie ET distance ET au moins un des tags."""
        return [
            Activity(**a)
            for a in repository.find_activities()
            if (category is None or a["category"] == category)
            and (max_distance_km is None or a["distance_km"] <= max_distance_km)
            and (not tags or set(tags) & set(a["tags"]))
        ]

    @strawberry.field
    def categories(self) -> list[CategoryStyle]:
        return [CategoryStyle(**c) for c in repository.find_categories()]

    @strawberry.field
    def wheel_state(self, info: Info) -> WheelState:
        """Roue de l'utilisateur connecté (jeton obligatoire)."""
        return WheelState(**repository.find_wheel_state(info.context.require_user()))


schema = strawberry.Schema(query=Query)
