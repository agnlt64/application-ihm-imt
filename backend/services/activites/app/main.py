from contextlib import asynccontextmanager

from fastapi import FastAPI
from strawberry.fastapi import GraphQLRouter

from app import db
from app.auth import get_context
from app.errors import install_error_handlers
from app.schema import schema


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.connect()
    db.init_db()
    try:
        yield
    finally:
        db.close()


app = FastAPI(title="activites", description="Activités, roue et sortie", lifespan=lifespan)
install_error_handlers(app)
app.include_router(GraphQLRouter(schema, context_getter=get_context), prefix="/graphql")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "activites"}
