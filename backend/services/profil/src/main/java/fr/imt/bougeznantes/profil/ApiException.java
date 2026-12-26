package fr.imt.bougeznantes.profil;

import org.springframework.graphql.execution.ErrorType;

/** Erreur métier, renvoyée au client avec son code (cf. GraphQlErrors). */
class ApiException extends RuntimeException {

    final ErrorType type;
    final String code;

    ApiException(ErrorType type, String code, String message) {
        super(message);
        this.type = type;
        this.code = code;
    }
}
