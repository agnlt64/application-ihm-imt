# Spécification du back : 4 microservices

Statut : proposition à relire par l'équipe. Rédigée le 24 décembre 2026, rendu fin janvier 2027.

Référence du front : branche `feature/activities-wheel` (elle inclut `feature/carte-interactive`).
Les types cités (`Line`, `Trip`…) sont ceux de `src/api/types.ts` sur cette branche.

## 1. Objectif et décisions

Remplacer les mocks (`front/mocks/api/`) par un vrai back, sans changer les écrans.

| Sujet | Décision | Origine |
|---|---|---|
| Langages et API | 2 services Python (1 REST, 1 GraphQL), 2 services Java (1 REST, 1 GraphQL) | imposé + équipe |
| Données de transport | APIs externes (Naolib GTFS/GTFS-RT, Open Data Nantes, IGN…) avec cache NoSQL et repli sur données simulées | imposé + équipe |
| Identité | Jeton JWT anonyme, sans compte ni mot de passe | équipe |
| Lancement | Docker Compose, un Dockerfile par service | imposé + équipe |
| Tests API | Export Insomnia couvrant les 4 services (REST et GraphQL) | imposé |
| Emplacement | Front dans `front/`, back dans `backend/` (services dans `backend/services/`) | équipe |
| Base | Un serveur MongoDB (NoSQL), une base par service, avec cache (TTL) et données calculées | imposé (NoSQL) + **proposé** |
| Frameworks | FastAPI, Strawberry, Spring Boot, Spring for GraphQL | **proposé** |
| Communication | Appels HTTP synchrones, uniquement vers `trajet` | **proposé, à confirmer** |
| Pannes | Réponse dégradée quand c'est possible (cache ou simulé), sinon erreur claire (§7) | **proposé, à confirmer** |
| Démo | En local avec Docker Compose, pas d'hébergement | **proposé, à confirmer** |

**Hors périmètre** : moteur complet de routage transport en commun (OpenTripPlanner), récupération d'un profil perdu, envoi de notifications,
modération des signalements, file de messages (RabbitMQ, Kafka), Kubernetes.

### Approches écartées

| Approche | Pourquoi non |
|---|---|
| Back dans `src/back` | `src/` est compilé par l'outillage TypeScript du front |
| 5ᵉ service « compteur éco » | Partagerait toutes ses données avec `profil` |
| Un dépôt par service | Quatre dépôts à synchroniser pour 4 personnes et 5 semaines |
| Moteur d'itinéraires complet (OpenTripPlanner) | Trop de travail pour le délai |
| PostgreSQL (base relationnelle) | Écarté : la consigne impose une base NoSQL pour les données, le cache et les données calculées |
| Une instance MongoDB par conteneur | Plus lourd, sans bénéfice visible ici (4 bases isolées sur un même serveur suffisent) |
| Redis en plus de MongoDB | Un second moteur alourdit l'infrastructure ; les index TTL de MongoDB couvrent le cache. Évolution possible |
| JWT signé par clé asymétrique (RS256) | Plus sûr, car seul `profil` pourrait émettre des jetons, mais demande de distribuer une clé publique. Évolution possible |

## 2. Architecture

```mermaid
flowchart LR
    front["Front React"] -->|/api| gw["Passerelle nginx :8080"]

    gw -->|REST| trajet["trajet<br/>Python, FastAPI :8001"]
    gw -->|GraphQL| activites["activites<br/>Python, Strawberry :8002"]
    gw -->|REST| signalements["signalements<br/>Java, Spring Boot :8003"]
    gw -->|GraphQL| profil["profil<br/>Java, Spring for GraphQL :8004"]

    activites -->|"crée les trajets d'une sortie"| trajet
    signalements -->|"trajet en cours, lignes proches"| trajet
    profil -->|"CO₂ d'un trajet"| trajet

    trajet --> dbt[("MongoDB : trajet<br/>données + cache TTL")]
    activites --> dba[("MongoDB : activites<br/>catalogue + roue")]
    signalements --> dbs[("MongoDB : signalements<br/>expiration TTL")]
    profil --> dbp[("MongoDB : profil<br/>profils + stats calculées")]

    trajet -.->|"arrêts, temps réel, vélos, distances"| ext["APIs externes<br/>Naolib, Open Data Nantes, IGN"]
    front -.->|"fond de carte"| tiles["OpenFreeMap"]
```

- `trajet` n'appelle aucun autre service : il n'y a pas de cycle.
- Les quatre bases sont dans un même serveur **MongoDB (NoSQL)**, avec un utilisateur dédié par base.
- La base NoSQL stocke les documents métier, le **cache des APIs externes** (collections avec index TTL) et les **données calculées** (CO₂ économisé, itinéraires enrichis, classements agrégés).
- La passerelle ne fait que router et répondre 503 si un service est arrêté.
- Un service qui appelle `trajet` retransmet le jeton de l'utilisateur.

### Arborescence

```
front/
  src/  mocks/  cypress/
backend/
  services/
    README.md                règles communes
    trajet/  activites/  signalements/  profil/
  gateway/default.conf       routes de /api
  infra/mongo/init.js        création des 4 bases et utilisateurs
  insomnia.json              export Insomnia pour tester les 4 services
  docker-compose.yml
  .env.example
  SPEC.md
```

## 3. Authentification

```mermaid
sequenceDiagram
    participant F as Front
    participant P as profil
    participant S as Autre service
    F->>P: mutation createProfile(pseudo)
    P-->>F: jeton JWT + profil
    Note over F: jeton gardé dans localStorage
    F->>S: requête + Authorization: Bearer
    Note over S: vérifie signature, iss et exp<br/>sans appeler profil
    S-->>F: réponse
```

- Claims : `iss` = `profil`, `sub` = UUID de l'utilisateur, `iat`, `exp` = 180 jours.
- Limite assumée : vider le navigateur fait perdre le profil.
- Si `profil` ne connaît pas `sub` (base réinitialisée), il répond `PROFILE_NOT_FOUND` et le front recrée un profil.
- « Réinitialiser la démo » remet à zéro le profil et la roue, et garde le même jeton.

## 4. Contrats d'API

Les chemins REST sont ceux du front, préfixés par `/api` côté passerelle. 🔒 = jeton obligatoire.

### 4.1 `trajet` (REST, Python)

Responsabilité : réseau, passages, itinéraires, trajets, lieux, et **calcul du CO₂ des trajets**.

| Méthode et chemin | Réponse | Notes |
|---|---|---|
| `GET /lines` | `Line[]` | |
| `GET /stops` | `Stop[]` | Chaque arrêt porte `source` : `naolib` ou `simule` |
| `GET /stops/nearby?lng&lat` | `NearbyLine[]` | Sans position : centre de Nantes |
| `GET /itineraries?from&to&when&mode` | `Itineraries` + `source` | `when` (ISO 8601) et `mode` (`depart`, `arrivee`) sont nouveaux |
| `POST /trips` 🔒 | 201 `Trip` | **Nouveau.** Corps : `{ "itineraryId", "from", "to" }`. Devient le trajet en cours |
| `GET /trips/{id}` 🔒 | `Trip` + `co2SavedGrams` | Trajet de l'utilisateur, ou modèle simulé |
| `GET /trips/current` 🔒 | `{ "id" }` | 404 si aucun trajet |
| `GET /trips/recent` 🔒 | `RecentTrip[]` | |
| `GET /places/saved` 🔒 | `SavedPlace[]` | |
| `GET /places/recent` 🔒 | `Place[]` | Destinations récentes |
| `GET /places/history` 🔒 | `Place[]` | Départs et arrivées recherchés |
| `GET /me/position` | `{ "position" }` | Provisoire : à remplacer par la géolocalisation du navigateur |

Règles :
- Itinéraires simulés : si le couple départ/arrivée est inconnu, le scénario par défaut est renvoyé avec les noms demandés et `source: "simule"`.
- `co2SavedGrams` = max(0, 193 g/km × distance − CO₂ émis). 193 g/km est déjà la valeur utilisée par le front pour la voiture.
- APIs externes et cache NoSQL : import des arrêts et des lignes depuis le GTFS Naolib, sans les horaires théoriques (460 Mo). Les appels externes temps réel ou calculés (passages GTFS-RT gardés 30 s, disponibilités Bicloo/P+R Open Data Nantes, itinéraires/distances IGN) sont mis en cache dans la collection MongoDB `api_cache` via un index TTL.
- `trajet` convertit les identifiants : `T1` ↔ `FR_NAOLIB:Line:1`, `commerce` ↔ `FR_NAOLIB:StopPlace:20`.

### 4.2 `activites` (GraphQL, Python)

Responsabilité : catalogue d'activités, roue, tirages, composition de la sortie.

```graphql
type Query {
  activities(category: String, maxDistanceKm: Float, tags: [String!]): [Activity!]!
  categories: [CategoryStyle!]!
  activityFilters: [String!]!
  config: AppConfig!
  wheelState: WheelState!                # 🔒
}

type Mutation {                          # 🔒 toutes
  setWheel(activityIds: [ID!]!): WheelState!
  spin(eligibleIds: [ID!]): Draw!
  resolveDraw(drawId: ID!, status: DrawStatus!): WheelState!
  setOuting(activityIds: [ID!]!): WheelState!
  setOutingSettings(departure: String, durations: [DurationInput!]): WheelState!
  setActivityPreferences(filters: [String!]!, maxDistanceKm: Float!): WheelState!
  setSearches(searches: [String!]!): WheelState!
  launchOuting: LaunchedOuting!
  resetWheel: WheelState!
}

type WheelState {
  wheel: [ID!]!
  spinsLeft: Int!
  draws: [Draw!]!
  outing: [ID!]!
  outingDeparture: String!
  outingDurations: [Duration!]!
  activityFilters: [String!]!
  maxDistanceKm: Float!
  searches: [String!]!
}

type Draw { id: ID!  activityId: ID!  status: DrawStatus!  at: String! }
type LaunchedOuting { title: String!  tripIds: [ID!]!  co2SavedGrams: Int! }
type Duration { activityId: ID!  minutes: Int! }
input DurationInput { activityId: ID!  minutes: Int! }
enum DrawStatus { PROPOSEE AJOUTEE RELANCEE }
```

`Activity`, `CategoryStyle` et `AppConfig` reprennent les champs du front.

Règles :
- 5 tirages par jour, remis à zéro à 6 h (heure de Paris), comptés par le serveur.
- La roue contient de 2 à 12 activités existantes.
- `launchOuting` crée un trajet par étape dans `trajet` et renvoie leurs identifiants.

### 4.3 `signalements` (REST, Java)

Responsabilité : signalements des usagers et problèmes affichés dans Infos.

| Méthode et chemin | Réponse | Notes |
|---|---|---|
| `GET /issues?favLines=C6,C4` | `IssueGroup[]` | Le front envoie ses favoris |
| `GET /issues/types` | `string[]` | Libellés des 9 types de `/reports/types` |
| `GET /reports/types` | `ReportType[]` | |
| `GET /reports/lines?favLines=C6,C4` 🔒 | `ReportLine[]` | Trajet en cours, à proximité, favoris |
| `POST /reports` 🔒 | 201 `Issue` | **Nouveau.** Corps : `{ "typeId", "line" }` |
| `POST /issues/{id}/confirm` 🔒 | 200 `Issue` | **Nouveau.** Un même usager ne compte qu'une fois |

Règles :
- Un signalement de même type sur la même ligne depuis moins de 2 h rejoint le problème existant ; sinon il en crée un.
- Un problème créé par les usagers expire 2 h après son dernier signalement (suppression automatique via un index TTL MongoDB sur `expiresAt`).
- `/issues/types` couvre désormais les 9 types : aujourd'hui, Affluence, Panne, Propreté et Autre seraient invisibles dans Infos.

### 4.4 `profil` (GraphQL, Java)

Responsabilité : identité, préférences, historique, compteur éco, classement.

```graphql
type Query {
  defaults: ProfileDefaults!             # nouveau visiteur, sans jeton
  me: Profile!                           # 🔒
  stats: UserStats!                      # 🔒
  leaderboard: Leaderboard!              # 🔒
}

type Mutation {
  createProfile(pseudo: String!): AuthPayload!
  updateProfile(input: ProfileInput!): Profile!                                    # 🔒
  addHistory(kind: HistoryKind!, title: String!, sub: String!): HistoryItem!       # 🔒
  validateTrips(tripIds: [ID!]!, kind: HistoryKind!, title: String!): EcoCredit!   # 🔒
  resetProfile: Profile!                                                           # 🔒
}

type AuthPayload { token: String!  profile: Profile! }
type Profile {
  id: ID!
  pseudo: String!
  favLines: [String!]!
  favStops: [String!]!
  issueFilters: [String!]!
  tripAlerts: TripAlerts!
  history(limit: Int = 50): [HistoryItem!]!
}
type ProfileDefaults { pseudo: String!  favLines: [String!]!  favStops: [String!]!  issueFilters: [String!]!  tripAlerts: TripAlerts! }
input ProfileInput { pseudo: String  favLines: [String!]  favStops: [String!]  issueFilters: [String!]  tripAlerts: TripAlertsInput }
type TripAlerts { enabled: Boolean!  leadMinutes: Int!  tripId: ID  stops: [String!] }
input TripAlertsInput { enabled: Boolean!  leadMinutes: Int!  tripId: ID  stops: [String!] }
type HistoryItem { id: ID!  kind: HistoryKind!  title: String!  sub: String!  at: String! }
type EcoCredit { creditedGrams: Int!  stats: UserStats! }
enum HistoryKind { TRAJET SORTIE ACTIVITE SIGNALEMENT }
```

`UserStats` et `Leaderboard` reprennent les champs du front.

Règles :
- **Compteur éco** : `profil` demande `co2SavedGrams` à `trajet`, le front n'envoie jamais de quantité de CO₂. Un trajet n'est crédité qu'une fois.
- Rang : seuils en kg, à ajuster par l'équipe. Bronze II 0, Bronze I 40, Argent II 80, Argent I 110, Or II 140, Or I 170, Platine II 200, Platine I 240, Diamant 300.
- Classement : CO₂ crédité pendant le mois, les 6 premiers puis l'utilisateur et son voisin. Des profils fictifs remplissent la base.
- `HistoryItem.at` est une date ISO ; « Aujourd'hui » et « Hier » sont calculés par le front.

### 4.5 Exemple : choisir un trajet

```mermaid
sequenceDiagram
    participant F as Front
    participant T as trajet
    participant P as profil
    F->>T: GET /itineraries?to=IMT Atlantique
    T-->>F: c6, t2-75, t1-c6
    F->>T: POST /trips { itineraryId: "c6" }
    T-->>F: 201 Trip (id)
    F->>P: validateTrips([id], TRAJET, titre)
    P->>T: GET /trips/{id}
    T-->>P: co2SavedGrams
    P-->>F: CO₂ crédité + nouvelles stats
```

Le CO₂ est crédité au choix du trajet, comme le front le fait déjà pour les activités. Détecter que le trajet a vraiment été fait est hors périmètre.

## 5. Modèles de données (NoSQL — MongoDB)

Chaque service possède sa propre base MongoDB. `userId` est le `sub` du JWT (pas de référence croisée entre bases). Les collections marquées *(cache TTL)* exploitent un index TTL MongoDB (`expireAfterSeconds: 0` sur `expiresAt`) pour purger automatiquement les entrées périmées.

| Service | Collection | Champs principaux et index |
|---|---|---|
| trajet | `lines` | `_id` (`code`), `mode`, `color`, `name`, `naolibId` |
| | `stops` | `_id`, `name`, `location` (GeoJSON Point, index `2dsphere`), `naolibId`, `lines` (`[{ lineCode, direction, simulatedTimes }]`) |
| | `itineraries` | `_id`, `fromName`, `toName`, `duration`, `co2Grams`, `distanceKm`, `steps`, `geometry`, `source`, `computedAt` |
| | `trips` | `_id`, `userId`, `itineraryId`, `fromName`, `toName`, `co2SavedGrams` *(calculé)*, `createdAt` (index `{ userId, createdAt }`) |
| | `saved_places` | `_id`, `userId`, `kind`, `label`, `address` |
| | `place_searches` | `_id`, `userId`, `title`, `sub`, `searchedAt` |
| | `api_cache` *(cache TTL)* | `_id` (clé de requête : ex. `naolib:gtfs-rt`, `bicloo:stations`, `ign:route:...`), `source`, `payload`, `fetchedAt`, `expiresAt` (index TTL : 30 s GTFS-RT, 2–5 min temps réel, 24 h routage/géocodage) |
| activites | `categories` | `_id` (`name`), `fg`, `bg` |
| | `activities` | `_id`, `category`, `name`, `address`, `location` (GeoJSON Point), `tags`, autres champs du front |
| | `wheel_states` | `_id` (`userId`), `wheel`, `outing`, `outingDeparture`, `outingDurations`, `spinsUsed`, `spinsDay`, `activityFilters`, `maxDistanceKm`, `searches`, `draws` (`[{ id, activityId, status, at }]`) |
| | `external_cache` *(cache TTL, optionnel)* | `_id` (ex. `meteo:nantes`, `nantes:events`), `payload`, `fetchedAt`, `expiresAt` |
| signalements | `report_types` | `_id`, `label` |
| | `issues` | `_id`, `line`, `typeId`, `title`, `summary`, `cause`, `info`, `reporters` (`[userId]` pour l'unicité), `reportCount`, `createdAt`, `updatedAt`, `expiresAt` (index TTL 2 h après le dernier signalement) |
| | `traffic_cache` *(cache TTL, optionnel)* | `_id` (ex. `nantes:info-trafic`), `payload`, `fetchedAt`, `expiresAt` |
| profil | `users` | `_id` (`userId`), `pseudo`, `favLines`, `favStops`, `issueFilters`, `tripAlerts` (objet embarqué), `createdAt` |
| | `history_items` | `_id`, `userId`, `kind`, `title`, `sub`, `at` (index `{ userId, at }`) |
| | `eco_credits` | `_id` (`tripId`, unicité du crédit par trajet), `userId`, `grams` *(calculé)*, `month` (`YYYY-MM`), `createdAt` |
| | `leaderboard_cache` *(données calculées + TTL)* | `_id` (`YYYY-MM`), `topUsers`, `computedAt`, `expiresAt` (agrégation mensuelle mise en cache) |

Le trajet en cours est le dernier document `trips` de l'utilisateur. Les compteurs, rangs et classements sont calculés par agrégation MongoDB depuis `eco_credits` (et mis en cache dans `leaderboard_cache`).

## 6. Ce qui change dans le front

À faire après la fusion des branches front, surtout dans `front/src/api/client.ts` et `front/src/store.tsx` :

1. Définir `VITE_API_URL=http://localhost:8080/api` et envoyer le jeton.
2. Ajouter une fonction d'appel GraphQL pour 7 endpoints, sans changer les types renvoyés aux écrans.
3. Appeler `createProfile` au clic sur « Commencer ».
4. Remplacer les écritures du `localStorage` par les appels d'écriture ci-dessus.
5. Invalider le cache de `useQuery` après une écriture : il garde aujourd'hui chaque réponse pendant toute la session.
6. Adapter `front/cypress/support/commands.ts`, qui ne simule que des requêtes GET.

## 7. Cas d'erreur

Format : voir [services/README.md](services/README.md#erreurs).

| Code | HTTP en REST | Cas |
|---|---|---|
| `UNAUTHENTICATED` | 401 | Jeton absent, invalide ou expiré |
| `INVALID_REQUEST` | 400 | Paramètre manquant ou incorrect |
| `NOT_FOUND` | 404 | Ressource ou route inconnue, ou trajet d'un autre utilisateur |
| `PROFILE_NOT_FOUND` | GraphQL | Jeton valide mais profil inconnu |
| `NO_SPINS_LEFT` | GraphQL | Plus de tirage aujourd'hui |
| `TRAJET_UNAVAILABLE` | 503 | `trajet` ne répond pas et aucune réponse dégradée n'est possible |
| `SERVICE_UNAVAILABLE` | 503 | Renvoyé par la passerelle : service arrêté |
| `INTERNAL_ERROR` | 500 | Erreur inattendue, sans détail technique dans la réponse |

Appels entre services : délai maximal de 2 s, pas de nouvel essai automatique.

| Panne | Comportement |
|---|---|
| APIs externes (Naolib, IGN…) | Dernière réponse en cache NoSQL si présente, sinon données simulées avec `source: "simule"` |
| `trajet`, vu par `signalements` | `/reports/lines` ne renvoie que les favoris |
| `trajet`, vu par `activites` | Catalogue et roue fonctionnent ; `launchOuting` renvoie `TRAJET_UNAVAILABLE` |
| `trajet`, vu par `profil` | `validateTrips` renvoie `TRAJET_UNAVAILABLE`, rien n'est crédité ; le front peut réessayer sans double crédit |
| `profil` | Les autres services continuent, car ils vérifient le jeton seuls |

## 8. Ordre de développement

Une personne par service. Celle de `trajet` ne prend pas l'infrastructure, son service étant le plus gros.

| Étape | Période | Contenu |
|---|---|---|
| 0 | fin décembre | Socle et squelettes ; fusion des deux branches front |
| 1 | 4 au 10 janvier | Bases MongoDB (collections + index TTL), données des mocks, tous les endpoints de lecture |
| 2 | 11 au 17 janvier | Écritures : profil, trajet choisi, roue, signalement ; appels entre services |
| 3 | 18 au 24 janvier | Branchement du front ; APIs externes (Naolib temps réel, Open Data Nantes, IGN…) et cache NoSQL dans `trajet` |
| 4 | 25 janvier au rendu | Pannes, tests de bout en bout, export Insomnia, démo. Aucune nouvelle fonction |

Dans l'étape 2, `POST /trips` et `createProfile` passent en premier : les autres en dépendent.
L'utilisation d'APIs externes étant une contrainte du sujet, conserver au minimum un appel réel (ex. Naolib / Open Data Nantes) avec cache NoSQL et repli simulé en cas de panne.

## 9. Couverture : endpoint du front → service

22 endpoints appelés par `src/api/client.ts` sur `feature/activities-wheel`. `master` en a 20 : les mêmes, sans `/me/position` ni `/trips/{id}`.

| # | Endpoint du front | Service | Accès côté back |
|---|---|---|---|
| 1 | `/lines` | trajet | REST, même chemin |
| 2 | `/stops` | trajet | REST, même chemin |
| 3 | `/stops/nearby` | trajet | REST, même chemin |
| 4 | `/itineraries` | trajet | REST, même chemin |
| 5 | `/trips/{id}` | trajet | REST, même chemin |
| 6 | `/trips/current` | trajet | REST, même chemin |
| 7 | `/trips/recent` | trajet | REST, même chemin |
| 8 | `/places/saved` | trajet | REST, même chemin |
| 9 | `/places/recent` | trajet | REST, même chemin |
| 10 | `/places/history` | trajet | REST, même chemin |
| 11 | `/me/position` | trajet | REST, même chemin |
| 12 | `/activities` | activites | GraphQL `activities` |
| 13 | `/activities/categories` | activites | GraphQL `categories` |
| 14 | `/activities/filters` | activites | GraphQL `activityFilters` |
| 15 | `/config` | activites | GraphQL `config` |
| 16 | `/issues` | signalements | REST, même chemin |
| 17 | `/issues/types` | signalements | REST, même chemin |
| 18 | `/reports/types` | signalements | REST, même chemin |
| 19 | `/reports/lines` | signalements | REST, même chemin |
| 20 | `/me/stats` | profil | GraphQL `stats` |
| 21 | `/leaderboard` | profil | GraphQL `leaderboard` |
| 22 | `/me/defaults` | profil | GraphQL `defaults` puis `me` |

Total : trajet 11, activites 4, signalements 4, profil 3.

`/me/defaults` a un seul propriétaire, `profil`, mais ses champs de roue et d'activités (`wheel`, `spinsLeft`, `draws`, `sortie`, `activitySearches`, `activityFilters`, `maxDistance`) déménagent dans `wheelState` (`activites`).
