import pytest

from crm_mcp.client import CrmError, ReadOnlyError


async def test_search_contacts(make_client):
    rows = await make_client().search_contacts("sam")
    assert [r["name"] for r in rows] == ["Sam Ejemplo"]


async def test_search_respeta_el_limite(make_client):
    rows = await make_client(max_results=2).search_contacts("example")
    assert len(rows) == 2


async def test_get_contact(make_client):
    contact = await make_client().get_contact(1)
    assert contact["name"] == "Alex Demo"


async def test_clave_incorrecta_da_error_claro(make_client):
    with pytest.raises(CrmError) as err:
        await make_client(api_key="otra").get_contact(1)
    assert err.value.status == 401


async def test_contacto_inexistente(make_client):
    with pytest.raises(CrmError) as err:
        await make_client().get_contact(99)
    assert err.value.status == 404


async def test_solo_lectura_bloquea_escrituras(make_client):
    with pytest.raises(ReadOnlyError):
        await make_client(read_only=True).add_note(1, "hola")


async def test_escritura_permitida_cuando_no_es_solo_lectura(make_client):
    result = await make_client(read_only=False).add_note(1, "Pidió que lo llamen el lunes")
    assert result["notes"] == 1


@pytest.mark.parametrize("path", ["https://otro-servidor.com/api", "api/contacts", "/api/../admin"])
async def test_la_llamada_generica_rechaza_rutas_peligrosas(make_client, path):
    # Una URL completa podría mandar la clave de la plataforma a un tercero.
    with pytest.raises(ValueError):
        await make_client().request("GET", path)
