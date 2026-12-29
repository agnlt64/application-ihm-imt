// Un serveur MongoDB, une base et un utilisateur dédié par microservice.
// Aucun service ne lit la base d'un autre : il passe par son API.
// Mots de passe de développement uniquement (la base n'est pas exposée hors de Docker).
const services = ["trajet", "activites", "signalements", "profil"];

for (const name of services) {
  const serviceDb = db.getSiblingDB(name);
  serviceDb.createUser({
    user: name,
    pwd: name,
    roles: [{ role: "readWrite", db: name }],
  });
}
