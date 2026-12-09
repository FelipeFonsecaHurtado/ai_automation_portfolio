"""Pruebas del servidor a través del protocolo MCP real (cliente y servidor en memoria)."""

import json
from contextlib import asynccontextmanager

from mcp.shared.memory import create_connected_server_and_client_session

from crm_mcp.server import build_server
from tests.conftest import make_settings


@asynccontextmanager
async def mcp_session(make_client):
    # Se abre y se cierra dentro de cada prueba: la sesión MCP usa tareas de anyio
    # y no se lleva bien con fixtures asíncronas de pytest.
    server = build_server(make_settings(read_only=True), make_client(read_only=True))
    async with create_connected_server_and_client_session(server._mcp_server) as client:
        yield client


async def call(client, name, args):
    result = await client.call_tool(name, args)
    assert result.content, "la herramienta no devolvió contenido"
    return json.loads(result.content[0].text)


async def test_lista_las_herramientas_con_sus_pistas(make_client):
    async with mcp_session(make_client) as session:
        tools = {t.name: t for t in (await session.list_tools()).tools}
    assert set(tools) == {"search_contacts", "get_contact", "add_note", "crm_request"}
    assert tools["search_contacts"].annotations.readOnlyHint is True
    assert tools["add_note"].annotations.readOnlyHint is False
    assert tools["crm_request"].annotations.destructiveHint is True


async def test_buscar_contacto(make_client):
    async with mcp_session(make_client) as session:
        data = await call(session, "search_contacts", {"query": "robin"})
    assert data["ok"] and data["count"] == 1
    assert data["contacts"][0]["name"] == "Robin Muestra"


async def test_en_solo_lectura_add_note_devuelve_un_error_explicado(make_client):
    async with mcp_session(make_client) as session:
        data = await call(session, "add_note", {"contact_id": 1, "note": "hola"})
    assert data["ok"] is False
    assert "solo lectura" in data["error"]


async def test_crm_request_solo_permite_get_en_solo_lectura(make_client):
    async with mcp_session(make_client) as session:
        ok = await call(session, "crm_request", {"method": "GET", "path": "/api/contacts", "params": {"q": "alex"}})
        blocked = await call(
            session, "crm_request", {"method": "POST", "path": "/api/contacts/1/notes", "body": {"note": "x"}}
        )
    assert ok["ok"]
    assert blocked["ok"] is False


async def test_error_de_la_plataforma_no_rompe_la_herramienta(make_client):
    async with mcp_session(make_client) as session:
        data = await call(session, "get_contact", {"contact_id": 99})
    assert data["ok"] is False
    assert "404" in data["error"]
