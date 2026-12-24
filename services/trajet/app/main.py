from fastapi import FastAPI

from app import repository
from app.auth import CurrentUser
from app.errors import install_error_handlers
from app.models import Line, RecentTrip

app = FastAPI(title="trajet", description="Réseau, itinéraires et trajets")
install_error_handlers(app)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "trajet"}


@app.get("/lines")
def lines() -> list[Line]:
    return repository.find_lines()


@app.get("/trips/recent")
def recent_trips(user_id: CurrentUser) -> list[RecentTrip]:
    return repository.find_recent_trips(user_id)
