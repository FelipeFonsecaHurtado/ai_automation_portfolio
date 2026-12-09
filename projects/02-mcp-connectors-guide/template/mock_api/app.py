"""CRM ficticio para probar el servidor MCP sin credenciales reales.

Imita lo esencial de una API REST de CRM: clave en el encabezado, búsqueda, detalle y notas.
Todos los datos son inventados.

Uso: uvicorn mock_api.app:app --port 9000
"""

from __future__ import annotations

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

DEMO_KEY = "demo-key"

CONTACTS = {
    1: {"id": 1, "name": "Alex Demo", "email": "alex@example.com", "phone": "+15555550101", "stage": "new"},
    2: {"id": 2, "name": "Sam Ejemplo", "email": "sam@example.com", "phone": "+15555550102", "stage": "qualified"},
    3: {"id": 3, "name": "Robin Muestra", "email": "robin@example.com", "phone": "+15555550103", "stage": "won"},
}
NOTES: dict[int, list[str]] = {}


def _authorized(request: Request) -> bool:
    return request.headers.get("authorization") == f"Token token={DEMO_KEY}"


async def search(request: Request) -> JSONResponse:
    if not _authorized(request):
        return JSONResponse({"error": "invalid key"}, status_code=401)
    q = request.query_params.get("q", "").lower()
    rows = [c for c in CONTACTS.values() if q in " ".join(str(v) for v in c.values()).lower()]
    return JSONResponse({"contacts": rows})


async def detail(request: Request) -> JSONResponse:
    if not _authorized(request):
        return JSONResponse({"error": "invalid key"}, status_code=401)
    contact = CONTACTS.get(int(request.path_params["contact_id"]))
    if not contact:
        return JSONResponse({"error": "not found"}, status_code=404)
    return JSONResponse({"contact": {**contact, "notes": NOTES.get(contact["id"], [])}})


async def add_note(request: Request) -> JSONResponse:
    if not _authorized(request):
        return JSONResponse({"error": "invalid key"}, status_code=401)
    cid = int(request.path_params["contact_id"])
    if cid not in CONTACTS:
        return JSONResponse({"error": "not found"}, status_code=404)
    body = await request.json()
    NOTES.setdefault(cid, []).append(str(body.get("note", "")))
    return JSONResponse({"contact_id": cid, "notes": len(NOTES[cid])}, status_code=201)


app = Starlette(
    routes=[
        Route("/api/contacts", search, methods=["GET"]),
        Route("/api/contacts/{contact_id:int}", detail, methods=["GET"]),
        Route("/api/contacts/{contact_id:int}/notes", add_note, methods=["POST"]),
    ]
)
