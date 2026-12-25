"""Format d'erreur commun : {"error": {"code": ..., "message": ...}}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

log = logging.getLogger(__name__)


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def _response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def api_error(_: Request, e: ApiError):
        return _response(e.status, e.code, e.message)

    @app.exception_handler(RequestValidationError)
    def invalid_request(_: Request, e: RequestValidationError):
        fields = ", ".join(str(err["loc"][-1]) for err in e.errors())
        return _response(400, "INVALID_REQUEST", f"Paramètre incorrect : {fields}.")

    @app.exception_handler(HTTPException)
    def http_error(_: Request, e: HTTPException):
        if e.status_code == 404:
            return _response(404, "NOT_FOUND", "Route inconnue.")
        return _response(e.status_code, "INVALID_REQUEST", str(e.detail))

    @app.exception_handler(Exception)
    def unexpected(_: Request, e: Exception):
        log.error("Erreur inattendue", exc_info=e)
        return _response(500, "INTERNAL_ERROR", "Erreur interne.")
