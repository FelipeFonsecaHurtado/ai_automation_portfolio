# 10 · Calculadora de costo de un agente de voz

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: **todos los precios, tiempos y tasas de los ejemplos están inventados**; cámbialos por los tuyos.

**En una línea:** calcula cuánto cuesta atender una llamada con un agente de voz frente a hacerlo solo con personas, y dice con claridad cuándo **no** conviene.

«Un agente de voz sale más barato» depende de números que casi nadie hace: cuánto cuesta de verdad un minuto de una persona (se paga la hora completa, pero solo una parte está en llamada), cuántas llamadas el agente transfiere (la llamada se paga dos veces) y cuántas citas fantasma obligan a volver a llamar. La calculadora los junta, da el ahorro, el costo por cita, el punto de equilibrio, la recuperación de la inversión y hasta qué tasa de transferencias sigue valiendo la pena.

*English summary: computes what a call costs with a voice agent versus people only, counting transfers (paid twice), ghost bookings (callbacks) and real human occupancy. Reports monthly savings, cost per booking, break-even volume, payback, the transfer rate beyond which the agent stops paying off, and a sensitivity table, and it says plainly when the agent does not pay off. All prices in the examples are made up. Zero dependencies, 14 tests, docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart LR
    A[Escenario JSON<br/>llamadas, precios,<br/>tasas, tiempos] --> B[parseScenario<br/>todos los errores de una vez]
    B --> C[calculate]
    C --> D[Costo solo personas]
    C --> E[Costo con agente:<br/>telefonía + transferencias<br/>+ citas fantasma + fijo]
    D --> F[Ahorro, costo por cita,<br/>equilibrio, recuperación]
    E --> F
    C --> G[sensitivity<br/>tasa de transferencias]
    F --> H[Informe ES/EN<br/>veredicto: conviene o no]
    G --> H
```

## Qué incluye

- **`docs/`**: [el modelo paso a paso](docs/es/01-el-modelo.md) (fórmulas, qué calcula y qué no creerle) y [campos del escenario](docs/es/02-escenario.md) (de dónde sacar cada número real).
- **`src/model.ts`**: `calculate` y `sensitivity`, funciones puras sin dependencias.
- **`src/scenario.ts`**: validación que lista todos los problemas a la vez.
- **`src/report.ts`**: informe en español o inglés.
- **`scripts/calc.ts`**: línea de comandos; código 2 si el escenario tiene errores.
- **`examples/`**: dos escenarios ficticios con resultados opuestos: uno donde el agente conviene y otro con muchas transferencias donde no.
- **14 tests**: cada resultado se comprueba con cálculos a mano y por coherencia (en el punto de equilibrio el ahorro es cero; a la tasa máxima de transferencias, también).

## Cómo se ve

![`npm run calc`: costo por llamada y por cita, desglose, equilibrio y sensibilidad](docs/img/calc.svg)

*`npm run calc`: escenario ficticio donde el agente conviene; la tabla de abajo muestra cuánto se come el ahorro cada punto de transferencias.*

## Probarlo

```bash
npm install
npm test                    # 14 tests
npm run calc                # escenario donde el agente conviene
npm run calc:en             # el mismo informe en inglés
npm run calc:no-conviene    # escenario con muchas transferencias
node scripts/calc.ts mi-escenario.json     # tus números
```

Requiere Node 22.18 o superior.

## Qué no hace

- No decide por ti: el modelo es lineal y solo cuenta dinero. No mide satisfacción, cobertura de 24 horas ni picos de demanda.
- No convierte monedas ni trae precios reales: los precios son los que tú pongas.

## Relación con otros proyectos

- La tasa de transferencias, las citas y las citas fantasma salen del [proyecto 07](../07-voice-agent-call-metrics) sobre llamadas reales.
- Las citas fantasma se evitan con las reglas del [prompt (06)](../06-voice-agent-prompt-guide) y se detectan con las [pruebas de regresión (09)](../09-voice-agent-scenario-tests).

## Documentación

| Español | English |
|---|---|
| [El modelo](docs/es/01-el-modelo.md) | [The model](docs/en/01-the-model.md) |
| [Campos del escenario](docs/es/02-escenario.md) | [Scenario fields](docs/en/02-scenario.md) |
