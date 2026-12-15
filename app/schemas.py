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


FieldDataType = Literal["text", "number", "boolean", "date", "select", "json"]


class TableFieldIn(BaseModel):
    field_key: str = Field(..., min_length=1, max_length=100)
    label: str = Field(..., min_length=1, max_length=120)
    data_type: FieldDataType = "text"
    is_id: bool = False
    is_required: bool = False
    show_in_table: bool = True
    is_editable: bool = True
    sort_order: int = 0

    @field_validator("field_key", "label")
    @classmethod
    def clean_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("La clave y la etiqueta del campo son obligatorias.")
        return cleaned


class TableFieldOut(TableFieldIn):
    id: int
    table_id: int


class TableCreate(BaseModel):
    project_id: int
    api_config_id: int
    name: str = Field(..., min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    rest_path: str = Field(default="", max_length=300)
    id_field: str = Field(default="id", max_length=100)
    data_path: str = Field(default="", max_length=200)
    graphql_list_query: str = Field(default="")
    graphql_create_mutation: str = Field(default="")
    graphql_update_mutation: str = Field(default="")
    graphql_delete_mutation: str = Field(default="")
    fields: list[TableFieldIn] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def clean_table_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El nombre de la tabla no puede estar vacío.")
        return cleaned

    @field_validator("id_field")
    @classmethod
    def clean_id_field(cls, value: str) -> str:
        return value.strip() or "id"


class TableUpdate(TableCreate):
    pass


class TableOut(BaseModel):
    id: int
    project_id: int
    project_name: str
    api_config_id: int
    api_config_name: str
    api_type: Literal["REST", "GraphQL"]
    name: str
    description: str
    rest_path: str
    id_field: str
    data_path: str
    graphql_list_query: str
    graphql_create_mutation: str
    graphql_update_mutation: str
    graphql_delete_mutation: str
    fields: list[TableFieldOut]
    created_at: str
    updated_at: str


class DetectFieldsRequest(BaseModel):
    api_config_id: int
    rest_path: str = ""
    graphql_query: str = ""
    data_path: str = ""


class LiveExecuteRequest(BaseModel):
    action: Literal["list", "create", "update", "delete"] = "list"
    selected_fields: list[str] = Field(default_factory=list)
    record_id: str | int | None = None
    payload: dict = Field(default_factory=dict)


class LiveExecuteResult(BaseModel):
    ok: bool
    status_code: int | None = None
    latency_ms: int
    request_info: dict
    raw_response: object = None
    rows: list[dict] | None = None
    error: str | None = None
