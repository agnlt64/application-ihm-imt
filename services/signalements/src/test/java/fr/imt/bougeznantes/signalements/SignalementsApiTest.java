package fr.imt.bougeznantes.signalements;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "JWT_SECRET=" + SignalementsApiTest.SECRET)
class SignalementsApiTest {

    static final String SECRET = "secret-de-test-0123456789-0123456789";

    @LocalServerPort
    int port;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void health() throws Exception {
        assertThat(get("/health", null).statusCode()).isEqualTo(200);
    }

    @Test
    void lesTypesSontPublics() throws Exception {
        HttpResponse<String> res = get("/reports/types", null);
        assertThat(res.statusCode()).isEqualTo(200);
        assertThat(res.body()).contains("{\"id\":\"retard\",\"label\":\"Retard\"}");
    }

    @Test
    void toutTypeSignalableEstAffichableDansInfos() throws Exception {
        assertThat(get("/issues/types", null).body()).contains("Affluence", "Panne", "Propreté", "Autre");
    }

    @Test
    void lignesAvecJeton() throws Exception {
        HttpResponse<String> res = get("/reports/lines", token(SECRET, "profil", 60));
        assertThat(res.statusCode()).isEqualTo(200);
        assertThat(res.body()).contains("Votre trajet en cours");
    }

    @Test
    void lignesRefuseesSansJetonValide() throws Exception {
        String[] bad = {
            null,
            "n-importe-quoi",
            token("un-autre-secret-0123456789-0123456789", "profil", 60),
            token(SECRET, "quelqu-un-d-autre", 60),
            token(SECRET, "profil", -3600),
        };
        for (String token : bad) {
            HttpResponse<String> res = get("/reports/lines", token);
            assertThat(res.statusCode()).isEqualTo(401);
            assertThat(res.body()).contains("UNAUTHENTICATED");
        }
    }

    @Test
    void routeInconnue() throws Exception {
        HttpResponse<String> res = get("/inconnue", token(SECRET, "profil", 60));
        assertThat(res.statusCode()).isEqualTo(404);
        assertThat(res.body()).contains("NOT_FOUND");
    }

    private HttpResponse<String> get(String path, String token) throws Exception {
        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        return http.send(req.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String token(String secret, String issuer, long secondsLeft) {
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        Instant expiresAt = Instant.now().plusSeconds(secondsLeft);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject("user-1")
                .issuedAt(expiresAt.minusSeconds(7200))
                .expiresAt(expiresAt)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return NimbusJwtEncoder.withSecretKey(key).algorithm(MacAlgorithm.HS256).build()
                .encode(JwtEncoderParameters.from(header, claims))
                .getTokenValue();
    }
}
