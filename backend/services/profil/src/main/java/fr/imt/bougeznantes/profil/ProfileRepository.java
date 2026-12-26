package fr.imt.bougeznantes.profil;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/** Accès aux données. Provisoire : en mémoire, donc perdu au redémarrage ; à remplacer par PostgreSQL. */
@Repository
class ProfileRepository {

    private final ProfileDefaults defaults;
    private final Map<String, Profile> profiles = new ConcurrentHashMap<>();

    ProfileRepository(JsonMapper json) throws IOException {
        try (InputStream in = new ClassPathResource("data/defaults.json").getInputStream()) {
            defaults = json.readValue(in, ProfileDefaults.class);
        }
    }

    ProfileDefaults defaults() {
        return defaults;
    }

    void save(Profile profile) {
        profiles.put(profile.id(), profile);
    }

    Optional<Profile> findById(String id) {
        return Optional.ofNullable(profiles.get(id));
    }
}
