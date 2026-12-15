from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.db import init_db
from app.routers.live import router as live_router
from app.routers.projects import router as projects_router
from app.routers.tables import router as tables_router
from app.routers.urls import router as urls_router

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Front Genérico",
    description="Gestor y probador CRUD para APIs REST y GraphQL",
    version="0.5.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(projects_router)
app.include_router(urls_router)
app.include_router(tables_router)
app.include_router(live_router)


@app.get("/api/health")
def health_check():
    """Verifica que el servidor esté activo."""
    return {"status": "ok", "phase": 5}


@app.get("/")
def serve_index():
    """Sirve la interfaz principal de la aplicación."""
    return FileResponse(STATIC_DIR / "index.html")
