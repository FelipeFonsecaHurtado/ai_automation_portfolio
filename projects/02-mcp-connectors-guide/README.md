# 02 · Cómo crear conectores MCP para un CRM o una central telefónica

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

**En una línea:** cómo conectar Claude a un CRM o a una central telefónica, con una plantilla que corre con una API simulada (22 tests).

> Guía basada en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

Un servidor MCP permite que Claude consulte y actualice un sistema de tu empresa (un CRM, una central telefónica) con herramientas que tú defines y con los permisos que tú decides. Esta guía explica, paso a paso, cómo se construye uno, e incluye tres ejemplos de plataformas distintas y una plantilla que corre con una API simulada.

*English: a step-by-step guide to building MCP servers that connect Claude to a CRM or a phone system, with three platform examples (FreePBX, Bitrix24, Freshsales) and a runnable template that works against a fake API.*

## Léela en este orden / Reading order

| | Español | English |
|---|---|---|
| **Guía general**: los 11 pasos para cualquier plataforma | [00-guia-general](docs/es/00-guia-general.md) | [00-general-guide](docs/en/00-general-guide.md) |
| **Ejemplo 1: FreePBX**: central telefónica, GraphQL, OAuth entre máquinas | [01-freepbx](docs/es/01-freepbx.md) | [01-freepbx](docs/en/01-freepbx.md) |
| **Ejemplo 2: Bitrix24**: CRM, REST, inicio de sesión por usuario | [02-bitrix24](docs/es/02-bitrix24.md) | [02-bitrix24](docs/en/02-bitrix24.md) |
| **Ejemplo 3: Freshsales**: CRM, REST, API key | [03-freshsales](docs/es/03-freshsales.md) | [03-freshsales](docs/en/03-freshsales.md) |
| **Plantilla de código** que puedes correr y adaptar | [template/](template) | [template/](template) |

## Qué muestra cada ejemplo

| Plataforma | Tipo de API | Cómo se identifica quien usa el conector | Lo que enseña |
|---|---|---|---|
| FreePBX | GraphQL | Clave fija del conector; el conector entra a la central con OAuth entre máquinas | Descubrir el esquema solo, confirmar antes de escribir y aplicar la configuración al final |
| Bitrix24 | REST | OAuth: cada persona inicia sesión con su usuario | Puente OAuth, filtro por dominio de correo, sesiones cifradas |
| Freshsales | REST | Clave fija del conector | Credenciales mínimas, modo solo lectura, la forma más simple de empezar |

## Resumen de los pasos

1. Decidir qué debe poder hacer Claude y qué no.
2. Leer la API de la plataforma.
3. Crear credenciales con permisos mínimos.
4. Elegir el SDK y el transporte (servidor remoto, Streamable HTTP).
5. Diseñar pocas herramientas, claras y con respuestas cortas.
6. Separar lectura de escritura (pistas, modo `READ_ONLY`, confirmación).
7. Proteger el servidor (OAuth o clave, nunca en la URL).
8. Probar con una API simulada y por el protocolo MCP real.
9. Desplegar con Docker y variables de entorno.
10. Conectarlo en Claude como conector personalizado.
11. Operar: registros sin secretos, rotación de claves, cambios documentados.

## La plantilla

```bash
cd projects/02-mcp-connectors-guide/template
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest          # 22 tests: cliente, servidor por protocolo MCP y autenticación
```

Trae un servidor MCP funcional con 4 herramientas (`search_contacts`, `get_contact`, `add_note`, `crm_request`), modo solo lectura, autenticación por clave, un CRM ficticio, Dockerfile y las instrucciones para adaptarlo. Está probada de punta a punta: un cliente MCP real se conecta por HTTP, llama a una herramienta con la clave correcta y es rechazado con una incorrecta.

## Seguridad

Ningún ejemplo trae claves, dominios ni datos reales. Los puntos que cada quien debe reemplazar están marcados como `CAMBIAR AQUÍ` o `CHANGE HERE`. Si adaptas estos ejemplos a tu empresa, no subas a un repositorio público tu `.env`, tus exports ni capturas de pantalla con claves, y regenera cualquier clave que haya salido en una captura.

## Licencia

MIT, ver [LICENSE](../../LICENSE).
