from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(
    title="Front Genérico",
    description="Gestor y probador CRUD para APIs REST y GraphQL",
    version="0.1.0",
)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/api/health")
def health_check():
    """Verifica que el servidor esté activo."""
    return {"status": "ok", "phase": 1}


@app.get("/")
def serve_index():
    """Sirve la interfaz principal de la aplicación."""
    return FileResponse(STATIC_DIR / "index.html")
