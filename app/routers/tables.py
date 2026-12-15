import json
import sqlite3
import urllib.error
import urllib.request
from fastapi import APIRouter, HTTPException, Query, status

from app.db import get_connection
from app.schemas import (
    DetectFieldsRequest,
    TableCreate,
    TableFieldIn,
    TableFieldOut,
    TableOut,
    TableUpdate,
)

router = APIRouter(prefix="/api/internal/tables", tags=["tables"])

_SELECT_TABLE_SQL = """
    SELECT
        t.id, t.project_id, p.name AS project_name,
        t.api_config_id, u.name AS api_config_name, u.api_type,
        t.name, t.description, t.rest_path, t.id_field, t.data_path,
        t.graphql_list_query, t.graphql_create_mutation,
        t.graphql_update_mutation, t.graphql_delete_mutation,
        t.created_at, t.updated_at
    FROM tables t
    JOIN projects p ON p.id = t.project_id
    JOIN api_configs u ON u.id = t.api_config_id
"""


def _fetch_fields(conn: sqlite3.Connection, table_id: int) -> list[TableFieldOut]:
    rows = conn.execute(
        """
        SELECT id, table_id, field_key, label, data_type,
               is_id, is_required, show_in_table, is_editable, sort_order
        FROM table_fields
        WHERE table_id = ?
        ORDER BY sort_order ASC, id ASC
        """,
        (table_id,),
    ).fetchall()
    return [
        TableFieldOut(
            id=r["id"],
            table_id=r["table_id"],
            field_key=r["field_key"],
            label=r["label"],
            data_type=r["data_type"],
            is_id=bool(r["is_id"]),
            is_required=bool(r["is_required"]),
            show_in_table=bool(r["show_in_table"]),
            is_editable=bool(r["is_editable"]),
            sort_order=r["sort_order"],
        )
        for r in rows
    ]


def _row_to_table(conn: sqlite3.Connection, row: sqlite3.Row) -> TableOut:
    data = dict(row)
    data["fields"] = _fetch_fields(conn, row["id"])
    return TableOut(**data)


def _insert_fields(
    conn: sqlite3.Connection, table_id: int, fields: list[TableFieldIn]
) -> None:
    for idx, f in enumerate(fields):
        conn.execute(
            """
            INSERT INTO table_fields (
                table_id, field_key, label, data_type,
                is_id, is_required, show_in_table, is_editable, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                table_id,
                f.field_key,
                f.label,
                f.data_type,
                int(f.is_id),
                int(f.is_required),
                int(f.show_in_table),
                int(f.is_editable),
                f.sort_order if f.sort_order else idx,
            ),
        )


def _validate_relations(
    conn: sqlite3.Connection, project_id: int, api_config_id: int
) -> None:
    url_row = conn.execute(
        "SELECT id, project_id FROM api_configs WHERE id = ?", (api_config_id,)
    ).fetchone()
    if not url_row:
        raise HTTPException(status_code=404, detail="La configuración de URL no existe.")
    if url_row["project_id"] != project_id:
        raise HTTPException(
            status_code=400,
            detail="La URL seleccionada no pertenece al proyecto elegido.",
        )


@router.get("", response_model=list[TableOut])
def list_tables(project_id: int | None = Query(default=None)):
    """Lista todas las tablas/features configuradas, opcionalmente filtradas por proyecto."""
    with get_connection() as conn:
        if project_id is not None:
            rows = conn.execute(
                f"{_SELECT_TABLE_SQL} WHERE t.project_id = ? ORDER BY t.id DESC",
                (project_id,),
            ).fetchall()
        else:
            rows = conn.execute(f"{_SELECT_TABLE_SQL} ORDER BY t.id DESC").fetchall()
        return [_row_to_table(conn, row) for row in rows]


@router.get("/{table_id}", response_model=TableOut)
def get_table(table_id: int):
    """Obtiene una tabla/feature por su ID junto con sus campos."""
    with get_connection() as conn:
        row = conn.execute(f"{_SELECT_TABLE_SQL} WHERE t.id = ?", (table_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Tabla no encontrada.")
        return _row_to_table(conn, row)


@router.post("", response_model=TableOut, status_code=status.HTTP_201_CREATED)
def create_table(payload: TableCreate):
    """Crea una nueva tabla/feature con sus operaciones y campos."""
    with get_connection() as conn:
        _validate_relations(conn, payload.project_id, payload.api_config_id)
        try:
            cursor = conn.execute(
                """
                INSERT INTO tables (
                    project_id, api_config_id, name, description,
                    rest_path, id_field, data_path,
                    graphql_list_query, graphql_create_mutation,
                    graphql_update_mutation, graphql_delete_mutation
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.project_id,
                    payload.api_config_id,
                    payload.name,
                    payload.description.strip(),
                    payload.rest_path.strip(),
                    payload.id_field,
                    payload.data_path.strip(),
                    payload.graphql_list_query.strip(),
                    payload.graphql_create_mutation.strip(),
                    payload.graphql_update_mutation.strip(),
                    payload.graphql_delete_mutation.strip(),
                ),
            )
            table_id = cursor.lastrowid
            _insert_fields(conn, table_id, payload.fields)
            conn.commit()
        except sqlite3.IntegrityError as err:
            conn.rollback()
            msg = str(err)
            if "table_fields" in msg:
                raise HTTPException(
                    status_code=409,
                    detail="No puede haber claves de campo repetidas en la misma tabla.",
                )
            raise HTTPException(
                status_code=409,
                detail=f"Ya existe una tabla llamada '{payload.name}' en este proyecto.",
            )
        row = conn.execute(f"{_SELECT_TABLE_SQL} WHERE t.id = ?", (table_id,)).fetchone()
        return _row_to_table(conn, row)


@router.put("/{table_id}", response_model=TableOut)
def update_table(table_id: int, payload: TableUpdate):
    """Actualiza una tabla/feature y reemplaza su lista de campos."""
    with get_connection() as conn:
        _validate_relations(conn, payload.project_id, payload.api_config_id)
        try:
            cursor = conn.execute(
                """
                UPDATE tables
                SET project_id = ?, api_config_id = ?, name = ?, description = ?,
                    rest_path = ?, id_field = ?, data_path = ?,
                    graphql_list_query = ?, graphql_create_mutation = ?,
                    graphql_update_mutation = ?, graphql_delete_mutation = ?,
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (
                    payload.project_id,
                    payload.api_config_id,
                    payload.name,
                    payload.description.strip(),
                    payload.rest_path.strip(),
                    payload.id_field,
                    payload.data_path.strip(),
                    payload.graphql_list_query.strip(),
                    payload.graphql_create_mutation.strip(),
                    payload.graphql_update_mutation.strip(),
                    payload.graphql_delete_mutation.strip(),
                    table_id,
                ),
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Tabla no encontrada.")
            conn.execute("DELETE FROM table_fields WHERE table_id = ?", (table_id,))
            _insert_fields(conn, table_id, payload.fields)
            conn.commit()
        except sqlite3.IntegrityError as err:
            conn.rollback()
            msg = str(err)
            if "table_fields" in msg:
                raise HTTPException(
                    status_code=409,
                    detail="No puede haber claves de campo repetidas en la misma tabla.",
                )
            raise HTTPException(
                status_code=409,
                detail=f"Ya existe otra tabla llamada '{payload.name}' en este proyecto.",
            )
        row = conn.execute(f"{_SELECT_TABLE_SQL} WHERE t.id = ?", (table_id,)).fetchone()
        return _row_to_table(conn, row)


@router.delete("/{table_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_table(table_id: int):
    """Elimina una tabla/feature y sus campos."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM tables WHERE id = ?", (table_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Tabla no encontrada.")
        conn.commit()


def _extract_by_path(data, path: str):
    if not path:
        return data
    current = data
    for part in path.split("."):
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


def _infer_type(value) -> str:
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, (dict, list)):
        return "json"
    return "text"


@router.post("/detect-fields", response_model=list[TableFieldIn])
def detect_fields(payload: DetectFieldsRequest):
    """Consulta la API configurada e infiere los campos del primer registro devuelto."""
    with get_connection() as conn:
        cfg = conn.execute(
            "SELECT base_url, api_type, headers_json FROM api_configs WHERE id = ?",
            (payload.api_config_id,),
        ).fetchone()
    if not cfg:
        raise HTTPException(status_code=404, detail="Configuración de URL no encontrada.")

    headers = {str(k): str(v) for k, v in json.loads(cfg["headers_json"] or "{}").items()}
    if cfg["api_type"] == "GraphQL":
        if not payload.graphql_query.strip():
            raise HTTPException(status_code=400, detail="Escribe primero la Query GraphQL de listado.")
        headers.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(
            cfg["base_url"],
            data=json.dumps({"query": payload.graphql_query}).encode("utf-8"),
            headers=headers,
            method="POST",
        )
    else:
        path = payload.rest_path.strip()
        if path and not path.startswith("/"):
            path = "/" + path
        req = urllib.request.Request(f"{cfg['base_url']}{path}", headers=headers, method="GET")

    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raise HTTPException(status_code=502, detail=f"La API respondió HTTP {err.code}.")
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"No se pudo conectar a la API: {err}")

    target = _extract_by_path(raw, payload.data_path.strip())
    if isinstance(target, dict) and "data" in target and isinstance(target["data"], (list, dict)):
        target = target["data"]
    if isinstance(target, list):
        target = target[0] if target else None
    if not isinstance(target, dict):
        raise HTTPException(
            status_code=422,
            detail="No se encontró un objeto o lista de objetos en la respuesta. Revisa la ruta de datos.",
        )

    fields: list[TableFieldIn] = []
    for idx, (k, v) in enumerate(target.items()):
        is_id = k in ("id", "_id")
        fields.append(
            TableFieldIn(
                field_key=str(k),
                label=str(k).replace("_", " ").capitalize(),
                data_type=_infer_type(v),
                is_id=is_id,
                is_required=False,
                show_in_table=True,
                is_editable=not is_id,
                sort_order=idx,
            )
        )
    return fields
