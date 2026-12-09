# 05 · Agendamiento de entrevistas con un agente de voz

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

**En una línea:** reserva con la respuesta real del calendario y llama al candidato justo a la hora de su cita, en su zona horaria (45 tests).

Un proceso de selección con agente de voz tiene dos momentos delicados, y los dos fallan en silencio si no se diseñan con cuidado:

1. **Reservar la entrevista.** Si la herramienta no espera el resultado del calendario, el agente recibe una respuesta vacía y **confirma citas que el calendario rechazó**. Aquí la herramienta devuelve siempre la respuesta real, con un mensaje pensado para el modelo ("NO confirmes, ofrece otro horario"), usa una cuenta de respaldo si la principal llega al límite de la API y **no reintenta los errores 400** (que solo hacen esperar al candidato).
2. **Llamar a la hora de la cita.** Un marcador de campañas recorre listas; no sabe de citas ni de zonas horarias. Aquí se lee la agenda (.ics), se convierte la hora de la cita a la zona del candidato y se programa la llamada **para el instante exacto**. Además detecta cancelaciones y cambios de hora para no llamar a quien ya no tiene cita.

*English summary: two building blocks for interview scheduling with an AI voice agent. (1) A booking tool that returns the calendar's real answer, falls back to a second account on rate limits, never retries 400s and tells the model what NOT to confirm. (2) A planner that reads an .ics agenda, converts times between time zones (calendar in one, candidate in another), schedules each call for the exact appointment time and diffs plans to cancel or move calls when appointments change. Zero dependencies, 45 tests, docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart TD
    subgraph A[1 · Reservar]
        A1[Agente de voz<br/>consulta disponibilidad] --> A2[Candidato elige un horario]
        A2 --> A3[bookInterview<br/>horario ∈ disponibilidad]
        A3 --> A4[Cuenta principal]
        A4 -- 429 · 5xx · sin respuesta --> A5[Cuenta de respaldo]
        A4 -- 2xx --> A6[Reservada: confirmar]
        A4 -- 400 · 409 --> A7[No confirmar:<br/>ofrecer otro horario]
        A5 -- 2xx --> A6
        A5 -- falla --> A8[No confirmar:<br/>una persona lo contactará]
    end
    subgraph B[2 · Llamar a la hora]
        B1[Agenda .ics] --> B2[parseIcs]
        B2 --> B3[planCalls<br/>zona horaria · teléfono · omitir]
        B3 --> B4[diffPlans<br/>crear · mover · cancelar]
        B4 --> B5[Esperar hasta la hora<br/>y llamar al candidato]
    end
```

## Qué incluye

- **`src/booking.ts`**: `bookInterview`, la herramienta de reserva con respuesta real, cuenta de respaldo y tiempo máximo.
- **`src/ics.ts`**: lector de agendas `.ics` (zonas horarias, líneas largas, estado, asistente, teléfono).
- **`src/timezone.ts`**: conversión entre zonas con horario de verano, sin librerías.
- **`src/planCalls.ts`**: `planCalls` (qué llamadas programar y cuáles omitir, con el motivo) y `diffPlans` (cancelar y reagendar sin duplicar).
- **`src/phone.ts`**: teléfonos a formato E.164.
- **`examples/agenda.ics`**: agenda ficticia con una cita cancelada, una sin teléfono, una pasada y una recurrente.
- **`docs/`**: guía de diseño y prompts, en español e inglés.
- **Fechas imposibles y cambios de hora:** un evento con fecha inexistente queda «sin hora» y se omite con su motivo, no se mueve a otro día; una hora que no existe en el salto de primavera (2:30) se corre a la 3:30; una que ocurre dos veces en otoño toma la primera.
- **45 tests**.

## Cómo se ve

![`npm run plan`: qué llamadas programar y cuáles omitir, con el motivo](docs/img/plan.svg)

*`npm run plan`: qué llamadas programar y cuáles omitir, con el motivo.*

## Probarlo

```bash
npm install
npm test        # 45 tests
npm run plan    # lee la agenda de ejemplo y muestra a quién llamar y a qué hora
```

Requiere Node 22.18 o superior. Con tu propia agenda exportada de tu calendario:

```bash
node scripts/plan.ts mi-agenda.ics America/Los_Angeles America/Bogota
#                    archivo       zona del candidato    zona del calendario
```

## Documentación

| Español | English |
|---|---|
| [Guía de diseño](docs/es/01-guia-de-diseno.md) | [Design guide](docs/en/01-design-guide.md) |
| [Prompts y mensajes para el agente](docs/es/02-prompts-y-mensajes.md) | [Prompts and agent messages](docs/en/02-prompts-and-messages.md) |
