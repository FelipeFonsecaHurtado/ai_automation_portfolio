# 03 · Agente de voz para agendar citas médicas

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

**En una línea:** 10 herramientas para agendar, cancelar y reagendar citas por teléfono que resisten lo que hace un modelo de verdad: IDs mal copiados, errores del servidor y reintentos (63 tests).

Un paciente llama para pedir cita. Hoy lo atiende un operador que busca al paciente, revisa la agenda del doctor y agenda. Este proyecto muestra cómo lo hace un **agente de voz con IA** con 10 herramientas conectadas a la agenda, y sobre todo cómo se hacen **confiables** esas herramientas, que es donde suelen fallar:

- Los modelos de lenguaje **copian mal los identificadores largos** (UUID de 36 caracteres) y la agenda responde 403 o error de validación. Aquí cada ID se valida contra el catálogo y se corrige cuando hay una única respuesta; si hay duda, no adivina y transfiere.
- Los proveedores fallan a veces. Aquí **solo se reintenta ante errores 5xx**, y **agendar es idempotente**, así que reintentar nunca duplica la cita.
- **Cancelar y reagendar** son seguros: el ID de la cita se busca solo entre las citas de ese paciente (nunca se toca la de otra persona), un horario ocupado no mueve la cita actual y reintentar nunca deja dos citas ni ninguna.
- Un **409 al crear un paciente** no siempre es un error: puede ser que la primera creación sí se aplicó. Se trata como "ya existe".

*English summary: mid-call tools for an AI voice agent that books medical appointments. 10 webhook tools (book, cancel, reschedule), ID repair for UUIDs the LLM copies wrong, retries only on 5xx, idempotent booking, 409-as-"already exists" handling. Zero runtime dependencies, 63 tests, runs against an in-memory fake scheduling API. Docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart LR
    A[Paciente llama] --> B[Agente de voz<br/>prompt + 10 herramientas]
    B -- webhook síncrono<br/>POST /tools/nombre --> C[Servidor de herramientas<br/>src/server.ts]
    C --> D[Corregir IDs<br/>idRepair.ts]
    D --> E[Proveedor de agenda<br/>reintento solo 5xx]
    E --> C
    C -- JSON: ok, código,<br/>transferToHuman --> B
    B -- si falla --> F[Transferir a una persona]
```

| Herramienta | Qué hace |
|---|---|
| `get_clinic_context` | Clínica, fecha de hoy, doctores y tipos de cita |
| `get_doctor_id` | Nombre que dijo el paciente → ID del doctor |
| `check_availability` | Horarios libres de un doctor |
| `check_availability_multiple` | Horarios de varios doctores (p. ej. cualquier cardiólogo) |
| `find_patient` | Busca por documento |
| `create_patient` | Crea; un 409 se trata como "ya existe" |
| `find_appointment` | Citas de un paciente |
| `create_appointment` | Corrige doctor y tipo de cita, agenda con reintento seguro |
| `cancel_appointment` | Cancela una cita **de ese paciente** (corrige el ID entre sus citas); reintentar es seguro: un 404 es «ya cancelada» |
| `reschedule_appointment` | Comprueba que el horario nuevo esté libre y mueve la cita con el mismo ID; si está ocupado no toca la actual y ofrece otros horarios |

## Qué incluye

- **`src/idRepair.ts`**: corrección de IDs en tres niveles (exacto, casi igual, inicio/final). Si el inicio apunta a un tipo y el final a otro, lo marca como ambiguo.
- **`src/retry.ts`**: reintento con espera creciente, solo para 5xx.
- **`src/tools.ts`**: las 10 herramientas. Todas responden `{ ok, code, data, corrections, transferToHuman }`.
- **`src/server.ts`**: webhook HTTP con secreto compartido, sin dependencias.
- **`src/fakeProvider.ts`**: agenda simulada en memoria que permite inyectar fallas (incluida la peor: "se aplicó y aun así dio error").
- **`src/httpProvider.ts`**: cliente de ejemplo para una API REST real, con los puntos a cambiar marcados `CAMBIAR AQUÍ`.
- **`n8n/create-appointment.workflow.json`**: la misma herramienta `create_appointment` como flujo n8n importable, generado desde el código (`npm run build`).
- **`tools/tool-definitions.json`**: definición de las herramientas para pegar en tu plataforma de voz.
- **`docs/`**: prompt del agente, instructivo paso a paso y plantilla de registro de cambios, en español e inglés.
- **63 tests** que cubren cada regla anterior.

## Cómo se ve

![`npm run demo`: un ID mal copiado se corrige y un 409 se trata como «ya existe»](docs/img/demo.svg)

*`npm run demo`: un ID mal copiado se corrige y un 409 se trata como «ya existe».*

![`npm run demo:changes`: reagendar a un horario ocupado no mueve la cita; cancelar nunca toca la de otra persona](docs/img/demo-changes.svg)

*`npm run demo:changes`: reagendar a un horario ocupado no mueve la cita, cancelar nunca toca la de otra persona y un 500 que sí se aplicó no deja la agenda a medias.*

## Probarlo

```bash
npm install
npm test            # 63 tests
npm run demo        # simula una llamada con errores típicos
npm run demo:changes  # cancelar y reagendar con los mismos problemas
```

Requiere Node 22.18 o superior. Para correr el servidor:

```bash
cp .env.example .env     # reemplaza los valores CAMBIAR_AQUI
WEBHOOK_SECRET=un-secreto-largo-y-aleatorio npm start
curl -X POST localhost:8080/tools/get_doctor_id \
  -H "x-webhook-secret: un-secreto-largo-y-aleatorio" \
  -d '{"doctorName":"Herrera"}'
```

## Documentación

| Español | English |
|---|---|
| [Prompt del agente](docs/es/01-prompt-del-agente.md) | [Agent prompt](docs/en/01-agent-prompt.md) |
| [Instructivo paso a paso](docs/es/02-instructivo.md) | [Step-by-step guide](docs/en/02-guide.md) |
| [Registro de cambios (plantilla)](docs/es/03-registro-de-cambios.md) | [Change log (template)](docs/en/03-change-log.md) |
| [Flujo n8n](docs/es/04-flujo-n8n.md) | [n8n flow](docs/en/04-n8n-flow.md) |
