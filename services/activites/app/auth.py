"""Vérification du JWT émis par le service profil (règles : services/README.md)."""

import os
from typing import Annotated

import jwt
from fastapi import Header
from graphql import GraphQLError
from strawberry.fastapi import BaseContext

from app.errors import ApiError

JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET.encode()) < 32:
    raise RuntimeError("JWT_SECRET doit contenir au moins 32 caractères")


class Context(BaseContext):
    def __init__(self, user_id: str | None):
        super().__init__()
        self.user_id = user_id

    def require_user(self) -> str:
        """À appeler dans chaque champ protégé : le catalogue, lui, reste public."""
        if self.user_id is None:
            raise GraphQLError("Jeton absent.", extensions={"code": "UNAUTHENTICATED"})
        return self.user_id


def get_context(authorization: Annotated[str | None, Header()] = None) -> Context:
    """Sans jeton : visiteur anonyme. Avec un jeton invalide : 401 avant toute requête GraphQL."""
    if authorization is None:
        return Context(user_id=None)
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer":
        raise _invalid()
    try:
        claims = jwt.decode(
            token.strip(),
            JWT_SECRET,
            algorithms=["HS256"],
            issuer="profil",
            options={"require": ["iss", "sub", "exp"]},
        )
    except jwt.InvalidTokenError:
        raise _invalid() from None
    return Context(user_id=claims["sub"])


def _invalid() -> ApiError:
    return ApiError(401, "UNAUTHENTICATED", "Jeton absent ou invalide.")
