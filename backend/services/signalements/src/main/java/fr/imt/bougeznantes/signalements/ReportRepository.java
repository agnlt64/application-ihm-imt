package fr.imt.bougeznantes.signalements;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/** Accès aux données. Provisoire : données des mocks, à remplacer par PostgreSQL. */
@Repository
class ReportRepository {

    private final List<ReportType> types;
    private final List<ReportLine> lines;

    ReportRepository(JsonMapper json) throws IOException {
        types = List.of(load(json, "data/report_types.json", ReportType[].class));
        lines = List.of(load(json, "data/report_lines.json", ReportLine[].class));
    }

    List<ReportType> findTypes() {
        return types;
    }

    /** TODO : trajet en cours et lignes proches (service trajet), favoris (paramètre favLines). */
    List<ReportLine> findLines(String userId) {
        return lines;
    }

    private static <T> T load(JsonMapper json, String path, Class<T> type) throws IOException {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            return json.readValue(in, type);
        }
    }
}
