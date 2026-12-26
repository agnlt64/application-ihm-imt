-- Un serveur PostgreSQL, une base et un utilisateur par service.
-- Aucun service ne lit la base d'un autre : il passe par son API.
-- Mots de passe de développement uniquement (la base n'est pas exposée hors de Docker).
CREATE USER trajet PASSWORD 'trajet';
CREATE DATABASE trajet OWNER trajet;
REVOKE CONNECT ON DATABASE trajet FROM PUBLIC;

CREATE USER activites PASSWORD 'activites';
CREATE DATABASE activites OWNER activites;
REVOKE CONNECT ON DATABASE activites FROM PUBLIC;

CREATE USER signalements PASSWORD 'signalements';
CREATE DATABASE signalements OWNER signalements;
REVOKE CONNECT ON DATABASE signalements FROM PUBLIC;

CREATE USER profil PASSWORD 'profil';
CREATE DATABASE profil OWNER profil;
REVOKE CONNECT ON DATABASE profil FROM PUBLIC;
