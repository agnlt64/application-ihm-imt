package fr.imt.bougeznantes.profil;

import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        AuthenticationEntryPoint unauthenticated = unauthenticated();
        return http
                // API sans cookie ni session : la protection CSRF n'a pas d'objet
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // /graphql est ouvert aux visiteurs : chaque champ protégé vérifie l’utilisateur.
                        // Un jeton invalide est refusé ici, avant GraphQL.
                        .requestMatchers("/health", "/graphql", "/graphiql").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()).authenticationEntryPoint(unauthenticated))
                .exceptionHandling(e -> e.authenticationEntryPoint(unauthenticated))
                .build();
    }

    /** Réponse 401 au format d'erreur commun. */
    private static AuthenticationEntryPoint unauthenticated() {
        byte[] body = """
                {"error":{"code":"UNAUTHENTICATED","message":"Jeton absent ou invalide."}}"""
                .getBytes(StandardCharsets.UTF_8);
        return (request, response, e) -> {
            response.setStatus(401);
            response.setHeader("WWW-Authenticate", "Bearer");
            response.setContentType("application/json");
            response.getOutputStream().write(body);
        };
    }
}
