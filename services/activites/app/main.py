from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

from app.auth import get_context
from app.errors import install_error_handlers
from app.schema import schema

app = FastAPI(title="activites", description="Activités, roue et sortie")
install_error_handlers(app)
app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "activites"}
