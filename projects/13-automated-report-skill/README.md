# 13 · Reporte diario automático con skill

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: **la base de llamadas es inventada** (una tienda en línea que no existe) y las cifras de los ejemplos no representan a ninguna operación real.

**En una línea:** en vez de pedirle a la IA «sácame el reporte de ayer» todos los días, el código lee la base, valida los datos y calcula el reporte siempre igual; la IA solo redacta el resumen con una skill, y un verificador comprueba que no inventó ninguna cifra.

Si una petición a la IA se repite cada mañana, es una automatización que falta. Este proyecto muestra el patrón completo con datos de prueba: **base de datos → validar → calcular → redactar con una skill → verificar**. Gasta menos tokens (la IA recibe el informe, no miles de filas), no obliga a revisar cada día si los datos están bien (el reporte lo comprueba y se niega a calcular con datos incompletos) y entrega siempre el mismo formato.

*English summary: instead of asking an AI for "yesterday's report" every day, code reads a SQLite database, validates the data and calculates the report in a fixed format; the AI only writes the summary using a skill, and a verifier checks that every number in it exists in the report. It refuses to produce figures when the data is incomplete (exit code 1, so a scheduled task fails loudly), compares each day with the same weekday over the last 4 weeks, ships the skill in Spanish and English, and includes a token estimate. All data is made up. Zero dependencies, 54 tests, docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart LR
    T[Tarea programada] --> R[report.ts<br/>base en solo lectura]
    R --> V{¿Datos<br/>confiables?}
    V -- no --> X[Código 1:<br/>no hay reporte]
    V -- sí --> J[informe.json]
    J --> S[Skill: la IA redacta<br/>en formato fijo]
    S --> C[verify.ts<br/>¿cada cifra está<br/>en el informe?]
    C -- falla --> S
    C -- pasa --> E[Resumen entregado]
```

## Qué incluye

- **`docs/`**: [cómo funciona](docs/es/01-como-funciona.md) (qué hace el código, qué la IA y qué valida antes de calcular), [adaptarlo a tu base](docs/es/02-adaptar-a-tu-base.md), [la skill](docs/es/03-la-skill.md) y [límites y cuidado](docs/es/04-limites.md).
- **`src/queries.ts`**: el único archivo que conoce la base de datos; para usar tus datos cambias estas consultas y nada más.
- **`src/report.ts`**: valida (base atrasada, día sin datos, volumen bajo, horas sin llamadas, filas inválidas, pocos días comparables) y calcula; si los datos no son confiables no da ninguna cifra.
- **`src/metrics.ts`**: abandono, espera, duración, atención solo del agente, transferencias, ventas, por cola y hora pico; comparados con el mismo día de la semana de las últimas 4 semanas.
- **`src/verify.ts`**: comprueba que cada número de un resumen esté en el informe.
- **`skill/`**: la skill de redacción en [español](skill/reporte-diario/SKILL.md) y [en inglés](skill/daily-report/SKILL.md): estado de los datos primero, formato fijo, solo cifras del informe, sin causas inventadas.
- **`src/seed.ts`**: 30 días de llamadas inventadas (4.495 llamadas, siempre las mismas), con un día de carga cortada y otro con una hora de espera larga para que los ejemplos tengan algo que contar.
- **`examples/`**: el informe del 18 de diciembre en Markdown (ES/EN) y JSON, un informe con carga incompleta, uno sin datos, un resumen correcto y otro con cifras inventadas (ES/EN), y un ejemplo de cron.
- **54 tests**: cada métrica contra cálculos hechos a mano con diez llamadas; cada aviso de calidad; el formato estable; el verificador con sus límites conocidos; las skills; los códigos de salida; y que los ejemplos estén al día con el código.

## Cómo se ve

![`npm run report`: el reporte del 18 de diciembre, con el estado de los datos, la comparación con los mismos días y la hora pico](docs/img/report.svg)

*`npm run report`: el reporte siempre tiene las mismas secciones; arriba, el estado de los datos.*

![`npm run verify:malo`: el verificador marca las dos cifras que no están en el informe](docs/img/verify.svg)

*`npm run verify:malo`: un resumen con dos cifras inventadas; el comando termina con código 1.*

## Probarlo

```bash
npm install
npm test                    # 54 tests
npm run seed                # crea data/llamadas.db con 30 días de llamadas inventadas
npm run report              # reporte del 2026-12-18 (datos ok)
npm run report:en           # el mismo en inglés
npm run report:incompleto   # 2026-12-17: carga cortada, con avisos
npm run report:sin-datos    # 2026-12-19: la base no llega, código de salida 1
npm run report:json         # el informe en JSON, lo que lee la skill
npm run verify              # un resumen bueno: todas las cifras están
npm run verify:malo         # un resumen con cifras inventadas: falla
npm run tokens              # cuánto texto se le ahorra a la IA (estimación)
node --disable-warning=ExperimentalWarning scripts/report.ts tu-base.db ayer   # tus datos, tras adaptar src/queries.ts
```

Requiere Node 22.18 o superior. Usa el módulo `node:sqlite`, que en Node 22 aún es experimental: los comandos silencian su aviso.

## Qué no hace

- No promete que los datos estén bien: valida lo que sabe validar y lo dice; un error que parezca un dato normal no lo detecta.
- El verificador solo comprueba números: no detecta una causa inventada sin cifras ni un número inventado que coincida con otro del informe.
- No envía el reporte por correo ni chat, ni se programa solo: [`examples/crontab.txt`](examples/crontab.txt) muestra cómo.
- Los umbrales de los chequeos son razonables, no universales: hay que ajustarlos a tu negocio.

## Relación con otros proyectos

- Mide lo mismo que el [proyecto 07](../07-voice-agent-call-metrics) (métricas de llamadas), pero sobre una base de datos y como proceso diario.
- El patrón «la IA no calcula, el código sí» es el mismo del [revisor de prompts (06)](../06-voice-agent-prompt-guide) y de las [pruebas de regresión (09)](../09-voice-agent-scenario-tests): lo que se puede comprobar con código no se deja a la intuición de la IA.

## Documentación

| Español | English |
|---|---|
| [Cómo funciona](docs/es/01-como-funciona.md) | [How it works](docs/en/01-how-it-works.md) |
| [Adaptarlo a tu base](docs/es/02-adaptar-a-tu-base.md) | [Adapting it to your database](docs/en/02-adapting-to-your-database.md) |
| [La skill](docs/es/03-la-skill.md) | [The skill](docs/en/03-the-skill.md) |
| [Límites y cuidado](docs/es/04-limites.md) | [Limits and caution](docs/en/04-limits.md) |
