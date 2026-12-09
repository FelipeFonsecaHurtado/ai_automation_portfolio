"""Servidor MCP: define qué herramientas ve Claude y cómo se protegen."""

from __future__ import annotations

from typing import Any

from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse

from .auth import BearerAuthMiddleware
from .client import CrmClient, CrmError, ReadOnlyError
from .config import Settings

READ = ToolAnnotations(readOnlyHint=True, openWorldHint=False)
WRITE = ToolAnnotations(readOnlyHint=False, destructiveHint=False, idempotentHint=False)
GENERIC = ToolAnnotations(readOnlyHint=False, destructiveHint=True, openWorldHint=True)

INSTRUCTIONS = (
    "Conector de ejemplo para un CRM ficticio. Usa search_contacts para buscar y get_contact "
    "para ver el detalle. Antes de escribir (add_note), confirma con la persona qué vas a guardar."
)


def build_server(settings: Settings, client: CrmClient | None = None) -> FastMCP:
    crm = client or CrmClient(settings)
    mcp = FastMCP("crm-mcp-template", instructions=INSTRUCTIONS, host=settings.host, port=settings.port)

    def fail(exc: Exception) -> dict[str, Any]:
        """Convierte un error en un mensaje que el modelo entiende y puede explicarle a la persona."""
        return {"ok": False, "error": str(exc)}

    # La descripción de cada herramienta es lo que lee el modelo para decidir cuándo usarla.
    @mcp.tool(annotations=READ)
    async def search_contacts(query: str, limit: int = 10) -> dict[str, Any]:
        """Busca contactos por nombre, correo o teléfono. Devuelve como máximo `limit` resultados."""
        try:
            rows = await crm.search_contacts(query, limit)
        except (CrmError, ValueError) as exc:
            return fail(exc)
        return {"ok": True, "count": len(rows), "contacts": rows}

    @mcp.tool(annotations=READ)
    async def get_contact(contact_id: int) -> dict[str, Any]:
        """Devuelve el detalle de un contacto a partir de su ID numérico."""
        try:
            return {"ok": True, "contact": await crm.get_contact(contact_id)}
        except (CrmError, ValueError) as exc:
            return fail(exc)

    @mcp.tool(annotations=WRITE)
    async def add_note(contact_id: int, note: str) -> dict[str, Any]:
        """Agrega una nota a un contacto. Es una escritura: confirma el texto con la persona antes de llamarla."""
        try:
            return {"ok": True, "result": await crm.add_note(contact_id, note)}
        except (CrmError, ReadOnlyError, ValueError) as exc:
            return fail(exc)

    @mcp.tool(annotations=GENERIC)
    async def crm_request(
        method: str, path: str, params: dict[str, Any] | None = None, body: dict[str, Any] | None = None
    ) -> dict[str, Any]:
        """Llamada directa a la API para lo que no tiene herramienta propia. Solo rutas relativas, por ejemplo /api/contacts.
        En modo solo lectura únicamente se permite GET."""
        try:
            return {"ok": True, "result": await crm.request(method, path, params=params, json=body)}
        except (CrmError, ReadOnlyError, ValueError) as exc:
            return fail(exc)

    @mcp.custom_route("/health", methods=["GET"])
    async def health(_: Request) -> JSONResponse:
        return JSONResponse({"status": "ok", "read_only": settings.read_only})

    return mcp


def build_app(settings: Settings, client: CrmClient | None = None) -> Starlette:
    """App ASGI lista para uvicorn. Refusa arrancar sin clave, salvo ALLOW_NO_AUTH=true (solo pruebas)."""
    if settings.server_token.startswith("CAMBIAR"):
        raise RuntimeError("MCP_SERVER_TOKEN sigue con el valor de ejemplo. Genera una clave propia.")
    app = build_server(settings, client).streamable_http_app()
    if settings.server_token:
        app.add_middleware(BearerAuthMiddleware, token=settings.server_token)
    elif not settings.allow_no_auth:
        raise RuntimeError(
            "Falta MCP_SERVER_TOKEN. Define una clave larga y aleatoria, "
            "o usa ALLOW_NO_AUTH=true únicamente en tu máquina local."
        )
    return app
