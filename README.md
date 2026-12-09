# AI & Automation Portfolio

Prototipos de automatizaciones, agentes de voz con IA e integraciones para atención al cliente y ventas.

> Prototipos basados en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

*English: prototypes of AI voice agents, workflow automations and CRM/PBX integrations, based on real production implementations. All names, data and configuration values are fictional.*

## Proyectos

| # | Proyecto | Tipo | Stack | Qué resuelve |
|---|---|---|---|---|
| 01 | [Voice callback scheduler](projects/01-voice-callback-scheduler) | Agente de voz · Automatización | TypeScript, n8n | Convierte "llámame mañana por la tarde" en una fecha exacta, en la zona horaria del contacto, y programa la rellamada. 30 tests. |
| 02 | [Guía de conectores MCP](projects/02-mcp-connectors-guide) | Integración · Guía + plantilla | Python, MCP, FreePBX, Bitrix24, Freshsales | Cómo conectar Claude a un CRM o una central telefónica, paso a paso, con tres ejemplos y una plantilla que corre con una API simulada. ES / EN. 22 tests. |

## Próximamente

- Agente de voz para agendar citas con herramientas conectadas a una agenda.
- Guía de auditoría y mantenimiento de flujos de automatización.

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
