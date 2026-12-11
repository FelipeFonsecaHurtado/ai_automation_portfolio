# 07 · Métricas de llamadas de un agente de voz

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: las llamadas del ejemplo se generan con un programa y no vienen de ninguna llamada real.

**En una línea:** lee un CSV de llamadas y dice cuántas terminan en cita **real**, en transferencia o en error, y marca las citas que el agente confirmó sin que la herramienta respondiera.

El porcentaje de citas agendadas es la métrica que más se mira en un agente de voz, y la que más engaña: sale de lo que el agente *dijo*, no de lo que la herramienta *hizo*. Este proyecto cruza las dos cosas, cuenta las "citas fantasma", las transferencias que nadie contestó, los bucles y los errores de herramienta, y termina con una lista corta de qué mirar primero.

*English summary: reads a CSV of voice-agent calls and reports how many end in a real booking, a transfer or an error. It cross-checks what the agent said against what the booking tool did to find "ghost bookings", and flags unanswered transfers, loops and tool errors with a short "look at these first" list. Zero dependencies, 18 tests, docs in Spanish and English, fictional data only.*

## Cómo funciona

```mermaid
flowchart LR
    A[CSV de llamadas<br/>export de la evaluación] --> B[parseCalls<br/>filas malas se reportan por línea]
    B --> C[computeMetrics]
    C --> D[Citas, transferencias,<br/>errores, bucles]
    C --> E[Cruce: ¿dijo que agendó<br/>y la herramienta no?]
    D --> F[evaluate: avisos<br/>alta / media / baja]
    E --> F
    F --> G[Informe ES/EN<br/>código 1 si hay aviso alto]
```

## Qué incluye

- **`docs/`**: [qué medir y por qué](docs/es/01-que-medir.md) (cada métrica, la pregunta que contesta y los límites de los avisos) y [formato del CSV](docs/es/02-formato-del-csv.md).
- **`src/csv.ts`**: lector de CSV y validación por línea; una fila mala no detiene el análisis.
- **`src/metrics.ts`**: `computeMetrics` y `evaluate`, con límites configurables.
- **`src/report.ts`**: informe en español o inglés.
- **`src/demoData.ts`**: generador de llamadas ficticias con semilla fija; produce `examples/calls-demo.csv`.
- **`scripts/report.ts`**: línea de comandos; termina con código 1 si hay un aviso grave (sirve en un cron o en CI).
- **18 tests**.

## Cómo se ve

![`npm run report`: 150 llamadas ficticias, con citas fantasma y transferencias sin respuesta](docs/img/report.svg)

*`npm run report`: 150 llamadas ficticias; el informe termina con lo que hay que mirar primero.*

## Probarlo

```bash
npm install
npm test                  # 18 tests
npm run report            # informe de las 150 llamadas ficticias
npm run report:en         # el mismo informe en inglés
node scripts/report.ts mis-llamadas.csv      # tus llamadas (CSV; ver el formato)
npm run demo-data         # regenera el CSV de ejemplo (siempre sale igual)
```

Requiere Node 22.18 o superior. Para usar tus datos exporta las llamadas con las columnas de [`docs/es/02-formato-del-csv.md`](docs/es/02-formato-del-csv.md) y **sin teléfonos ni nombres**: las métricas no los necesitan.

## Relación con otros proyectos

- Las citas fantasma son el síntoma de la regla «no confirmes sin respuesta de la herramienta» de la [guía de prompts (06)](../06-voice-agent-prompt-guide).
- El cruce entre lo que dijo el agente y lo que hay en el calendario, hecho a mano sobre registros, está en la [auditoría (04)](../04-automation-audit-guide); aquí se automatiza con los campos que ya da la evaluación.

## Documentación

| Español | English |
|---|---|
| [Qué medir](docs/es/01-que-medir.md) | [What to measure](docs/en/01-what-to-measure.md) |
| [Formato del CSV](docs/es/02-formato-del-csv.md) | [CSV format](docs/en/02-csv-format.md) |
