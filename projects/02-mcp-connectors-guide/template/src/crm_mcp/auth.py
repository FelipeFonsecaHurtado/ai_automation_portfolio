"""Protege el servidor MCP: solo atiende peticiones con la clave correcta.

Esta versión usa UNA clave compartida (encabezado Authorization: Bearer ...). Sirve para un
equipo pequeño. Si cada persona debe entrar con su propio usuario y ver solo lo que ese usuario
puede ver, hace falta OAuth: mira el capítulo de Bitrix24 en la guía.
"""

from __future__ import annotations

import hmac

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

OPEN_PATHS = {"/health"}


class BearerAuthMiddleware:
    def __init__(self, app: ASGIApp, token: str):
        if not token:
            raise ValueError("token vacío: define MCP_SERVER_TOKEN")
        self.app = app
        self._token = token.encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] in OPEN_PATHS:
            await self.app(scope, receive, send)
            return

        headers = dict(scope["headers"])
        supplied = headers.get(b"authorization", b"")
        prefix = b"Bearer "
        candidate = supplied[len(prefix):] if supplied.startswith(prefix) else b""

        # compare_digest evita filtrar la clave por diferencias de tiempo.
        if not hmac.compare_digest(candidate, self._token):
            response = JSONResponse({"error": "unauthorized"}, status_code=401,
                                    headers={"WWW-Authenticate": "Bearer"})
            await response(scope, receive, send)
            return

        await self.app(scope, receive, send)
