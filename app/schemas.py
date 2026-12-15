import json
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El nombre del proyecto no puede estar vacío.")
        return cleaned

    @field_validator("description")
    @classmethod
    def strip_description(cls, value: str) -> str:
        return value.strip()


class ProjectUpdate(ProjectCreate):
    pass


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str
    created_at: str
    updated_at: str


class ApiConfigCreate(BaseModel):
    project_id: int
    name: str = Field(..., min_length=1, max_length=120)
    base_url: str = Field(..., min_length=1, max_length=500)
    api_type: Literal["REST", "GraphQL"]
    headers_json: str = Field(default="{}")

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El nombre de la conexión no puede estar vacío.")
        return cleaned

    @field_validator("base_url")
    @classmethod
    def clean_base_url(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        if not (cleaned.startswith("http://") or cleaned.startswith("https://")):
            raise ValueError("La URL base debe iniciar con http:// o https://.")
        return cleaned

    @field_validator("headers_json")
    @classmethod
    def validate_headers_json(cls, value: str) -> str:
        cleaned = (value or "{}").strip() or "{}"
        try:
            parsed = json.loads(cleaned)
        except json.JSONDecodeError:
            raise ValueError("Los headers deben tener formato JSON válido.")
        if not isinstance(parsed, dict):
            raise ValueError("Los headers deben ser un objeto JSON (ej. {\"Authorization\": \"Bearer ...\"}). ")
        return json.dumps(parsed, ensure_ascii=False)


class ApiConfigUpdate(ApiConfigCreate):
    pass


class ApiConfigOut(BaseModel):
    id: int
    project_id: int
    project_name: str
    name: str
    base_url: str
    api_type: Literal["REST", "GraphQL"]
    headers_json: str
    created_at: str
    updated_at: str


class ConnectionTestResult(BaseModel):
    ok: bool
    status_code: int | None = None
    latency_ms: int
    message: str
