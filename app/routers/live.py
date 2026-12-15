import json
import time
import urllib.error
import urllib.request
from fastapi import APIRouter, HTTPException

from app.db import get_connection
from app.schemas import LiveExecuteRequest, LiveExecuteResult

router = APIRouter(prefix="/api/internal/live", tags=["live"])


def _extract_by_path(data, path: str):
    clean_path = (path or "").strip()
    if ":" in clean_path:
        clean_path = clean_path.split(":", 1)[1].strip()
    if not clean_path:
        return data
    current = data
    for part in clean_path.split("."):
        if isinstance(current, dict) and part in current:
            current = current[part]
        else:
            return None
    return current


def _normalize_rows(raw_response, data_path: str) -> list[dict] | None:
    target = _extract_by_path(raw_response, data_path)
    if isinstance(target, dict) and "data" in target and isinstance(target["data"], (list, dict)):
        target = target["data"]
    if isinstance(target, list):
        return [item if isinstance(item, dict) else {"value": item} for item in target]
    if isinstance(target, dict):
        return [target]
    return None


@router.post("/{table_id}/execute", response_model=LiveExecuteResult)
def execute_live_action(table_id: int, req_data: LiveExecuteRequest):
    """Ejecuta una operación CRUD en vivo (REST o GraphQL) para una tabla configurada."""
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT
                t.*, u.base_url, u.api_type, u.headers_json
            FROM tables t
            JOIN api_configs u ON u.id = t.api_config_id
            WHERE t.id = ?
            """,
            (table_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Tabla no encontrada.")

    base_url = row["base_url"].rstrip("/")
    api_type = row["api_type"]
    headers = {str(k): str(v) for k, v in json.loads(row["headers_json"] or "{}").items()}
    id_field = row["id_field"] or "id"

    method = "GET"
    target_url = base_url
    body_obj = None

    if api_type == "REST":
        rest_path = (row["rest_path"] or "").strip()
        if rest_path and not rest_path.startswith("/"):
            rest_path = "/" + rest_path
        target_url = f"{base_url}{rest_path}"

        if req_data.action == "list":
            method = "GET"
        elif req_data.action == "create":
            method = "POST"
            body_obj = req_data.payload
        elif req_data.action == "update":
            if req_data.record_id is None:
                raise HTTPException(status_code=400, detail="Falta el ID del registro a actualizar.")
            method = "PUT"
            target_url = f"{target_url}/{req_data.record_id}"
            body_obj = req_data.payload
        elif req_data.action == "delete":
            if req_data.record_id is None:
                raise HTTPException(status_code=400, detail="Falta el ID del registro a eliminar.")
            method = "DELETE"
            target_url = f"{target_url}/{req_data.record_id}"
    else:
        method = "POST"
        if req_data.action == "list":
            query = (row["graphql_list_query"] or "").strip()
            if not query:
                raise HTTPException(status_code=400, detail="La tabla no tiene Query GraphQL de listado.")
            body_obj = {"query": query}
        elif req_data.action == "create":
            mutation = (row["graphql_create_mutation"] or "").strip()
            if not mutation:
                raise HTTPException(status_code=400, detail="La tabla no tiene Mutation GraphQL de creación.")
            variables = {"input": req_data.payload} if "$input" in mutation else req_data.payload
            body_obj = {"query": mutation, "variables": variables}
        elif req_data.action == "update":
            mutation = (row["graphql_update_mutation"] or "").strip()
            if not mutation:
                raise HTTPException(status_code=400, detail="La tabla no tiene Mutation GraphQL de actualización.")
            if req_data.record_id is None:
                raise HTTPException(status_code=400, detail="Falta el ID del registro a actualizar.")
            if "$input" in mutation:
                variables = {id_field: req_data.record_id, "input": req_data.payload}
            else:
                variables = {id_field: req_data.record_id, **req_data.payload}
            body_obj = {"query": mutation, "variables": variables}
        elif req_data.action == "delete":
            mutation = (row["graphql_delete_mutation"] or "").strip()
            if not mutation:
                raise HTTPException(status_code=400, detail="La tabla no tiene Mutation GraphQL de eliminación.")
            if req_data.record_id is None:
                raise HTTPException(status_code=400, detail="Falta el ID del registro a eliminar.")
            body_obj = {"query": mutation, "variables": {id_field: req_data.record_id}}

    encoded_body = None
    if body_obj is not None:
        headers.setdefault("Content-Type", "application/json")
        encoded_body = json.dumps(body_obj).encode("utf-8")

    request_info = {
        "method": method,
        "url": target_url,
        "body": body_obj,
    }

    req = urllib.request.Request(target_url, data=encoded_body, headers=headers, method=method)
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            latency_ms = int((time.perf_counter() - start) * 1000)
            raw_text = resp.read().decode("utf-8")
            raw_json = json.loads(raw_text) if raw_text.strip() else {}
            rows = _normalize_rows(raw_json, row["data_path"]) if req_data.action == "list" else None
            gql_errors = raw_json.get("errors") if isinstance(raw_json, dict) else None
            return LiveExecuteResult(
                ok=not bool(gql_errors),
                status_code=resp.status,
                latency_ms=latency_ms,
                request_info=request_info,
                raw_response=raw_json,
                rows=rows,
                error=gql_errors[0].get("message") if gql_errors else None,
            )
    except urllib.error.HTTPError as err:
        latency_ms = int((time.perf_counter() - start) * 1000)
        err_text = err.read().decode("utf-8", errors="replace")
        try:
            err_json = json.loads(err_text)
        except Exception:
            err_json = err_text
        return LiveExecuteResult(
            ok=False,
            status_code=err.code,
            latency_ms=latency_ms,
            request_info=request_info,
            raw_response=err_json,
            rows=None,
            error=f"HTTP {err.code}",
        )
    except Exception as err:
        latency_ms = int((time.perf_counter() - start) * 1000)
        return LiveExecuteResult(
            ok=False,
            status_code=None,
            latency_ms=latency_ms,
            request_info=request_info,
            raw_response=None,
            rows=None,
            error=str(err),
        )
