# 12 · Prompts modelo para agentes de voz

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en patrones de implementaciones reales en producción. Los textos están escritos desde cero para este repositorio; los negocios, herramientas, horarios y cifras son ficticios. **Es un punto de partida, no un prompt de producción.**

**En una línea:** cinco prompts para agentes de voz (ventas, precalificar leads, soporte de nivel 1, atención al cliente y confirmación de citas), cada uno en **dos versiones**: una **plantilla para copiar y pegar** con las partes a cambiar marcadas con «✏️ CAMBIA AQUÍ», y el **ejemplo ya lleno** que muestra cómo debe quedar.

Un buen prompt de voz repite siempre las mismas 13 secciones indispensables (rol, reglas críticas, tono, contexto, pronunciaciones, herramientas, restricciones, audio poco claro, reglas, flujo, objeciones, seguridad y escalamiento, datos a guardar). Lo que cambia entre un negocio y otro son las herramientas, las restricciones, las preguntas y las objeciones. Por eso la plantilla deja fijo lo universal y marca solo lo que tienes que poner tú.

*English summary: five voice-agent prompts (sales, lead qualification, level 1 support, customer service, appointment confirmation), each in two versions: a copy-and-paste template with “CHANGE HERE” marks on the parts you must edit, and the filled-in example showing how it should end up. They follow a guide of 13 indispensable sections that a validator checks, and every example scores 100/100 on the project 06 checker. Both versions are generated from a single source so they never drift apart. Each case also has a good and a bad test call, checked with project 09. Made-up businesses; Spanish and English; 39 tests.*

## Cómo funciona

```mermaid
flowchart LR
    S[sources/caso.es.md<br/>una sola fuente con marcas] --> B[scripts/build.ts]
    H[sources/_shared<br/>reglas universales] --> B
    B --> T[plantilla.md<br/>✏️ CAMBIA AQUÍ]
    B --> E[ejemplo.md<br/>ya lleno]
    T -->|la llenas con lo tuyo| P[tu prompt]
    P --> C[scripts/check.ts<br/>13 secciones + reglas del proyecto 06]
```

## Los cinco casos

| Caso | Llamada | Negocio del ejemplo (inventado) |
|---|---|---|
| `ventas` | De salida: seguimiento a quien pidió información y paso a un asesor | Tienda de muebles |
| `precalificacion` | De salida: 4 preguntas de calificación y visita técnica | Instalación de paneles solares en casas |
| `soporte` | De entrada: diagnóstico básico un paso a la vez, ticket y escalamiento | Internet por fibra óptica |
| `atencion` | De entrada: estado de pedidos, cambios y devoluciones | Tienda en línea de artículos para el hogar |
| `confirmacion-citas` | De salida: confirmar, reprogramar o cancelar | Taller de mecánica automotriz |

Cada uno está en `prompts/<caso>/es/{plantilla,ejemplo}.md` y `prompts/<caso>/en/{template,example}.md`.

## Qué incluye

- **`prompts/`**: los 20 archivos generados (5 casos × 2 idiomas × 2 versiones).
- **`sources/`**: la fuente de cada caso e idioma y los trozos compartidos (`_shared/`): reglas críticas, tono, pronunciaciones, escalamiento, audio. Si cambias una regla universal, cambia en los cinco a la vez.
- **`docs/`**: [la guía de las 13 secciones](docs/es/01-guia-de-secciones.md), [cómo usar una plantilla](docs/es/02-como-usar.md) y [qué son y qué no](docs/es/03-limites.md).
- **`scripts/build.ts`**: genera las dos versiones; con `--check` falla si lo generado no coincide con su fuente.
- **`scenarios/`**: por caso, una llamada buena y una mala (ficticias, en ES y EN) que se revisan con el [proyecto 09](../09-voice-agent-scenario-tests): [llamadas de prueba](docs/es/04-llamadas-de-prueba.md). `npm run scenarios`.
- **`scripts/check.ts`**: revisa **tu** prompt: secciones que faltan, marcas sin reemplazar, variables sin declarar y las 20 reglas del [proyecto 06](../06-voice-agent-prompt-guide).
- **39 tests**: las 20 llamadas de prueba (la buena sale limpia, la mala falla por lo esperado, las herramientas existen en el prompt), las 13 secciones en los 20 archivos, ejemplos sin marcas y plantillas con ellas, mismo esqueleto en las dos versiones, paridad ES/EN, los ejemplos sacan 100/100 en el verificador del proyecto 06, y el CLI con sus códigos de salida.

## Cómo se ve

![`npm run scenarios`: 20 llamadas de prueba, las buenas salen limpias y las malas fallan por lo esperado](docs/img/scenarios.svg)

*`npm run scenarios`: cada caso tiene una llamada buena y una mala.*

![`npm run check:ejemplo`: las 13 secciones y las 20 reglas del proyecto 06 sobre el ejemplo de ventas](docs/img/check.svg)

*`npm run check:ejemplo`: el ejemplo de ventas cumple las 13 secciones y las 20 reglas.*

## Probarlo

```bash
npm install
npm test                          # 39 tests
npm run check                     # revisa los 20 prompts del repositorio
npm run check:ejemplo             # el detalle de uno
npm run scenarios                 # las 20 llamadas de prueba (proyecto 09)
npm run build                     # regenera prompts/ desde sources/
node scripts/check.ts mi-prompt.md        # tu prompt (añade "en" si está en inglés)
```

Requiere Node 22.18 o superior.

## Qué no hace

- **No juzga la calidad de lo que escribes**: el validador comprueba que estén las secciones y las reglas, no que tu flujo sea bueno. Hay que llamar al agente y escucharlo.
- **No es un prompt de producción**: las herramientas y los negocios son de ejemplo. Ver [qué son y qué no](docs/es/03-limites.md).
- **No cubre lo legal** de las llamadas de salida (autorización, horarios permitidos, datos personales): eso depende de tu país.
- **No genera audio ni conecta con ninguna plataforma**: son textos para pegar en la tuya.

## Relación con otros proyectos

- El [proyecto 06](../06-voice-agent-prompt-guide) explica las 20 reglas y trae el verificador que aquí se reutiliza (`scripts/check.ts` lo importa).
- El [proyecto 09](../09-voice-agent-scenario-tests) revisa las llamadas de prueba de `scenarios/` (`scripts/scenarios.ts` lo importa); con él puedes escribir las tuyas.
- El [proyecto 07](../07-voice-agent-call-metrics) mide qué pasó de verdad en las llamadas.

## Documentación

| Español | English |
|---|---|
| [Guía de las 13 secciones](docs/es/01-guia-de-secciones.md) | [Guide to the 13 sections](docs/en/01-section-guide.md) |
| [Cómo usar una plantilla](docs/es/02-como-usar.md) | [How to use a template](docs/en/02-how-to-use.md) |
| [Qué son y qué no](docs/es/03-limites.md) | [What they are and are not](docs/en/03-limits.md) |
| [Llamadas de prueba](docs/es/04-llamadas-de-prueba.md) | [Test calls](docs/en/04-test-calls.md) |
