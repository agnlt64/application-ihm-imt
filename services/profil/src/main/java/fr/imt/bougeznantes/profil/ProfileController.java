package fr.imt.bougeznantes.profil;

import java.util.UUID;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.graphql.execution.ErrorType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Controller;

@Controller
class ProfileController {

    private static final int PSEUDO_MAX = 30;

    private final ProfileRepository profiles;
    private final TokenService tokens;

    ProfileController(ProfileRepository profiles, TokenService tokens) {
        this.profiles = profiles;
        this.tokens = tokens;
    }

    @QueryMapping
    ProfileDefaults defaults() {
        return profiles.defaults();
    }

    @QueryMapping
    Profile me() {
        return profiles.findById(currentUserId())
                .orElseThrow(() -> new ApiException(ErrorType.NOT_FOUND, "PROFILE_NOT_FOUND", "Profil inconnu."));
    }

    @MutationMapping
    AuthPayload createProfile(@Argument String pseudo) {
        // comme le front : un pseudo vide devient « Anonyme »
        String name = pseudo.isBlank() ? "Anonyme" : pseudo.strip();
        if (name.length() > PSEUDO_MAX) {
            throw new ApiException(
                    ErrorType.BAD_REQUEST, "INVALID_REQUEST", "Pseudo limité à " + PSEUDO_MAX + " caractères.");
        }
        ProfileDefaults d = profiles.defaults();
        Profile profile = new Profile(
                UUID.randomUUID().toString(), name, d.favLines(), d.favStops(), d.issueFilters(), d.tripAlerts());
        profiles.save(profile);
        return new AuthPayload(tokens.issue(profile.id()), profile);
    }

    private static String currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return jwt.getSubject();
        }
        throw new ApiException(ErrorType.UNAUTHORIZED, "UNAUTHENTICATED", "Jeton absent.");
    }
}
