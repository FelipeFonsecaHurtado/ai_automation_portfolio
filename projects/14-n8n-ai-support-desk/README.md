# 14 · Mesa de soporte atendida por IA en n8n

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Copia de demostración de un flujo real que se encendió el 1 de enero de 2027 y todavía no tiene resultados que mostrar. **Clientes, correos, claves y casos son inventados** («Cliente A», «Cliente B», correos `.example`). Esta copia **no se ha importado ni ejecutado en n8n**: lo comprobado es la lógica de sus nodos de código, fuera de n8n, con respuestas de la IA escritas a mano. Detalle en [estado real y límites](docs/es/04-estado-y-limites.md).

**En una línea:** cuando entra un caso de post venta al CRM, el flujo identifica al cliente por su correo, le pide a Claude un borrador con formato fijo y **el código decide** si se envía, si el caso cambia de etapa o si lo atiende una persona. La IA redacta y clasifica; las reglas de envío están en el código.

*English summary: an n8n flow (importable JSON, demo copy) that reads each post-sales case from a Bitrix24 CRM, identifies the customer by email, asks Claude for a draft in a fixed format and lets code decide whether to send it, move the case to another stage or hand it to a person. Private data is masked before it reaches the AI, a word filter blocks prices/payments/contracts/passwords, and a case is never treated as solved without a team email backing it. It ships in draft mode. Includes a test harness that runs the code of every node outside n8n with hand-written AI answers (92 tests, plus 18 deliberate breakages the tests must catch), a consistency checker for when you adapt it, and the sample data tables. Everything is made up; it has not been imported into n8n yet, and the original has no results to show. Docs in Spanish and English.*

## Cómo funciona

```mermaid
flowchart LR
    A[Bitrix24:<br/>caso nuevo] --> B[Clave y<br/>número de caso]
    B --> C{¿Cliente<br/>identificado?}
    C -- no --> P[Una persona<br/>lo atiende]
    C -- sí --> D[Oculta datos<br/>+ Claude redacta]
    D --> E[El código revisa<br/>y decide]
    E --> F{¿Modo<br/>enviar?}
    F -- no --> K[Borrador<br/>en el caso]
    F -- sí --> M[Correo +<br/>cambio de etapa] --> K
```

## Qué incluye

- **`workflow/soporte-ia-demo.json`**: el flujo para importar en n8n (28 nodos: webhook, consulta a Bitrix24, tablas de datos, Claude con formato de salida fijo y siete nodos con código). Viene apagado y en modo borrador.
- **`data/`**: las dos tablas de ejemplo en CSV: correos autorizados por cliente y la ficha de cada cliente.
- **`docs/`**: [cómo funciona](docs/es/01-como-funciona.md), [importarlo, adaptarlo y encenderlo](docs/es/02-adaptar-y-ejecutar.md), [las reglas en el código](docs/es/03-las-reglas-en-el-codigo.md) y [estado real y límites](docs/es/04-estado-y-limites.md).
- **`src/sim.ts`**: un banco de pruebas que ejecuta fuera de n8n el código de los nodos, las condiciones y las expresiones.
- **`src/check.ts`**: diez reglas de consistencia para después de adaptar el flujo (nombres, conexiones, asunto, configuración, datos de ejemplo…).
- **`src/scenarios.ts`**: las respuestas de la IA, simuladas a mano, para los ocho casos de prueba.
- **92 tests**: cada nodo con código, los ocho casos de punta a punta, las condiciones, las expresiones que hablan con Bitrix24, la revisión de consistencia (rompiéndola a propósito) y que la documentación siga siendo fiel al flujo.

## Cómo se ve

![`npm run cases`: los ocho casos de prueba con lo que haría el flujo en cada uno](docs/img/cases.svg)

*`npm run cases`: qué hace el flujo con cada caso, con la respuesta de la IA simulada a mano. Lo de la derecha es lo que pasaría en modo enviar.*

![`npm run check`: las diez reglas de consistencia del flujo](docs/img/check.svg)

*`npm run check`: lo que conviene correr después de adaptar el flujo.*

## Probarlo

```bash
npm install
npm test                  # 92 tests
npm run cases             # los 8 casos de prueba, con respuestas de la IA simuladas
npm run cases -- 7        # el comentario completo que queda en el caso 7
npm run check             # ¿el flujo y las tablas siguen alineados?
npm run audit             # el auditor del proyecto 04 sobre este flujo
npm run mutate            # rompe el código del flujo de 18 maneras; las pruebas deben notarlo
```

Requiere Node 22.18 o superior. No tiene dependencias. Para ejecutar el flujo en n8n: [importarlo, crear las tablas y elegir la credencial](docs/es/02-adaptar-y-ejecutar.md).

## Qué no hace

- **No está probado dentro de n8n**: el banco de pruebas imita lo justo de n8n y la IA de las pruebas es simulada. Antes de encenderlo, corre «Probar sin Bitrix» en tu n8n.
- **No tiene resultados ni métricas**: el flujo original apenas se encendió.
- **La IA puede equivocarse** en el tipo de caso, la urgencia o si el equipo ya terminó; el filtro de temas prohibidos busca palabras y se le pueden escapar frases; los datos privados se ocultan por patrones.
- **Cada caso se atiende una sola vez** y la IA no consulta centrales ni otros sistemas: solo conoce el caso, los correos y la ficha.
- **Faltan cosas por mejorar** que el auditor del proyecto 04 ya señala, como un flujo de errores: están en [estado real y límites](docs/es/04-estado-y-limites.md).

## Relación con otros proyectos

- El auditor del [proyecto 04](../04-automation-audit-guide) revisa este flujo (`npm run audit`); sus hallazgos están explicados en los límites.
- El flujo de n8n del [proyecto 03](../03-medical-appointments-voice-agent) usa la misma técnica de probar el código de un nodo fuera de n8n; aquí se extiende a todo el flujo.
- El conector de Bitrix24 de la [guía de conectores MCP (02)](../02-mcp-connectors-guide) es la otra forma de hablar con el mismo CRM.
- «La IA redacta, el código decide» es el mismo principio del [reporte automático con skill (13)](../13-automated-report-skill) y del [revisor de prompts (06)](../06-voice-agent-prompt-guide).
