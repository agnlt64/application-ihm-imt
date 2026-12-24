"""Accès aux données. Provisoire : données des mocks, à remplacer par PostgreSQL (DATABASE_URL)."""

from pathlib import Path

from pydantic import TypeAdapter

from app.models import Line, RecentTrip

DATA = Path(__file__).parent / "data"

_lines = TypeAdapter(list[Line]).validate_json((DATA / "lines.json").read_bytes())
_recent_trips = TypeAdapter(list[RecentTrip]).validate_json((DATA / "trips_recent.json").read_bytes())


def find_lines() -> list[Line]:
    return _lines


def find_recent_trips(user_id: str) -> list[RecentTrip]:
    # TODO : filtrer par user_id une fois la table `trip` en place
    return _recent_trips
