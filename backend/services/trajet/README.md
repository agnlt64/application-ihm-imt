# trajet

Réseau, itinéraires, trajets et lieux. Python, FastAPI, REST, port 8001.
Contrat : [SPEC.md §4.1](../../SPEC.md). Règles communes : [services/README.md](../README.md).

## Lancer

Avec Docker, depuis `backend/` : `docker compose up --build trajet gateway`

Sans Docker, depuis ce dossier, avec [uv](https://docs.astral.sh/uv/) et la variable `JWT_SECRET` définie :
`uv run uvicorn app.main:app --port 8001 --reload`

Documentation interactive : http://localhost:8001/docs

## Tester

`uv run pytest`

## État du squelette

| Endpoint | Accès | Données |
|---|---|---|
| `GET /health` | public | |
| `GET /lines` | public | mocks |
| `GET /trips/recent` | jeton | mocks, identiques pour tous |

Reste à faire : PostgreSQL dans `app/repository.py` (`DATABASE_URL` est déjà fourni par docker-compose),
les autres endpoints de la SPEC, puis Naolib.
