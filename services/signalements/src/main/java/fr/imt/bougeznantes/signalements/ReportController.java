package fr.imt.bougeznantes.signalements;

import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReportController {

    private final ReportRepository reports;

    ReportController(ReportRepository reports) {
        this.reports = reports;
    }

    @GetMapping("/reports/types")
    List<ReportType> types() {
        return reports.findTypes();
    }

    /** Mêmes libellés que /reports/types : tout ce qui est signalable est visible dans Infos. */
    @GetMapping("/issues/types")
    List<String> issueTypes() {
        return reports.findTypes().stream().map(ReportType::label).toList();
    }

    @GetMapping("/reports/lines")
    List<ReportLine> lines(@AuthenticationPrincipal Jwt jwt) {
        return reports.findLines(jwt.getSubject());
    }
}
