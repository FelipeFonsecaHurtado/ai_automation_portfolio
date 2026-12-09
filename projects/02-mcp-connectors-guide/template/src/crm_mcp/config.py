"""Configuración del servidor. Todo sale de variables de entorno: nada de claves en el código."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _flag(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "si", "sí"}


@dataclass(frozen=True)
class Settings:
    # CAMBIAR AQUÍ (en .env): dirección de la API de tu plataforma.
    base_url: str = "http://127.0.0.1:9000"
    # CAMBIAR AQUÍ (en .env): API key o token de la plataforma. Nunca va escrita en el código.
    api_key: str = ""
    # Formato del encabezado Authorization hacia la plataforma. {key} se reemplaza por la clave.
    # Freshsales usa "Token token={key}"; muchas APIs usan "Bearer {key}".
    auth_header_template: str = "Token token={key}"
    # Si es True, el servidor solo puede leer: las herramientas de escritura se rechazan.
    read_only: bool = True
    # Clave con la que Claude se identifica ante ESTE servidor (Authorization: Bearer ...).
    server_token: str = ""
    # Solo para pruebas locales: permite arrancar sin server_token.
    allow_no_auth: bool = False
    host: str = "0.0.0.0"
    port: int = 8000
    timeout: float = 15.0
    # Tope de filas que devuelve una herramienta, para no llenar el contexto del modelo.
    max_results: int = 25

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            base_url=os.environ.get("CRM_BASE_URL", cls.base_url).rstrip("/"),
            api_key=os.environ.get("CRM_API_KEY", ""),
            auth_header_template=os.environ.get("CRM_AUTH_HEADER", cls.auth_header_template),
            read_only=_flag("READ_ONLY", True),
            server_token=os.environ.get("MCP_SERVER_TOKEN", ""),
            allow_no_auth=_flag("ALLOW_NO_AUTH", False),
            host=os.environ.get("HOST", cls.host),
            port=int(os.environ.get("PORT", cls.port)),
            timeout=float(os.environ.get("CRM_TIMEOUT", cls.timeout)),
            max_results=int(os.environ.get("MAX_RESULTS", cls.max_results)),
        )
