"""Vérification du JWT émis par le service profil (règles : services/README.md)."""

import os
from functools import wraps
from typing import Annotated

import jwt
from fastapi import Header

from app.errors import ApiError, gql_error

JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET.encode()) < 32:
    raise RuntimeError("JWT_SECRET doit contenir au moins 32 caractères")


class Context:
    def __init__(self, user_id: str | None, token: str | None = None):
        self.user_id = user_id
        self._token = token

    def require_user(self) -> str:
        """À appeler dans chaque champ protégé : le catalogue, lui, reste public."""
        if self.user_id is None:
            raise gql_error("UNAUTHENTICATED", "Jeton absent.")
        return self.user_id

    def require_token(self) -> str:
        """Retourne le jeton brut à retransmettre au service trajet (ne jamais logger)."""
        self.require_user()
        if self._token is None:
            raise gql_error("UNAUTHENTICATED", "Jeton absent.")
        return self._token


def token_required():
    """Décorateur pour les résolveurs Ariadne nécessitant un utilisateur authentifié."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(obj, info, *args, **kwargs):
            info.context.require_user()
            return fn(obj, info, *args, **kwargs)

        return wrapper

    return decorator


def get_context(authorization: Annotated[str | None, Header()] = None) -> Context:
    """Sans jeton : visiteur anonyme. Avec un jeton invalide : 401 avant toute requête GraphQL."""
    if authorization is None:
        return Context(user_id=None, token=None)
    scheme, _, raw_token = authorization.partition(" ")
    token = raw_token.strip()
    if scheme.lower() != "bearer" or not token:
        raise _invalid()
    try:
        claims = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=["HS256"],
            issuer="profil",
            options={"require": ["iss", "sub", "exp"]},
        )
    except jwt.InvalidTokenError:
        raise _invalid() from None
    return Context(user_id=str(claims["sub"]), token=token)


def _invalid() -> ApiError:
    return ApiError(401, "UNAUTHENTICATED", "Jeton absent ou invalide.")
