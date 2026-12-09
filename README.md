# AI & Automation Portfolio

Prototipos de automatizaciones, agentes de voz con IA e integraciones para atención al cliente y ventas.

> Prototipos basados en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

*English: prototypes of AI voice agents, workflow automations and CRM/PBX integrations, based on real production implementations. All names, data and configuration values are fictional.*

## Proyectos

| # | Proyecto | Tipo | Stack | Qué resuelve |
|---|---|---|---|---|
| 01 | [Voice callback scheduler](projects/01-voice-callback-scheduler) | Agente de voz · Automatización | TypeScript, n8n | Convierte "llámame mañana por la tarde" en una fecha exacta, en la zona horaria del contacto, y programa la rellamada. 30 tests. |
| 02 | [Guía de conectores MCP](projects/02-mcp-connectors-guide) | Integración · Guía + plantilla | Python, MCP, FreePBX, Bitrix24, Freshsales | Cómo conectar Claude a un CRM o una central telefónica, paso a paso, con tres ejemplos y una plantilla que corre con una API simulada. ES / EN. 22 tests. |
| 03 | [Agente de voz para citas médicas](projects/03-medical-appointments-voice-agent) | Agente de voz · Integración | TypeScript, n8n | 8 herramientas para agendar citas por teléfono: corrige los IDs que el modelo copia mal, reintenta solo ante 5xx y agenda sin duplicar. Incluye flujo n8n importable. Prompt e instructivo ES / EN. 48 tests. |
| 04 | [Auditoría de flujos de automatización](projects/04-automation-audit-guide) | Proceso · Guía + herramientas | TypeScript, n8n | Método para auditar flujos, un auditor de flujos n8n exportados (GET con cuerpo, continuar ante fallo, claves escritas) y un cruce de citas prometidas contra el calendario. Checklist e informe ES / EN. 26 tests. |
| 05 | [Agendamiento de entrevistas con agente de voz](projects/05-interview-scheduling-voice-agent) | Agente de voz · Integración | TypeScript | Reserva con la respuesta real del calendario (cuenta de respaldo, sin confirmar de más) y llamada al candidato justo a la hora de su cita: lee la agenda .ics, convierte zonas horarias y detecta cancelaciones y cambios. Guía y prompts ES / EN. 40 tests. |
| 06 | [Guía de prompts para agentes de voz](projects/06-voice-agent-prompt-guide) | Agente de voz · Guía + herramienta | TypeScript | Reglas probadas en producción con ejemplos antes / después (anuncio = acción, transferencia real, no confirmar de más, IDs exactos, pronunciaciones), plantilla base y un revisor que marca lo que le falta a un prompt. ES / EN. 13 tests. |

## Cómo está organizado

```
projects/
└── NN-nombre-del-proyecto/
    ├── README.md      problema, diagrama, cómo funciona y cómo correrlo
    ├── docs/          instructivos y guías paso a paso
    ├── src/ test/     código y tests
    └── n8n/           flujos importables, con los puntos a cambiar marcados "CAMBIAR AQUÍ"
```

Cada proyecto se instala y se prueba por separado. Los flujos no traen credenciales: las claves y URLs son marcadores que cada quien reemplaza por los suyos.

## Licencia

MIT, ver [LICENSE](LICENSE).
