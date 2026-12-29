"""Schéma GraphQL. Strawberry convertit les noms en camelCase (short_name -> shortName)."""

from enum import Enum

import strawberry

from app import repository
from app.auth import Context
from app.config import ACTIVITY_FILTERS, APP_CONFIG
from app.errors import SafeSchema

Info = strawberry.Info[Context, None]


@strawberry.enum
class DrawStatus(Enum):
    PROPOSEE = "PROPOSEE"
    AJOUTEE = "AJOUTEE"
    RELANCEE = "RELANCEE"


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
class TripAlertsConfig:
    lead_minutes: list[int]


@strawberry.type
class WheelLimitsConfig:
    min: int
    max: int


@strawberry.type
class ActivityDistanceConfig:
    min: float
    max: float
    step: float


@strawberry.type
class FirstLegConfig:
    line: str
    minutes: int


@strawberry.type
class CategoryDuration:
    category: str
    minutes: int


@strawberry.type
class OutingConfig:
    departure: str
    start: str
    first_leg: FirstLegConfig
    walk_between_minutes: int
    gap_minutes: int
    return_minutes: int
    default_duration_minutes: int
    duration_by_category: list[CategoryDuration]
    co2_per_trip_kg: float


@strawberry.type
class AppConfig:
    daily_spins: int
    trip_alerts: TripAlertsConfig
    wheel: WheelLimitsConfig
    activity_distance: ActivityDistanceConfig
    outing: OutingConfig


@strawberry.type
class Draw:
    id: strawberry.ID
    activity_id: strawberry.ID
    status: DrawStatus
    at: str


@strawberry.type
class Duration:
    activity_id: strawberry.ID
    minutes: int


@strawberry.type
class WheelState:
    wheel: list[strawberry.ID]
    spins_left: int
    draws: list[Draw]
    outing: list[strawberry.ID]
    outing_departure: str
    outing_durations: list[Duration]
    activity_filters: list[str]
    max_distance_km: float
    searches: list[str]


def _build_app_config() -> AppConfig:
    outing = APP_CONFIG["outing"]
    return AppConfig(
        daily_spins=int(APP_CONFIG["dailySpins"]),
        trip_alerts=TripAlertsConfig(lead_minutes=list(APP_CONFIG["tripAlerts"]["leadMinutes"])),
        wheel=WheelLimitsConfig(min=int(APP_CONFIG["wheel"]["min"]), max=int(APP_CONFIG["wheel"]["max"])),
        activity_distance=ActivityDistanceConfig(
            min=float(APP_CONFIG["activityDistance"]["min"]),
            max=float(APP_CONFIG["activityDistance"]["max"]),
            step=float(APP_CONFIG["activityDistance"]["step"]),
        ),
        outing=OutingConfig(
            departure=str(outing["departure"]),
            start=str(outing["start"]),
            first_leg=FirstLegConfig(
                line=str(outing["firstLeg"]["line"]),
                minutes=int(outing["firstLeg"]["minutes"]),
            ),
            walk_between_minutes=int(outing["walkBetweenMinutes"]),
            gap_minutes=int(outing["gapMinutes"]),
            return_minutes=int(outing["returnMinutes"]),
            default_duration_minutes=int(outing["defaultDurationMinutes"]),
            duration_by_category=[
                CategoryDuration(category=k, minutes=int(v))
                for k, v in outing["durationByCategory"].items()
            ],
            co2_per_trip_kg=float(outing["co2PerTripKg"]),
        ),
    )


def _to_wheel_state(data: dict) -> WheelState:
    return WheelState(
        wheel=[strawberry.ID(aid) for aid in data["wheel"]],
        spins_left=data["spins_left"],
        draws=[
            Draw(
                id=strawberry.ID(d["id"]),
                activity_id=strawberry.ID(d["activity_id"]),
                status=DrawStatus(d["status"]),
                at=d["at"],
            )
            for d in data["draws"]
        ],
        outing=[strawberry.ID(aid) for aid in data["outing"]],
        outing_departure=data["outing_departure"],
        outing_durations=[
            Duration(activity_id=strawberry.ID(d["activity_id"]), minutes=d["minutes"])
            for d in data["outing_durations"]
        ],
        activity_filters=data["activity_filters"],
        max_distance_km=data["max_distance_km"],
        searches=data["searches"],
    )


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
            for a in repository.find_activities(
                category=category,
                max_distance_km=max_distance_km,
                tags=tags,
            )
        ]

    @strawberry.field
    def categories(self) -> list[CategoryStyle]:
        return [CategoryStyle(**c) for c in repository.find_categories()]

    @strawberry.field
    def activity_filters(self) -> list[str]:
        return list(ACTIVITY_FILTERS)

    @strawberry.field
    def config(self) -> AppConfig:
        return _build_app_config()

    @strawberry.field
    def wheel_state(self, info: Info) -> WheelState:
        """Roue de l'utilisateur connecté (jeton obligatoire)."""
        user_id = info.context.require_user()
        return _to_wheel_state(repository.find_wheel_state(user_id))


schema = SafeSchema(query=Query)
