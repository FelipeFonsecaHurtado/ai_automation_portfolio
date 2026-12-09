# Plantilla de servidor MCP / MCP server template

Servidor MCP remoto mínimo para un CRM o una central telefónica, con una API simulada para probarlo sin credenciales. Es el esqueleto que usa la guía de [../README.md](../README.md).

*A minimal remote MCP server for a CRM or phone system, with a fake API so you can run it without credentials. It is the skeleton behind the guide in [../README.md](../README.md).*

## Qué incluye / What's inside

| Archivo | Para qué sirve |
|---|---|
| `src/crm_mcp/config.py` | Configuración por variables de entorno |
| `src/crm_mcp/client.py` | Cliente HTTP hacia la plataforma: lo único que cambia entre plataformas |
| `src/crm_mcp/server.py` | Herramientas MCP, pistas de lectura/escritura y app ASGI |
| `src/crm_mcp/auth.py` | Clave de acceso (Bearer) para el servidor |
| `mock_api/app.py` | CRM ficticio con datos inventados |
| `tests/` | 22 tests: cliente, servidor por protocolo MCP y autenticación |

## Probarlo en 2 minutos / Quick start

Requiere Python 3.10 o superior.

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest                                    # 22 tests

# Terminal 1: el CRM ficticio
uvicorn mock_api.app:app --port 9000

# Terminal 2: el servidor MCP (en modo solo lectura)
cp .env.example .env                      # y cambia los valores marcados
set -a && source .env && set +a
CRM_API_KEY=demo-key CRM_BASE_URL=http://127.0.0.1:9000 python -m crm_mcp
```

El servidor queda en `http://localhost:8000/mcp`. `GET /health` responde sin clave; todo lo demás exige `Authorization: Bearer <MCP_SERVER_TOKEN>`.

## Adaptarlo a tu plataforma / Adapting it

1. En `client.py`, cambia las rutas y la forma de la respuesta por las de tu API.
2. En `server.py`, deja solo las herramientas que necesitas y escribe descripciones claras: es lo que lee el modelo.
3. En `.env`, pon la URL y la clave de tu plataforma (de un usuario dedicado, con permisos mínimos).
4. Empieza con `READ_ONLY=true`.

## Seguridad / Security

- La clave de la plataforma y la del servidor viven en variables de entorno, nunca en el código ni en la URL.
- `crm_request` solo acepta rutas relativas (nunca una URL completa) y, en solo lectura, solo `GET`.
- El servidor se niega a arrancar sin `MCP_SERVER_TOKEN`, salvo `ALLOW_NO_AUTH=true` para pruebas locales.
- Esta clave compartida sirve para un equipo pequeño. Si cada persona debe entrar con su propio usuario, hace falta OAuth (ver el capítulo de Bitrix24).
