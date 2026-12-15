import json
import sqlite3
import time
import urllib.error
import urllib.request
from fastapi import APIRouter, HTTPException, Query, status

from app.db import get_connection
from app.schemas import ApiConfigCreate, ApiConfigOut, ApiConfigUpdate, ConnectionTestResult

router = APIRouter(prefix="/api/internal/urls", tags=["urls"])

_SELECT_URL_SQL = """
    SELECT
        u.id, u.project_id, p.name AS project_name,
        u.name, u.base_url, u.api_type, u.headers_json,
        u.created_at, u.updated_at
    FROM api_configs u
    JOIN projects p ON p.id = u.project_id
"""


def _row_to_url(row: sqlite3.Row) -> ApiConfigOut:
    return ApiConfigOut(**dict(row))


@router.get("", response_model=list[ApiConfigOut])
def list_urls(project_id: int | None = Query(default=None)):
    """Lista todas las configuraciones de URL, opcionalmente filtradas por proyecto."""
    with get_connection() as conn:
        if project_id is not None:
            rows = conn.execute(
                f"{_SELECT_URL_SQL} WHERE u.project_id = ? ORDER BY u.id DESC",
                (project_id,),
            ).fetchall()
        else:
            rows = conn.execute(f"{_SELECT_URL_SQL} ORDER BY u.id DESC").fetchall()
    return [_row_to_url(row) for row in rows]


@router.get("/{url_id}", response_model=ApiConfigOut)
def get_url(url_id: int):
    """Obtiene una configuración de URL por su ID."""
    with get_connection() as conn:
        row = conn.execute(f"{_SELECT_URL_SQL} WHERE u.id = ?", (url_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Configuración de URL no encontrada.")
    return _row_to_url(row)


@router.post("", response_model=ApiConfigOut, status_code=status.HTTP_201_CREATED)
def create_url(payload: ApiConfigCreate):
    """Registra una nueva configuración de URL asociada a un proyecto."""
    with get_connection() as conn:
        project = conn.execute(
            "SELECT id FROM projects WHERE id = ?", (payload.project_id,)
        ).fetchone()
        if not project:
            raise HTTPException(status_code=404, detail="El proyecto seleccionado no existe.")
        try:
            cursor = conn.execute(
                """
                INSERT INTO api_configs (project_id, name, base_url, api_type, headers_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    payload.project_id,
                    payload.name,
                    payload.base_url,
                    payload.api_type,
                    payload.headers_json,
                ),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(
                status_code=409,
                detail=f"Ya existe una URL llamada '{payload.name}' en este proyecto.",
            )
        row = conn.execute(
            f"{_SELECT_URL_SQL} WHERE u.id = ?", (cursor.lastrowid,)
        ).fetchone()
    return _row_to_url(row)


@router.put("/{url_id}", response_model=ApiConfigOut)
def update_url(url_id: int, payload: ApiConfigUpdate):
    """Actualiza una configuración de URL existente."""
    with get_connection() as conn:
        project = conn.execute(
            "SELECT id FROM projects WHERE id = ?", (payload.project_id,)
        ).fetchone()
        if not project:
            raise HTTPException(status_code=404, detail="El proyecto seleccionado no existe.")
        try:
            cursor = conn.execute(
                """
                UPDATE api_configs
                SET project_id = ?, name = ?, base_url = ?, api_type = ?, headers_json = ?,
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (
                    payload.project_id,
                    payload.name,
                    payload.base_url,
                    payload.api_type,
                    payload.headers_json,
                    url_id,
                ),
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Configuración de URL no encontrada.")
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(
                status_code=409,
                detail=f"Ya existe otra URL llamada '{payload.name}' en este proyecto.",
            )
        row = conn.execute(f"{_SELECT_URL_SQL} WHERE u.id = ?", (url_id,)).fetchone()
    return _row_to_url(row)


@router.delete("/{url_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_url(url_id: int):
    """Elimina una configuración de URL."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM api_configs WHERE id = ?", (url_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Configuración de URL no encontrada.")
        conn.commit()


@router.post("/{url_id}/test", response_model=ConnectionTestResult)
def test_url_connection(url_id: int):
    """Prueba si la URL base configurada responde correctamente."""
    with get_connection() as conn:
        row = conn.execute(f"{_SELECT_URL_SQL} WHERE u.id = ?", (url_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Configuración de URL no encontrada.")

    headers = {str(k): str(v) for k, v in json.loads(row["headers_json"] or "{}").items()}
    data = None
    method = "GET"

    if row["api_type"] == "GraphQL":
        method = "POST"
        headers.setdefault("Content-Type", "application/json")
        data = json.dumps({"query": "{ __typename }"}).encode("utf-8")

    req = urllib.request.Request(row["base_url"], data=data, headers=headers, method=method)
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            latency_ms = int((time.perf_counter() - start) * 1000)
            return ConnectionTestResult(
                ok=True,
                status_code=resp.status,
                latency_ms=latency_ms,
                message=f"Conexión exitosa (HTTP {resp.status})",
            )
    except urllib.error.HTTPError as err:
        latency_ms = int((time.perf_counter() - start) * 1000)
        return ConnectionTestResult(
            ok=True,
            status_code=err.code,
            latency_ms=latency_ms,
            message=f"Servidor alcanzó respuesta HTTP {err.code}",
        )
    except Exception as err:
        latency_ms = int((time.perf_counter() - start) * 1000)
        return ConnectionTestResult(
            ok=False,
            status_code=None,
            latency_ms=latency_ms,
            message=f"Sin respuesta: {err}",
        )
