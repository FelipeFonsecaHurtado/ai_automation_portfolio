import httpx
import pytest

from crm_mcp.client import CrmClient
from crm_mcp.config import Settings
from mock_api import app as mock_module


@pytest.fixture(autouse=True)
def reset_mock_notes():
    mock_module.NOTES.clear()
    yield


def make_settings(**overrides) -> Settings:
    base = dict(
        base_url="http://crm.test",
        api_key=mock_module.DEMO_KEY,
        read_only=True,
        server_token="token-de-prueba-largo-123456",
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture
def settings() -> Settings:
    return make_settings()


@pytest.fixture
def make_client():
    clients: list[CrmClient] = []

    def _make(**overrides) -> CrmClient:
        # ASGITransport conecta el cliente directo con la API simulada, sin abrir puertos.
        transport = httpx.ASGITransport(app=mock_module.app)
        client = CrmClient(make_settings(**overrides), transport=transport)
        clients.append(client)
        return client

    yield _make
