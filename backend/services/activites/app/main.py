from contextlib import asynccontextmanager
from typing import Annotated

from ariadne import graphql_sync
from ariadne.explorer import ExplorerGraphiQL
from fastapi import Depends, FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse

from app import db
from app.auth import Context, get_context
from app.errors import ApiError, format_graphql_error, install_error_handlers
from app.schema import schema

explorer_html = ExplorerGraphiQL().html(None)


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


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "activites"}


@app.get("/graphql", response_class=HTMLResponse)
def graphql_explorer() -> HTMLResponse:
    return HTMLResponse(explorer_html)


@app.post("/graphql")
async def graphql_endpoint(
    request: Request,
    context: Annotated[Context, Depends(get_context)],
) -> JSONResponse:
    try:
        data = await request.json()
    except Exception:
        raise ApiError(400, "INVALID_REQUEST", "Corps JSON invalide.") from None
    _success, result = graphql_sync(
        schema,
        data,
        context_value=context,
        error_formatter=format_graphql_error,
    )
    return JSONResponse(result, status_code=200 if "data" in result else 400)
