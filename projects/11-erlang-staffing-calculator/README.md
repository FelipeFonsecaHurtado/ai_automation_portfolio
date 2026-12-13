# 11 · Dimensionador de personal con Erlang C

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: **todos los números de los ejemplos están inventados**; cámbialos por los tuyos.

**En una línea:** calcula cuántas personas hacen falta en cada franja horaria para contestar las llamadas de un call center con el nivel de servicio que tú eliges, y cuánta gente menos se programa si un agente de voz contesta primero.

Las llamadas no llegan parejas: a las 10:00 llega el triple que a las 19:00. Programar con el promedio del día deja la mañana ahogada y la tarde ociosa. La calculadora usa **Erlang C** franja por franja, con el tope de ocupación y el *shrinkage* (pausas, formación, ausencias) que el cálculo de manual suele olvidar, y compara con un escenario donde un agente de voz atiende primero y transfiere una parte.

*English summary: how many people are needed in each time slot to answer a call center's calls at a target service level (Erlang C), with an occupancy cap, shrinkage and a comparison with a voice agent that answers first and transfers part of the calls. It states its limits (Erlang C ignores callers who hang up), it is checked against an independent implementation, and the docs explain how to compare it with other calculators. All numbers in the examples are made up. Zero dependencies, 23 tests, docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart LR
    A[Escenario JSON<br/>llamadas al día, horario,<br/>TMO, objetivo, shrinkage] --> B[parseScenario<br/>todos los errores de una vez]
    B --> C[callsPerInterval<br/>reparte las llamadas por franja]
    C --> D[Erlang C por franja<br/>erlangs, personas en línea]
    D --> E[Shrinkage<br/>personas a programar]
    B --> F[Agente de voz opcional<br/>menos llamadas, otro TMO]
    F --> D
    E --> G[Informe ES/EN<br/>pico, horas y costo<br/>solo personas vs con agente]
```

## Qué incluye

- **`docs/`**: [el modelo paso a paso](docs/es/01-el-modelo.md) (fórmulas y qué no creerle), [campos del escenario](docs/es/02-escenario.md) (de dónde sacar cada número real) y [por qué esta calculadora y cómo contrastarla con otras](docs/es/03-por-que-y-como-contrastar.md).
- **`src/erlang.ts`**: Erlang B por recurrencia, probabilidad de espera, nivel de servicio, espera media y personas necesarias.
- **`src/staffing.ts`**: reparte las llamadas por franja y arma el plan; compara con un agente de voz.
- **`src/scenario.ts`**: validación que lista todos los problemas a la vez.
- **`src/report.ts`**: informe en español o inglés.
- **`scripts/plan.ts`**: línea de comandos; código 2 si el escenario tiene errores.
- **`examples/`**: dos escenarios ficticios, sin y con agente de voz.
- **23 tests**: los resultados se comparan con una implementación independiente en Python (fórmula directa con factoriales) y se prueban por coherencia: con una persona menos no se cumple el objetivo, más personas nunca empeoran el servicio y las cargas grandes no se desbordan.

## Cómo se ve

![`npm run plan`: personas necesarias por franja, pico, horas y costo](docs/img/plan.svg)

*`npm run plan`: escenario ficticio de 600 llamadas al día; el pico de la mañana pide 13 personas programadas y la tarde mucho menos.*

## Probarlo

```bash
npm install
npm test                    # 23 tests
npm run plan                # personas por franja, solo personas
npm run plan:en             # el mismo informe en inglés
npm run plan:agente         # con un agente de voz que contesta primero
node scripts/plan.ts mi-escenario.json     # tus números
```

Requiere Node 22.18 o superior.

## Qué no hace

- **Erlang C supone que nadie cuelga mientras espera**, así que tiende a pedir algo más de gente de la necesaria. No hay Erlang A (con abandono).
- No arma turnos ni programa pausas: entrega personas por franja.
- Supone un solo grupo de personas que atiende cualquier llamada; no maneja varias colas ni habilidades.
- No pronostica llamadas: usas el volumen que tú le des.
- No incluye lo que cuesta un agente de voz: para eso, el proyecto 10.

## Relación con otros proyectos

- El costo y la conveniencia de poner un agente de voz los calcula el [proyecto 10](../10-voice-agent-cost-calculator); aquí se ve cuánta gente menos hace falta.
- La parte del volumen que contesta el agente y la que transfiere salen de llamadas reales con el [proyecto 07](../07-voice-agent-call-metrics).

## Documentación

| Español | English |
|---|---|
| [El modelo](docs/es/01-el-modelo.md) | [The model](docs/en/01-the-model.md) |
| [Campos del escenario](docs/es/02-escenario.md) | [Scenario fields](docs/en/02-scenario.md) |
| [Por qué esta calculadora y cómo contrastarla](docs/es/03-por-que-y-como-contrastar.md) | [Why this calculator and how to compare it](docs/en/03-why-and-how-to-compare.md) |
