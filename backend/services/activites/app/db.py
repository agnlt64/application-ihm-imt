"""Connexion MongoDB, création des index (2dsphere + TTL) et seed idempotent."""

import json
import logging
from typing import Any

from pymongo import ASCENDING, GEOSPHERE, MongoClient
from pymongo.database import Database

from app.config import DATA_DIR, get_database_url

log = logging.getLogger(__name__)

_client: MongoClient[dict[str, Any]] | None = None
_db: Database[dict[str, Any]] | None = None


def connect() -> Database[dict[str, Any]]:
    """Ouvre le client MongoDB et vérifie la connectivité sur la base configurée."""
    global _client, _db
    if _db is not None:
        return _db
    url = get_database_url()
    client: MongoClient[dict[str, Any]] = MongoClient(url, serverSelectionTimeoutMS=5000)
    db = client.get_default_database()
    db.command("ping")
    _client = client
    _db = db
    log.info("Connecté à MongoDB (base=%s)", db.name)
    return db


def close() -> None:
    """Ferme proprement le client MongoDB."""
    global _client, _db
    if _client is not None:
        _client.close()
        _client = None
        _db = None


def get_db() -> Database[dict[str, Any]]:
    """Retourne l'instance Database MongoDB active."""
    if _db is None:
        return connect()
    return _db


def init_db() -> None:
    """Crée les index MongoDB et insère les données de référence."""
    db = get_db()

    # Index sur le catalogue d'activités
    activities = db["activities"]
    activities.create_index([("location", GEOSPHERE)], name="idx_activities_location_2dsphere")
    activities.create_index([("category", ASCENDING)], name="idx_activities_category")
    activities.create_index([("distanceKm", ASCENDING)], name="idx_activities_distance")
    activities.create_index([("tags", ASCENDING)], name="idx_activities_tags")
    activities.create_index([("sortOrder", ASCENDING)], name="idx_activities_sort_order")

    # Index TTL sur le cache externe (purge automatique à expiresAt)
    db["external_cache"].create_index(
        [("expiresAt", ASCENDING)],
        expireAfterSeconds=0,
        name="idx_external_cache_ttl",
    )

    _seed_categories(db)
    _seed_activities(db)


def _seed_categories(db: Database[dict[str, Any]]) -> None:
    raw = json.loads((DATA_DIR / "categories.json").read_text(encoding="utf-8"))
    col = db["categories"]
    for idx, item in enumerate(raw):
        doc = {
            "_id": item["name"],
            "fg": item["fg"],
            "bg": item["bg"],
            "sortOrder": idx,
        }
        col.update_one({"_id": doc["_id"]}, {"$setOnInsert": doc}, upsert=True)


def _seed_activities(db: Database[dict[str, Any]]) -> None:
    raw = json.loads((DATA_DIR / "activities.json").read_text(encoding="utf-8"))
    col = db["activities"]
    for idx, item in enumerate(raw):
        lng, lat = item["position"]
        doc = {
            "_id": item["id"],
            "name": item["name"],
            "shortName": item["shortName"],
            "category": item["category"],
            "address": item["address"],
            "distanceKm": float(item["distanceKm"]),
            "travel": item["travel"],
            "icon": item["icon"],
            "tags": list(item["tags"]),
            "description": item.get("description", ""),
            "location": {"type": "Point", "coordinates": [float(lng), float(lat)]},
            "indoor": bool(item.get("indoor", True)),
            "free": bool(item.get("free", False)),
            "priceLabel": item.get("priceLabel", ""),
            "openingHours": item.get("openingHours", ""),
            "durationMinutes": int(item.get("durationMinutes", 90)),
            "co2SavedKg": float(item.get("co2SavedKg", 0.0)),
            "source": "local",
            "sortOrder": idx,
        }
        col.update_one({"_id": doc["_id"]}, {"$setOnInsert": doc}, upsert=True)
