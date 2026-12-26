# Back : règles communes

L'architecture et les contrats sont dans [SPEC.md](../SPEC.md). Ce fichier dit comment travailler dessus.

| Service | Dossier | Techno | Port | Branche |
|---|---|---|---|---|
| trajet | `backend/services/trajet` | Python, FastAPI, REST | 8001 | `service/trajet` |
| activites | `backend/services/activites` | Python, Strawberry, GraphQL | 8002 | `service/activites` |
| signalements | `backend/services/signalements` | Java, Spring Boot, REST | 8003 | `service/signalements` |
| profil | `backend/services/profil` | Java, Spring for GraphQL | 8004 | `service/profil` |

## Lancer

Prérequis : Docker Desktop. Java et Python ne sont utiles que pour développer hors conteneur.

Toutes les commandes se lancent depuis `backend/`.

1. Copier `.env.example` en `.env`.
2. Tout lancer (une fois les services fusionnés) : `docker compose up --build`
3. Sur une branche de service : `docker compose up --build trajet gateway`

L'API est sur `http://localhost:8080/api`, l'état d'un service sur `http://localhost:8080/health/trajet`.

`infra/postgres/init.sql` n'est exécuté qu'à la création de la base. Après l'avoir modifié :
`docker compose down -v` (**efface les données locales**), puis relancer.

## Branches

1. `service/socle` contient ce qui est commun : SPEC, compose, passerelle, règles.
2. Chaque branche `service/<nom>` part de `service/socle` et ne modifie que `backend/services/<nom>/`.
3. Un changement commun (contrat, port, route, variable) se fait dans `service/socle`, puis se fusionne dans les autres branches.
4. Ordre de fusion dans `master` : le socle, puis les services dans n'importe quel ordre.

## Ce que chaque service respecte

- **Santé** : `GET /health` répond `{"status":"ok","service":"<nom>"}` sans authentification.
- **Données** : un service ne lit jamais la base d'un autre.
- **Configuration** : par variables d'environnement, jamais de secret dans le code.
- **Tests** : au moins un test par endpoint, dont le cas sans jeton pour les endpoints protégés.
- **README** : comment lancer, tester, et ce qui reste à faire.

### JWT

- Émis uniquement par `profil`, vérifié localement par chaque service.
- Algorithme HS256, secret `JWT_SECRET` (32 caractères minimum).
- Claims obligatoires : `iss` = `profil`, `sub` = identifiant de l'utilisateur (UUID), `exp`.
- Envoyé dans `Authorization: Bearer <jeton>`. Jamais dans une URL ni dans un log.
- L'utilisateur est toujours lu dans `sub`, jamais dans un paramètre de la requête.

| Cas | REST | GraphQL |
|---|---|---|
| Jeton absent, donnée publique | 200 | 200 |
| Jeton absent, donnée protégée | 401 | 200 avec `errors[].extensions.code` = `UNAUTHENTICATED` |
| Jeton invalide ou expiré | 401 | 401 |

### Erreurs

REST, et tout refus avant GraphQL :

```json
{ "error": { "code": "UNAUTHENTICATED", "message": "Jeton absent ou invalide." } }
```

GraphQL : format standard, avec le même code dans `errors[].extensions.code`.
Les codes sont listés dans [SPEC.md](../SPEC.md#7-cas-derreur).
