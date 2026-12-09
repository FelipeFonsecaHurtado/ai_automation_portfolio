"""Cliente HTTP hacia la plataforma (CRM, PBX...). Aquí vive todo lo específico de su API."""

from __future__ import annotations

from typing import Any

import httpx

from .config import Settings


class CrmError(Exception):
    """Error devuelto por la plataforma, con un mensaje corto y seguro para mostrarle al modelo."""

    def __init__(self, status: int, message: str):
        super().__init__(f"La plataforma respondió {status}: {message}")
        self.status = status


class ReadOnlyError(Exception):
    """Se intentó una escritura con el servidor en modo solo lectura."""


class CrmClient:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None):
        self._settings = settings
        self._http = httpx.AsyncClient(
            base_url=settings.base_url,
            timeout=settings.timeout,
            transport=transport,
            headers={
                "Authorization": settings.auth_header_template.format(key=settings.api_key),
                "Accept": "application/json",
            },
        )

    async def aclose(self) -> None:
        await self._http.aclose()

    # --- Herramientas curadas: pocas, con nombres claros y respuestas cortas ---------------

    async def search_contacts(self, query: str, limit: int | None = None) -> list[dict[str, Any]]:
        limit = min(limit or self._settings.max_results, self._settings.max_results)
        data = await self.request("GET", "/api/contacts", params={"q": query})
        return data.get("contacts", [])[:limit]

    async def get_contact(self, contact_id: int) -> dict[str, Any]:
        data = await self.request("GET", f"/api/contacts/{int(contact_id)}")
        return data.get("contact", data)

    async def add_note(self, contact_id: int, note: str) -> dict[str, Any]:
        return await self.request("POST", f"/api/contacts/{int(contact_id)}/notes", json={"note": note})

    # --- Llamada genérica: la salida de emergencia para lo que no tiene herramienta --------

    async def request(
        self,
        method: str,
        path: str,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        method = method.upper()
        # Solo rutas relativas a la API. Una URL completa podría enviar la clave a otro servidor.
        if not path.startswith("/") or "://" in path or ".." in path:
            raise ValueError("path debe ser una ruta relativa que empiece por /, por ejemplo /api/contacts")
        if method != "GET" and self._settings.read_only:
            raise ReadOnlyError("El servidor está en modo solo lectura (READ_ONLY=true).")

        response = await self._http.request(method, path, params=params, json=json)
        if response.status_code >= 400:
            # Se recorta el cuerpo: puede traer datos que no queremos copiar a la conversación.
            raise CrmError(response.status_code, response.text[:200])
        if not response.content:
            return {}
        return response.json()
