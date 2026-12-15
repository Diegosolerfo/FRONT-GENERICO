import sqlite3
from fastapi import APIRouter, HTTPException, status

from app.db import get_connection
from app.schemas import ProjectCreate, ProjectOut, ProjectUpdate

router = APIRouter(prefix="/api/internal/projects", tags=["projects"])


def _row_to_project(row: sqlite3.Row) -> ProjectOut:
    return ProjectOut(**dict(row))


@router.get("", response_model=list[ProjectOut])
def list_projects():
    """Lista todos los proyectos ordenados del más reciente al más antiguo."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, name, description, created_at, updated_at FROM projects ORDER BY id DESC"
        ).fetchall()
    return [_row_to_project(row) for row in rows]


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int):
    """Obtiene un proyecto por su ID."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, description, created_at, updated_at FROM projects WHERE id = ?",
            (project_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
    return _row_to_project(row)


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate):
    """Crea un nuevo proyecto (carpeta)."""
    try:
        with get_connection() as conn:
            cursor = conn.execute(
                "INSERT INTO projects (name, description) VALUES (?, ?)",
                (payload.name, payload.description),
            )
            conn.commit()
            row = conn.execute(
                "SELECT id, name, description, created_at, updated_at FROM projects WHERE id = ?",
                (cursor.lastrowid,),
            ).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail=f"Ya existe un proyecto llamado '{payload.name}'.",
        )
    return _row_to_project(row)


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, payload: ProjectUpdate):
    """Actualiza el nombre y la descripción de un proyecto."""
    try:
        with get_connection() as conn:
            cursor = conn.execute(
                """
                UPDATE projects
                SET name = ?, description = ?, updated_at = datetime('now')
                WHERE id = ?
                """,
                (payload.name, payload.description, project_id),
            )
            if cursor.rowcount == 0:
                raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
            conn.commit()
            row = conn.execute(
                "SELECT id, name, description, created_at, updated_at FROM projects WHERE id = ?",
                (project_id,),
            ).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail=f"Ya existe otro proyecto llamado '{payload.name}'.",
        )
    return _row_to_project(row)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int):
    """Elimina un proyecto por su ID."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
        conn.commit()
