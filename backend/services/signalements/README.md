# signalements

Signalements des usagers et problèmes du réseau. Java 21, Spring Boot, REST, port 8003.
Contrat : [SPEC.md §4.3](../../SPEC.md). Règles communes : [services/README.md](../README.md).

## Lancer

Avec Docker, depuis `backend/` : `docker compose up --build signalements gateway`

Sans Docker, depuis ce dossier, avec Java 21, Maven et la variable `JWT_SECRET` définie :
`mvn spring-boot:run`

## Tester

`mvn test`. Les tests tournent aussi pendant la construction de l'image : `docker compose build signalements`

## État du squelette

| Endpoint | Accès | Données |
|---|---|---|
| `GET /health` | public | |
| `GET /reports/types` | public | mocks |
| `GET /issues/types` | public | les 9 types ci-dessus |
| `GET /reports/lines` | jeton | mocks, identiques pour tous (`favLines` est ignoré) |

Reste à faire : PostgreSQL dans `ReportRepository` (les variables `SPRING_DATASOURCE_*` sont déjà fournies
par docker-compose, il manque les dépendances JPA et PostgreSQL), `GET /issues`, les écritures de la SPEC,
puis l'appel à `trajet`.
