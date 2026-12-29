"""Accès aux données MongoDB pour le catalogue d'activités et l'état de la roue."""

from datetime import UTC, datetime
from typing import Any

from pymongo import ASCENDING

from app import db
from app.config import APP_CONFIG, WHEEL_DEFAULTS, current_spin_day


def _activity_from_doc(doc: dict[str, Any]) -> dict[str, Any]:
    coords = doc["location"]["coordinates"]
    return {
        "id": doc["_id"],
        "name": doc["name"],
        "short_name": doc["shortName"],
        "category": doc["category"],
        "address": doc["address"],
        "distance_km": float(doc["distanceKm"]),
        "travel": doc["travel"],
        "icon": doc["icon"],
        "tags": list(doc.get("tags", [])),
        "description": doc.get("description", ""),
        "position": [float(coords[0]), float(coords[1])],
        "indoor": bool(doc.get("indoor", True)),
        "free": bool(doc.get("free", False)),
        "price_label": doc.get("priceLabel", ""),
        "opening_hours": doc.get("openingHours", ""),
        "duration_minutes": int(doc.get("durationMinutes", 90)),
        "co2_saved_kg": float(doc.get("co2SavedKg", 0.0)),
    }


def _wheel_state_from_doc(doc: dict[str, Any]) -> dict[str, Any]:
    daily_spins = int(APP_CONFIG["dailySpins"])
    spins_used = int(doc.get("spinsUsed", 0))
    durations = [
        {"activity_id": activity_id, "minutes": int(minutes)}
        for activity_id, minutes in doc.get("outingDurations", {}).items()
    ]
    draws = [
        {
            "id": d["id"],
            "activity_id": d["activityId"],
            "status": d["status"],
            "at": d["at"],
        }
        for d in doc.get("draws", [])
    ]
    return {
        "wheel": list(doc.get("wheel", [])),
        "spins_left": max(0, daily_spins - spins_used),
        "draws": draws,
        "outing": list(doc.get("outing", [])),
        "outing_departure": str(doc.get("outingDeparture", APP_CONFIG["outing"]["departure"])),
        "outing_durations": durations,
        "activity_filters": list(doc.get("activityFilters", [])),
        "max_distance_km": float(doc.get("maxDistanceKm", WHEEL_DEFAULTS["maxDistanceKm"])),
        "searches": list(doc.get("searches", [])),
    }


def default_wheel_document(user_id: str, today: str) -> dict[str, Any]:
    return {
        "_id": user_id,
        "wheel": list(WHEEL_DEFAULTS["wheel"]),
        "outing": list(WHEEL_DEFAULTS["outing"]),
        "outingDeparture": str(WHEEL_DEFAULTS["outingDeparture"]),
        "outingDurations": dict(WHEEL_DEFAULTS["outingDurations"]),
        "spinsUsed": 0,
        "spinsDay": today,
        "activityFilters": list(WHEEL_DEFAULTS["activityFilters"]),
        "maxDistanceKm": float(WHEEL_DEFAULTS["maxDistanceKm"]),
        "searches": list(WHEEL_DEFAULTS["searches"]),
        "draws": list(WHEEL_DEFAULTS["draws"]),
        "updatedAt": datetime.now(UTC),
    }


def find_activities(
    category: str | None = None,
    max_distance_km: float | None = None,
    tags: list[str] | None = None,
) -> list[dict[str, Any]]:
    query: dict[str, Any] = {}
    if category is not None:
        query["category"] = category
    if max_distance_km is not None:
        query["distanceKm"] = {"$lte": max_distance_km}
    if tags:
        query["tags"] = {"$in": list(tags)}
    cursor = db.get_db()["activities"].find(query).sort([("sortOrder", ASCENDING), ("_id", ASCENDING)])
    return [_activity_from_doc(doc) for doc in cursor]


def find_activities_by_ids(activity_ids: list[str]) -> dict[str, dict[str, Any]]:
    if not activity_ids:
        return {}
    cursor = db.get_db()["activities"].find({"_id": {"$in": list(activity_ids)}})
    return {doc["_id"]: _activity_from_doc(doc) for doc in cursor}


def find_categories() -> list[dict[str, str]]:
    cursor = db.get_db()["categories"].find().sort([("sortOrder", ASCENDING), ("_id", ASCENDING)])
    return [{"name": doc["_id"], "fg": doc["fg"], "bg": doc["bg"]} for doc in cursor]


def ensure_wheel_state(user_id: str, today: str | None = None) -> dict[str, Any]:
    """Crée l'état par défaut s'il n'existe pas et remet à zéro le quota à 6 h (Paris)."""
    day = today or current_spin_day()
    col = db.get_db()["wheel_states"]
    col.update_one(
        {"_id": user_id},
        {"$setOnInsert": default_wheel_document(user_id, day)},
        upsert=True,
    )
    col.update_one(
        {"_id": user_id, "spinsDay": {"$ne": day}},
        {"$set": {"spinsUsed": 0, "spinsDay": day, "updatedAt": datetime.now(UTC)}},
    )
    doc = col.find_one({"_id": user_id})
    assert doc is not None
    return doc


def find_wheel_state(user_id: str, today: str | None = None) -> dict[str, Any]:
    return _wheel_state_from_doc(ensure_wheel_state(user_id, today=today))
