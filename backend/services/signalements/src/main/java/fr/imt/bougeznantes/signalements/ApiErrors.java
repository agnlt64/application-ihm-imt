package fr.imt.bougeznantes.signalements;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Format d'erreur commun : {"error": {"code": ..., "message": ...}}. */
@RestControllerAdvice
class ApiErrors {

    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

    record Detail(String code, String message) {}

    record Body(Detail error) {}

    @ExceptionHandler
    ResponseEntity<Body> handle(Exception e) {
        if (e instanceof MethodArgumentTypeMismatchException || e instanceof HttpMessageNotReadableException) {
            return body(HttpStatusCode.valueOf(400), "INVALID_REQUEST", "Requête incorrecte.");
        }
        // Erreurs levées par Spring : route inconnue, méthode non autorisée, paramètre manquant…
        if (e instanceof ErrorResponse r && r.getStatusCode().is4xxClientError()) {
            return r.getStatusCode().value() == 404
                    ? body(r.getStatusCode(), "NOT_FOUND", "Route inconnue.")
                    : body(r.getStatusCode(), "INVALID_REQUEST", "Requête incorrecte.");
        }
        log.error("Erreur inattendue", e);
        return body(HttpStatusCode.valueOf(500), "INTERNAL_ERROR", "Erreur interne.");
    }

    private static ResponseEntity<Body> body(HttpStatusCode status, String code, String message) {
        return ResponseEntity.status(status).body(new Body(new Detail(code, message)));
    }
}
