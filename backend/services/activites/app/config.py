"""Configuration du service activites, données statiques et jour logique."""

import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

DATA_DIR = Path(__file__).parent / "data"
PARIS = ZoneInfo("Europe/Paris")

TRAJET_TIMEOUT_SECONDS = 2.0
OPENDATA_TIMEOUT_SECONDS = 3.0
DEFAULT_ORIGIN_LON_LAT: tuple[float, float] = (-1.55829, 47.21473)


def _load_json(name: str) -> Any:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


APP_CONFIG: dict[str, Any] = _load_json("config.json")
ACTIVITY_FILTERS: list[str] = _load_json("filters.json")
WHEEL_DEFAULTS: dict[str, Any] = _load_json("wheel_defaults.json")


def get_database_url() -> str:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL doit être défini (ex. mongodb://activites:activites@db:27017/activites?authSource=activites)")
    return url


def get_trajet_url() -> str:
    return os.environ.get("TRAJET_URL", "http://trajet:8001").rstrip("/")


def get_opendata_base_url() -> str:
    return os.environ.get(
        "OPENDATA_BASE_URL",
        "https://data.nantesmetropole.fr/api/explore/v2.1",
    ).rstrip("/")


def is_opendata_enabled() -> bool:
    return os.environ.get("OPENDATA_ENABLED", "true").strip().lower() in {"1", "true", "yes", "on"}


def get_opendata_cache_ttl() -> int:
    return max(60, int(os.environ.get("OPENDATA_CACHE_TTL_SECONDS", "3600")))


def current_spin_day(now: datetime | None = None) -> str:
    """Jour logique des tirages (bascule à 6 h 00 heure de Paris, format YYYY-MM-DD)."""
    dt = (now or datetime.now(PARIS)).astimezone(PARIS)
    day = dt.date() if dt.hour >= 6 else dt.date() - timedelta(days=1)
    return day.isoformat()
