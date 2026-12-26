# activites

Catalogue d'activités, roue et sortie. Python, Strawberry (GraphQL) sur FastAPI, port 8002.
Contrat : [SPEC.md §4.2](../../SPEC.md). Règles communes : [services/README.md](../README.md).

## Lancer

Avec Docker, depuis `backend/` : `docker compose up --build activites gateway`

Sans Docker, depuis ce dossier, avec [uv](https://docs.astral.sh/uv/) et la variable `JWT_SECRET` définie :
`uv run uvicorn app.main:app --port 8002 --reload`

Éditeur de requêtes : http://localhost:8002/graphql

```graphql
{ activities(category: "Culture", maxDistanceKm: 4) { id name travel } }
```

## Tester

`uv run pytest`

## État du squelette

| Champ | Accès | Données |
|---|---|---|
| `GET /health` | public | |
| `activities` et ses filtres, `categories` | public | mocks |
| `wheelState` (3 champs sur 9) | jeton | mocks, identiques pour tous |

Reste à faire : PostgreSQL dans `app/repository.py` (`DATABASE_URL` est déjà fourni par docker-compose),
`config`, `activityFilters`, le reste de `wheelState`, les mutations de la SPEC, puis l'appel à `trajet`.
