"""Résolveurs GraphQL (Ariadne) et requêtes MongoDB du service activites."""

import re
import secrets
import uuid
from datetime import UTC, datetime
from typing import Any

from graphql import GraphQLResolveInfo
from pymongo import ASCENDING, ReturnDocument

from app import db
from app.auth import token_required
from app.config import ACTIVITY_FILTERS, APP_CONFIG, PARIS, WHEEL_DEFAULTS, current_spin_day
from app.errors import gql_error

_TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
_MIN_DURATION_MINUTES = 15
_MAX_DURATION_MINUTES = 240
_MAX_SEARCHES = 6
_MAX_SEARCH_LENGTH = 100


# --- Helpers MongoDB et formatage ---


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


def _default_wheel_document(user_id: str, today: str) -> dict[str, Any]:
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


def _ensure_wheel_state(user_id: str, today: str | None = None) -> dict[str, Any]:
    """Crée l'état par défaut s'il n'existe pas et remet à zéro le quota à 6 h (Paris)."""
    day = today or current_spin_day()
    col = db.get_db()["wheel_states"]
    col.update_one(
        {"_id": user_id},
        {"$setOnInsert": _default_wheel_document(user_id, day)},
        upsert=True,
    )
    col.update_one(
        {"_id": user_id, "spinsDay": {"$ne": day}},
        {"$set": {"spinsUsed": 0, "spinsDay": day, "updatedAt": datetime.now(UTC)}},
    )
    doc = col.find_one({"_id": user_id})
    assert doc is not None
    return doc


def _validate_unique_existing_activities(activity_ids: list[str]) -> None:
    if len(set(activity_ids)) != len(activity_ids):
        raise gql_error("INVALID_REQUEST", "La liste contient des activités en double.")
    if not activity_ids:
        return
    cursor = db.get_db()["activities"].find({"_id": {"$in": activity_ids}}, {"_id": 1})
    found = {doc["_id"] for doc in cursor}
    missing = [aid for aid in activity_ids if aid not in found]
    if missing:
        raise gql_error("INVALID_REQUEST", f"Activité inconnue : {', '.join(missing)}.")


def _build_app_config() -> dict[str, Any]:
    outing = APP_CONFIG["outing"]
    return {
        "daily_spins": int(APP_CONFIG["dailySpins"]),
        "trip_alerts": {"lead_minutes": list(APP_CONFIG["tripAlerts"]["leadMinutes"])},
        "wheel": {"min": int(APP_CONFIG["wheel"]["min"]), "max": int(APP_CONFIG["wheel"]["max"])},
        "activity_distance": {
            "min": float(APP_CONFIG["activityDistance"]["min"]),
            "max": float(APP_CONFIG["activityDistance"]["max"]),
            "step": float(APP_CONFIG["activityDistance"]["step"]),
        },
        "outing": {
            "departure": str(outing["departure"]),
            "start": str(outing["start"]),
            "first_leg": {
                "line": str(outing["firstLeg"]["line"]),
                "minutes": int(outing["firstLeg"]["minutes"]),
            },
            "walk_between_minutes": int(outing["walkBetweenMinutes"]),
            "gap_minutes": int(outing["gapMinutes"]),
            "return_minutes": int(outing["returnMinutes"]),
            "default_duration_minutes": int(outing["defaultDurationMinutes"]),
            "duration_by_category": [
                {"category": k, "minutes": int(v)}
                for k, v in outing["durationByCategory"].items()
            ],
            "co2_per_trip_kg": float(outing["co2PerTripKg"]),
        },
    }


# --- Queries ---


def activities(
    _,
    info: GraphQLResolveInfo,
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


def categories(_, info: GraphQLResolveInfo) -> list[dict[str, str]]:
    cursor = db.get_db()["categories"].find().sort([("sortOrder", ASCENDING), ("_id", ASCENDING)])
    return [{"name": doc["_id"], "fg": doc["fg"], "bg": doc["bg"]} for doc in cursor]


def activity_filters(_, info: GraphQLResolveInfo) -> list[str]:
    return list(ACTIVITY_FILTERS)


def config(_, info: GraphQLResolveInfo) -> dict[str, Any]:
    return _build_app_config()


@token_required()
def wheel_state(_, info: GraphQLResolveInfo) -> dict[str, Any]:
    return _wheel_state_from_doc(_ensure_wheel_state(info.context.user_id))


# --- Mutations (toutes protégées par JWT) ---


@token_required()
def set_wheel(_, info: GraphQLResolveInfo, activity_ids: list[str]) -> dict[str, Any]:
    user_id = info.context.user_id
    ids = [str(aid) for aid in activity_ids]
    min_wheel = int(APP_CONFIG["wheel"]["min"])
    max_wheel = int(APP_CONFIG["wheel"]["max"])
    if not (min_wheel <= len(ids) <= max_wheel):
        raise gql_error(
            "INVALID_REQUEST",
            f"La roue doit contenir entre {min_wheel} et {max_wheel} activités.",
        )
    _validate_unique_existing_activities(ids)
    _ensure_wheel_state(user_id)
    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id},
        {"$set": {"wheel": ids, "updatedAt": datetime.now(UTC)}},
        return_document=ReturnDocument.AFTER,
    )
    assert updated is not None
    return _wheel_state_from_doc(updated)


@token_required()
def spin(
    _,
    info: GraphQLResolveInfo,
    eligible_ids: list[str] | None = None,
) -> dict[str, Any]:
    user_id = info.context.user_id
    day = current_spin_day()
    daily_spins = int(APP_CONFIG["dailySpins"])
    doc = _ensure_wheel_state(user_id, today=day)

    if int(doc.get("spinsUsed", 0)) >= daily_spins:
        raise gql_error("NO_SPINS_LEFT", "Plus de tirages disponibles aujourd'hui.")

    outing_set = set(doc.get("outing", []))
    candidates = [aid for aid in doc.get("wheel", []) if aid not in outing_set]
    if not candidates:
        raise gql_error("INVALID_REQUEST", "Toutes les activités de la roue sont déjà dans votre sortie.")

    if eligible_ids:
        eligible_set = {str(aid) for aid in eligible_ids}
        filtered = [aid for aid in candidates if aid in eligible_set]
        pool = filtered if filtered else candidates
    else:
        pool = candidates

    picked = secrets.choice(pool)
    new_draw = {
        "id": str(uuid.uuid4()),
        "activityId": picked,
        "status": "PROPOSEE",
        "at": datetime.now(PARIS).isoformat(timespec="seconds"),
    }

    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id, "spinsDay": day, "spinsUsed": {"$lt": daily_spins}},
        {
            "$inc": {"spinsUsed": 1},
            "$push": {"draws": {"$each": [new_draw], "$position": 0, "$slice": 20}},
            "$set": {"updatedAt": datetime.now(UTC)},
        },
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise gql_error("NO_SPINS_LEFT", "Plus de tirages disponibles aujourd'hui.")

    return {
        "id": new_draw["id"],
        "activity_id": new_draw["activityId"],
        "status": new_draw["status"],
        "at": new_draw["at"],
    }


@token_required()
def resolve_draw(_, info: GraphQLResolveInfo, draw_id: str, status: str) -> dict[str, Any]:
    if status == "PROPOSEE":
        raise gql_error("INVALID_REQUEST", "Le statut résolu doit être AJOUTEE ou RELANCEE.")

    user_id = info.context.user_id
    target_id = str(draw_id)
    doc = _ensure_wheel_state(user_id)
    target = next((d for d in doc.get("draws", []) if d["id"] == target_id), None)
    if target is None:
        raise gql_error("NOT_FOUND", "Tirage introuvable.")
    if target["status"] != "PROPOSEE" and target["status"] != status:
        raise gql_error("INVALID_REQUEST", "Ce tirage a déjà été résolu.")

    update_ops: dict[str, Any] = {
        "$set": {
            "draws.$.status": status,
            "updatedAt": datetime.now(UTC),
        }
    }
    if status == "AJOUTEE":
        update_ops["$addToSet"] = {"outing": target["activityId"]}

    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id, "draws.id": target_id},
        update_ops,
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise gql_error("NOT_FOUND", "Tirage introuvable.")
    return _wheel_state_from_doc(updated)


@token_required()
def set_outing(_, info: GraphQLResolveInfo, activity_ids: list[str]) -> dict[str, Any]:
    user_id = info.context.user_id
    ids = [str(aid) for aid in activity_ids]
    _validate_unique_existing_activities(ids)
    _ensure_wheel_state(user_id)
    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id},
        {"$set": {"outing": ids, "updatedAt": datetime.now(UTC)}},
        return_document=ReturnDocument.AFTER,
    )
    assert updated is not None
    return _wheel_state_from_doc(updated)


@token_required()
def set_outing_settings(
    _,
    info: GraphQLResolveInfo,
    departure: str | None = None,
    durations: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    user_id = info.context.user_id
    if departure is not None and not _TIME_RE.match(departure):
        raise gql_error("INVALID_REQUEST", "L'heure de départ doit être au format HH:MM.")

    changes: dict[str, Any] = {}
    if departure is not None:
        changes["outingDeparture"] = departure

    if durations is not None:
        ids = [str(d["activity_id"]) for d in durations]
        _validate_unique_existing_activities(ids)
        duration_map: dict[str, int] = {}
        for d in durations:
            minutes = int(d["minutes"])
            if not (_MIN_DURATION_MINUTES <= minutes <= _MAX_DURATION_MINUTES):
                raise gql_error(
                    "INVALID_REQUEST",
                    f"La durée doit être comprise entre {_MIN_DURATION_MINUTES} et {_MAX_DURATION_MINUTES} minutes.",
                )
            duration_map[str(d["activity_id"])] = minutes
        changes["outingDurations"] = duration_map

    doc = _ensure_wheel_state(user_id)
    if not changes:
        return _wheel_state_from_doc(doc)

    changes["updatedAt"] = datetime.now(UTC)
    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id},
        {"$set": changes},
        return_document=ReturnDocument.AFTER,
    )
    assert updated is not None
    return _wheel_state_from_doc(updated)


@token_required()
def set_activity_preferences(
    _,
    info: GraphQLResolveInfo,
    filters: list[str],
    max_distance_km: float,
) -> dict[str, Any]:
    user_id = info.context.user_id
    dist = APP_CONFIG["activityDistance"]
    min_d, max_d = float(dist["min"]), float(dist["max"])
    if not (min_d <= max_distance_km <= max_d):
        raise gql_error(
            "INVALID_REQUEST",
            f"La distance maximale doit être comprise entre {min_d} et {max_d} km.",
        )
    allowed = set(ACTIVITY_FILTERS)
    unknown = [f for f in filters if f not in allowed]
    if unknown:
        raise gql_error("INVALID_REQUEST", f"Filtre inconnu : {', '.join(unknown)}.")
    deduped = list(dict.fromkeys(filters))

    _ensure_wheel_state(user_id)
    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id},
        {
            "$set": {
                "activityFilters": deduped,
                "maxDistanceKm": float(max_distance_km),
                "updatedAt": datetime.now(UTC),
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    assert updated is not None
    return _wheel_state_from_doc(updated)


@token_required()
def set_searches(_, info: GraphQLResolveInfo, searches: list[str]) -> dict[str, Any]:
    user_id = info.context.user_id
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in searches:
        text = raw.strip()
        if not text:
            continue
        if len(text) > _MAX_SEARCH_LENGTH:
            text = text[:_MAX_SEARCH_LENGTH]
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text)
        if len(cleaned) >= _MAX_SEARCHES:
            break

    _ensure_wheel_state(user_id)
    updated = db.get_db()["wheel_states"].find_one_and_update(
        {"_id": user_id},
        {"$set": {"searches": cleaned, "updatedAt": datetime.now(UTC)}},
        return_document=ReturnDocument.AFTER,
    )
    assert updated is not None
    return _wheel_state_from_doc(updated)


@token_required()
def reset_wheel(_, info: GraphQLResolveInfo) -> dict[str, Any]:
    user_id = info.context.user_id
    day = current_spin_day()
    fresh = _default_wheel_document(user_id, day)
    db.get_db()["wheel_states"].replace_one({"_id": user_id}, fresh, upsert=True)
    return _wheel_state_from_doc(fresh)


# --- Field resolvers (champs contenant des chiffres en camelCase) ---


def resolve_activity_co2(activity: dict[str, Any], info: GraphQLResolveInfo) -> float:
    return float(activity["co2_saved_kg"])


def resolve_outing_co2(outing: dict[str, Any], info: GraphQLResolveInfo) -> float:
    return float(outing["co2_per_trip_kg"])
