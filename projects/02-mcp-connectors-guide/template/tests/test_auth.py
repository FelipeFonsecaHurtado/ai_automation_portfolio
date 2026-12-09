import pytest
from starlette.testclient import TestClient

from crm_mcp.server import build_app
from tests.conftest import make_settings


def test_sin_clave_el_servidor_se_niega_a_arrancar():
    with pytest.raises(RuntimeError, match="MCP_SERVER_TOKEN"):
        build_app(make_settings(server_token=""))


def test_no_arranca_con_la_clave_de_ejemplo_del_env():
    with pytest.raises(RuntimeError, match="valor de ejemplo"):
        build_app(make_settings(server_token="CAMBIAR_AQUI_UNA_CLAVE_LARGA_Y_ALEATORIA"))


def test_sin_clave_se_permite_solo_con_allow_no_auth():
    build_app(make_settings(server_token="", allow_no_auth=True))


def test_peticion_sin_clave_recibe_401():
    with TestClient(build_app(make_settings())) as http:
        assert http.post("/mcp", json={}).status_code == 401


def test_clave_incorrecta_recibe_401():
    with TestClient(build_app(make_settings())) as http:
        r = http.post("/mcp", json={}, headers={"Authorization": "Bearer incorrecta"})
        assert r.status_code == 401


def test_health_es_publico_y_no_revela_secretos():
    with TestClient(build_app(make_settings())) as http:
        r = http.get("/health")
        assert r.status_code == 200
        assert r.json() == {"status": "ok", "read_only": True}


def test_con_la_clave_correcta_la_peticion_llega_al_servidor_mcp():
    with TestClient(build_app(make_settings())) as http:
        r = http.post("/mcp", json={}, headers={"Authorization": "Bearer token-de-prueba-largo-123456"})
        # El cuerpo no es un mensaje MCP válido, pero ya pasó la autenticación: no es 401.
        assert r.status_code != 401
