# 09 · Pruebas de regresión para agentes de voz

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: las llamadas de ejemplo están inventadas y no vienen de ninguna llamada real.

**En una línea:** revisa transcripciones de llamadas contra reglas de comportamiento (no confirmar sin la herramienta, no inventar IDs, transferir de verdad, no entrar en bucle) para que un fallo corregido no vuelva sin que nadie lo note.

Un prompt se arregla, funciona unos días y un cambio posterior vuelve a romper lo mismo. Casi nadie prueba un agente de voz como se prueba el código. Este proyecto trata cada llamada como un caso de prueba: una transcripción con las herramientas que se llamaron y lo que respondieron, 8 reglas que se pueden comprobar, y escenarios que dicen qué violaciones **deben** aparecer (o ninguna). Corre en CI como cualquier otra prueba.

*English summary: regression tests for voice agents. It checks call transcripts (turns, tool calls, tool results, transfers) against 8 verifiable behavior rules: never claim a booking without the tool's ok, never use an ID that no tool returned, really execute an announced transfer, obey transferToHuman, ask before writing, no loops, short turns, one question per turn. Scenarios can declare the violations they must produce, so it works as a test suite for the checker and for your own fixes. Zero dependencies, 17 tests, docs in Spanish and English, fictional data only.*

## Cómo funciona

```mermaid
flowchart LR
    A[Transcripción JSON<br/>turnos, herramientas,<br/>transferencias] --> B[parseTranscript<br/>valida y dice el turno exacto]
    B --> C[8 reglas<br/>checkTranscript]
    C --> D{¿Tiene expect?}
    D -- sí --> E[Prueba: las violaciones<br/>deben coincidir exacto]
    D -- no --> F[Revisión: reporta<br/>y falla si hay algo grave]
    E --> G[Informe ES/EN<br/>código 0 o 1]
    F --> G
```

## Qué incluye

- **`docs/`**: [las reglas que se revisan](docs/es/01-reglas-que-se-revisan.md) (qué comprueba cada una y sus límites) y [cómo escribir escenarios y usarlos con llamadas reales](docs/es/02-escribir-escenarios.md).
- **`src/rules.ts`**: las 8 reglas, con gravedad y mensajes en español e inglés.
- **`src/transcript.ts`**: lectura y validación del JSON, con el turno exacto del error.
- **`src/runner.ts`**: `checkTranscript`, `runScenario` y `runAll`.
- **`scripts/run.ts`**: línea de comandos para un archivo o una carpeta; código 1 si algo falla, 2 si un archivo está mal.
- **`examples/scenarios/`**: 9 llamadas ficticias: dos correctas (una en inglés) y siete con un fallo típico cada una.
- **17 tests**, incluido uno que garantiza que los escenarios de ejemplo cubren cada regla.

## Cómo se ve

![`npm run scenarios`: nueve llamadas ficticias, cada una con las violaciones que debe producir](docs/img/scenarios.svg)

*`npm run scenarios`: dos llamadas limpias y siete con el fallo que cada una debe provocar.*

## Probarlo

```bash
npm install
npm test                 # 17 tests
npm run scenarios        # corre los 9 escenarios de ejemplo
npm run scenarios:en     # el mismo informe en inglés
node scripts/run.ts mis-llamadas/        # tus transcripciones (sin datos de personas)
```

Requiere Node 22.18 o superior.

## Relación con otros proyectos

- Las reglas son las del [prompt del 06](../06-voice-agent-prompt-guide), comprobadas sobre llamadas hechas. Una violación `confirma-sin-herramienta` es lo que el [proyecto 07](../07-voice-agent-call-metrics) cuenta como «cita fantasma».
- El formato de herramientas y respuestas (`ok`, `code`, `transferToHuman`) es el de las herramientas del [proyecto 03](../03-medical-appointments-voice-agent).

## Documentación

| Español | English |
|---|---|
| [Reglas que se revisan](docs/es/01-reglas-que-se-revisan.md) | [Rules checked](docs/en/01-rules-checked.md) |
| [Escribir escenarios](docs/es/02-escribir-escenarios.md) | [Writing scenarios](docs/en/02-writing-scenarios.md) |
