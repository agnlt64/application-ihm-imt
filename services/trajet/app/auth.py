"""Vérification du JWT émis par le service profil (règles : services/README.md)."""

import os
from typing import Annotated

import jwt
from fastapi import Depends, Header

from app.errors import ApiError

JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET.encode()) < 32:
    raise RuntimeError("JWT_SECRET doit contenir au moins 32 caractères")


def current_user(authorization: Annotated[str | None, Header()] = None) -> str:
    """Identifiant de l'utilisateur (claim `sub`), ou erreur 401."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer":
        raise _unauthenticated()
    try:
        claims = jwt.decode(
            token.strip(),
            JWT_SECRET,
            algorithms=["HS256"],
            issuer="profil",
            options={"require": ["iss", "sub", "exp"]},
        )
    except jwt.InvalidTokenError:
        raise _unauthenticated() from None
    return claims["sub"]


def _unauthenticated() -> ApiError:
    return ApiError(401, "UNAUTHENTICATED", "Jeton absent ou invalide.")


CurrentUser = Annotated[str, Depends(current_user)]
