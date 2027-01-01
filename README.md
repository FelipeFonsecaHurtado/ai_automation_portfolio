# AI & Automation Portfolio

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

Prototipos de automatizaciones, agentes de voz con IA e integraciones para atención al cliente y ventas.

> Prototipos basados en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

*English: prototypes of AI voice agents, workflow automations and CRM/PBX integrations, based on real production implementations. All names, data and configuration values are fictional.*

**Pruébalo sin instalar nada:** [revisor de prompts para agentes de voz](https://felipefonsecahurtado.github.io/ai_automation_portfolio/prompt-checker/) (ES/EN, corre en tu navegador).

## Proyectos

| # | Proyecto | Tipo | Stack | Qué resuelve |
|---|---|---|---|---|
| 01 | [Voice callback scheduler](projects/01-voice-callback-scheduler) | Agente de voz · Automatización | TypeScript, n8n | Convierte "llámame mañana por la tarde" en una fecha exacta, en la zona horaria del contacto, y programa la rellamada. 35 tests. |
| 02 | [Guía de conectores MCP](projects/02-mcp-connectors-guide) | Integración · Guía + plantilla | Python, MCP, FreePBX, Bitrix24, Freshsales | Cómo conectar Claude a un CRM o una central telefónica, paso a paso, con tres ejemplos y una plantilla que corre con una API simulada. ES / EN. 22 tests. |
| 03 | [Agente de voz para citas médicas](projects/03-medical-appointments-voice-agent) | Agente de voz · Integración | TypeScript, n8n | 10 herramientas para agendar, cancelar y reagendar citas por teléfono: corrige los IDs que el modelo copia mal, reintenta solo ante 5xx, agenda sin duplicar y nunca toca la cita de otra persona. Incluye flujo n8n importable. Prompt e instructivo ES / EN. 63 tests. |
| 04 | [Auditoría de flujos de automatización](projects/04-automation-audit-guide) | Proceso · Guía + herramientas | TypeScript, n8n | Método para auditar flujos, un auditor de flujos n8n exportados (GET con cuerpo, continuar ante fallo, claves escritas) y un cruce de citas prometidas contra el calendario. Checklist e informe ES / EN. 26 tests. |
| 05 | [Agendamiento de entrevistas con agente de voz](projects/05-interview-scheduling-voice-agent) | Agente de voz · Integración | TypeScript | Reserva con la respuesta real del calendario (cuenta de respaldo, sin confirmar de más) y llamada al candidato justo a la hora de su cita: lee la agenda .ics, convierte zonas horarias y detecta cancelaciones y cambios. Guía y prompts ES / EN. 45 tests. |
| 06 | [Guía de prompts para agentes de voz](projects/06-voice-agent-prompt-guide) | Agente de voz · Guía + herramienta | TypeScript | Reglas probadas en producción con ejemplos antes / después (anuncio = acción, transferencia real, no confirmar de más, IDs exactos, pronunciaciones), plantilla base y un revisor que marca lo que le falta a un prompt. ES / EN. 18 tests. **[Pruébalo en el navegador →](https://felipefonsecahurtado.github.io/ai_automation_portfolio/prompt-checker/)** |
| 07 | [Métricas de llamadas de un agente de voz](projects/07-voice-agent-call-metrics) | Agente de voz · Herramienta | TypeScript | Lee un CSV de llamadas y mide cuántas terminan en cita real, transferencia o error. Detecta las «citas fantasma» (el agente dijo que agendó y la herramienta no), transferencias sin respuesta y bucles, y avisa qué mirar primero. ES / EN. 18 tests. |
| 08 | [Comparar la configuración de una central](projects/08-pbx-config-diff-recovery) | Telefonía · Herramienta + guía | TypeScript | Compara dos inventarios de una central (FreePBX/Asterisk) y dice qué se borró, agregó o cambió. Arma un plan para recuperar lo borrado separando lo restaurado, lo deducido de objetos hermanos (a verificar) y lo que hay que preguntar; nunca muestra secretos. ES / EN. 13 tests. |
| 09 | [Pruebas de regresión para agentes de voz](projects/09-voice-agent-scenario-tests) | Agente de voz · Herramienta | TypeScript | Revisa transcripciones de llamadas contra 8 reglas de comportamiento (no confirmar sin la herramienta, no inventar IDs, transferir de verdad, no entrar en bucle). Los escenarios declaran las violaciones que deben aparecer, así un fallo corregido no vuelve sin que se note. Corre en CI. ES / EN. 17 tests. |
| 10 | [Calculadora de costo de un agente de voz](projects/10-voice-agent-cost-calculator) | Agente de voz · Herramienta | TypeScript | Calcula cuánto cuesta una llamada con agente frente a solo personas, contando transferencias (se pagan dos veces), citas fantasma y ocupación humana real. Da ahorro, costo por cita, punto de equilibrio, recuperación y hasta qué tasa de transferencias conviene, y dice cuándo no conviene. Puede medir las tasas en un CSV de llamadas (el del 07). Precios inventados. ES / EN. 22 tests. |
| 11 | [Dimensionador de personal con Erlang C](projects/11-erlang-staffing-calculator) | Call center · Herramienta | TypeScript | Calcula cuántas personas hacen falta por franja horaria para cumplir un nivel de servicio (Erlang C), con tope de ocupación y shrinkage, y cuánta gente menos se programa si un agente de voz contesta primero. Dice sus límites y explica cómo contrastarlo con otras calculadoras. Datos inventados. ES / EN. 23 tests. |
| 12 | [Prompts modelo para agentes de voz](projects/12-voice-agent-prompt-templates) | Agente de voz · Plantillas | Markdown · TypeScript | Cinco prompts listos para adaptar (ventas, precalificar leads, soporte nivel 1, atención al cliente, confirmación de citas), cada uno en dos versiones: plantilla para copiar y pegar con marcas «CAMBIA AQUÍ» y ejemplo ya lleno. Siguen una guía de 13 secciones indispensables y un validador las comprueba. Con 20 llamadas de prueba revisadas con el proyecto 09. Negocios inventados. ES / EN. 39 tests. |
| 13 | [Reporte diario automático con skill](projects/13-automated-report-skill) | Automatización · IA | TypeScript · SQLite | En vez de pedirle a la IA «el reporte de ayer» todos los días: el código lee una base, valida que los datos estén completos y calcula el reporte siempre igual; la IA solo redacta el resumen con una skill (ES/EN) y un verificador comprueba que no inventó ninguna cifra. Si los datos no son confiables, no hay reporte. Base de datos inventada. ES / EN. 54 tests. |
| 14 | [Mesa de soporte con IA en n8n](projects/14-n8n-ai-support-desk) | Automatización · IA · CRM | n8n · Claude · TypeScript | Flujo de n8n importable: cuando entra un caso de post venta al CRM, identifica al cliente por su correo, le pide a Claude un borrador con formato fijo y el código decide si se envía, si el caso cambia de etapa o si lo atiende una persona. Oculta datos privados antes de la IA, bloquea temas prohibidos y no da un caso por resuelto sin un correo del equipo. Viene en modo borrador. Copia de demostración: no se ha importado en n8n y el original aún no tiene resultados; el código de cada nodo se prueba fuera de n8n con respuestas de IA simuladas. Clientes y casos inventados. ES / EN. 92 tests. |

### Projects at a glance (English)

| # | Project | What it solves |
|---|---|---|
| 01 | [Voice callback scheduler](projects/01-voice-callback-scheduler) | Turns "call me tomorrow afternoon" into an exact callback time in the contact's time zone (daylight saving safe) and schedules the call. n8n flow, 35 tests. |
| 02 | [MCP connectors guide](projects/02-mcp-connectors-guide) | Step-by-step guide (ES/EN) to connect Claude to a CRM or phone system, three examples and a runnable template with a mock API. 22 tests. |
| 03 | [Medical appointments voice agent](projects/03-medical-appointments-voice-agent) | Ten tools to book, cancel and reschedule appointments by phone: repairs IDs the model miscopies, retries only 5xx, idempotent booking, never touches another patient's appointment. Importable n8n flow, prompt and guide ES/EN. 63 tests. |
| 04 | [Automation audit guide](projects/04-automation-audit-guide) | Method to audit workflows, a static auditor for exported n8n flows (GET with body, silent failures, hard-coded keys) and a promised-vs-calendar cross-check. 26 tests. |
| 05 | [Interview scheduling voice agent](projects/05-interview-scheduling-voice-agent) | Booking with the calendar's real answer (backup account, never over-confirms) and a call at the exact appointment time: reads .ics, converts time zones, detects cancellations and changes. 45 tests. |
| 06 | [Voice-agent prompt guide](projects/06-voice-agent-prompt-guide) | Production-tested prompt rules with before/after examples, a base template and a checker that flags what a prompt is missing (and contradictory instructions). ES/EN. 18 tests. **[Try it in your browser →](https://felipefonsecahurtado.github.io/ai_automation_portfolio/prompt-checker/)** |
| 07 | [Voice agent call metrics](projects/07-voice-agent-call-metrics) | Reads a CSV of calls and measures how many end in a real booking, a transfer or an error. Finds "ghost bookings" (agent said it booked, the tool did not), unanswered transfers and loops, and says what to look at first. ES/EN. 18 tests. |
| 08 | [PBX configuration diff and recovery](projects/08-pbx-config-diff-recovery) | Compares two PBX inventories and reports what was removed, added or changed, then plans how to recover what was deleted: restored values, values deduced from sibling objects (to verify) and what to ask. Never shows secrets. ES/EN. 13 tests. |
| 09 | [Voice agent regression tests](projects/09-voice-agent-scenario-tests) | Checks call transcripts against 8 behavior rules (no booking claims without the tool's ok, no invented IDs, real transfers, no loops). Scenarios declare the violations they must produce, so a fixed failure cannot come back unnoticed. Runs in CI. ES/EN. 17 tests. |
| 10 | [Voice agent cost calculator](projects/10-voice-agent-cost-calculator) | Computes what a call costs with an agent versus people only, counting transfers (paid twice), ghost bookings and real human occupancy. Reports savings, cost per booking, break-even, payback and the transfer rate beyond which it stops paying off, and says when it does not. It can measure the rates from a call CSV (the one from 07). Made-up prices. ES/EN. 22 tests. |
| 11 | [Erlang C staffing calculator](projects/11-erlang-staffing-calculator) | Computes how many people are needed per time slot to meet a service level (Erlang C), with an occupancy cap and shrinkage, and how many fewer people are scheduled if a voice agent answers first. It states its limits and explains how to compare it with other calculators. Made-up data. ES/EN. 23 tests. |
| 12 | [Model prompts for voice agents](projects/12-voice-agent-prompt-templates) | Five ready-to-adapt prompts (sales, lead qualification, level 1 support, customer service, appointment confirmation), each in two versions: a copy-and-paste template with “CHANGE HERE” marks and a filled-in example. They follow a guide of 13 indispensable sections and a validator checks them. With 20 test calls checked with project 09. Made-up businesses. ES/EN. 39 tests. |
| 13 | [Automated daily report with a skill](projects/13-automated-report-skill) | Instead of asking an AI for “yesterday's report” every day: code reads a database, validates the data is complete and calculates the report the same way every time; the AI only writes the summary using a skill (ES/EN) and a verifier checks it invented no figure. If the data is unreliable, there is no report. Made-up database. ES/EN. 54 tests. |
| 14 | [AI support desk in n8n](projects/14-n8n-ai-support-desk) | Importable n8n flow: when a post-sales case enters the CRM it identifies the customer by email, asks Claude for a draft in a fixed format and lets code decide whether to send it, move the case or hand it to a person. Hides private data before the AI, blocks forbidden topics and never treats a case as solved without a team email. Ships in draft mode. Demo copy: not imported into n8n yet and the original has no results; every node's code is tested outside n8n with simulated AI answers. Made-up customers and cases. ES/EN. 92 tests. |

## Cómo está organizado

```
projects/
└── NN-nombre-del-proyecto/
    ├── README.md      problema, diagrama, cómo funciona y cómo correrlo
    ├── docs/          instructivos y guías paso a paso
    ├── src/ test/     código y tests
    └── n8n/           flujos importables, con los puntos a cambiar marcados "CAMBIAR AQUÍ"
docs/              páginas web del portafolio (GitHub Pages), p. ej. el revisor de prompts
tools/             generador de las capturas de terminal de los README
```

Cada proyecto se instala y se prueba por separado. Los flujos no traen credenciales: las claves y URLs son marcadores que cada quien reemplaza por los suyos.

## Licencia

MIT, ver [LICENSE](LICENSE).
