# profil

Identité, préférences, historique, compteur éco et classement. Java 21, Spring for GraphQL, port 8004.
C'est le seul service qui émet des jetons.
Contrat : [SPEC.md §4.4](../../SPEC.md). Règles communes : [services/README.md](../README.md).

## Lancer

Avec Docker, depuis `backend/` : `docker compose up --build profil gateway`

Sans Docker, depuis ce dossier, avec Java 21, Maven et la variable `JWT_SECRET` définie :
`mvn spring-boot:run`

Éditeur de requêtes : http://localhost:8004/graphiql

```graphql
mutation { createProfile(pseudo: "Léa_44") { token profile { id pseudo } } }
```

Pour appeler `me` ou un autre service, envoyer ce jeton dans l'en-tête `Authorization: Bearer <jeton>`.

## Tester

`mvn test`. Les tests tournent aussi pendant la construction de l'image : `docker compose build profil`

## État du squelette

| Champ | Accès | Données |
|---|---|---|
| `GET /health` | public | |
| `defaults` | public | mocks |
| `createProfile` | public | en mémoire, perdu au redémarrage |
| `me` | jeton | en mémoire |

Reste à faire : PostgreSQL dans `ProfileRepository` (les variables `SPRING_DATASOURCE_*` sont déjà fournies
par docker-compose, il manque les dépendances JPA et PostgreSQL), `updateProfile`, l'historique, les
statistiques et le classement, puis `validateTrips` avec l'appel à `trajet`.
