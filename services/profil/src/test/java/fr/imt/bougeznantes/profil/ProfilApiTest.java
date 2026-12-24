package fr.imt.bougeznantes.profil;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "JWT_SECRET=secret-de-test-0123456789-0123456789")
class ProfilApiTest {

    private static final String CREATE = "mutation ($p: String!) { createProfile(pseudo: $p) { token profile { id pseudo } } }";

    @LocalServerPort
    int port;

    @Autowired
    JsonMapper json;

    @Autowired
    TokenService tokens;

    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void health() throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/health")).build();
        assertThat(http.send(req, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(200);
    }

    @Test
    void lesValeursParDefautSontPubliques() throws Exception {
        JsonNode body = query("{ defaults { pseudo favLines tripAlerts { leadMinutes } } }", Map.of(), null);
        assertThat(body.at("/data/defaults/favLines/0").asString()).isEqualTo("C6");
        assertThat(body.at("/data/defaults/tripAlerts/leadMinutes").asInt()).isEqualTo(2);
    }

    @Test
    void creerUnProfilPuisLeRelire() throws Exception {
        JsonNode created = query(CREATE, Map.of("p", "  Maël  "), null).at("/data/createProfile");
        JsonNode me = query("{ me { id pseudo } }", Map.of(), created.at("/token").asString()).at("/data/me");
        assertThat(me.at("/pseudo").asString()).isEqualTo("Maël");
        assertThat(me.at("/id").asString()).isEqualTo(created.at("/profile/id").asString());
    }

    @Test
    void pseudoVideOuTropLong() throws Exception {
        assertThat(query(CREATE, Map.of("p", " "), null).at("/data/createProfile/profile/pseudo").asString())
                .isEqualTo("Anonyme");
        assertThat(errorCode(query(CREATE, Map.of("p", "x".repeat(31)), null))).isEqualTo("INVALID_REQUEST");
    }

    @Test
    void meSansJeton() throws Exception {
        assertThat(errorCode(query("{ me { id } }", Map.of(), null))).isEqualTo("UNAUTHENTICATED");
    }

    @Test
    void jetonValideMaisProfilInconnu() throws Exception {
        assertThat(errorCode(query("{ me { id } }", Map.of(), tokens.issue("inconnu")))).isEqualTo("PROFILE_NOT_FOUND");
    }

    @Test
    void jetonInvalideRefuseAvantGraphQl() throws Exception {
        HttpResponse<String> res = post("{ defaults { pseudo } }", Map.of(), "n-importe-quoi");
        assertThat(res.statusCode()).isEqualTo(401);
        assertThat(json.readTree(res.body()).at("/error/code").asString()).isEqualTo("UNAUTHENTICATED");
    }

    private static String errorCode(JsonNode body) {
        return body.at("/errors/0/extensions/code").asString();
    }

    private JsonNode query(String query, Map<String, Object> variables, String token) throws Exception {
        HttpResponse<String> res = post(query, variables, token);
        assertThat(res.statusCode()).isEqualTo(200);
        return json.readTree(res.body());
    }

    private HttpResponse<String> post(String query, Map<String, Object> variables, String token) throws Exception {
        String body = json.writeValueAsString(Map.of("query", query, "variables", variables));
        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/graphql"))
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        return http.send(req.build(), HttpResponse.BodyHandlers.ofString());
    }
}
