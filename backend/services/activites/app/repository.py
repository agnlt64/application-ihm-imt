"""Accès aux données. Provisoire : données des mocks, à remplacer par PostgreSQL (DATABASE_URL)."""

import json
import re
from pathlib import Path

DATA = Path(__file__).parent / "data"


def _load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def _snake(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


_activities = [{_snake(k): v for k, v in a.items()} for a in _load("activities.json")]
_categories = _load("categories.json")
_wheel_defaults = _load("wheel_defaults.json")


def find_activities() -> list[dict]:
    return _activities


def find_categories() -> list[dict]:
    return _categories


def find_wheel_state(user_id: str) -> dict:
    # Provisoire (Étape 1) : sera remplacé par la lecture MongoDB `wheel_states` à l'Étape 2
    return {
        "wheel": _wheel_defaults["wheel"],
        "spins_left": 3,
        "outing": ["bowling"],
    }
