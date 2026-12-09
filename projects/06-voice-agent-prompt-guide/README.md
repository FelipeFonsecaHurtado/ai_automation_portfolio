# 06 · Guía de prompts para agentes de voz + revisor de prompts

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios; ningún prompt de un cliente está copiado: las reglas están redactadas de nuevo.

**En una línea:** las reglas que más llamadas arreglan, con ejemplos antes/después, y un revisor que marca lo que le falta a tu prompt. **[Pruébalo en el navegador →](https://felipefonsecahurtado.github.io/ai_automation_portfolio/prompt-checker/)**

Un agente de voz falla casi siempre por lo que el prompt **no dice**: no dice qué hacer cuando una herramienta falla, no dice que copie los IDs tal cual, no dice cómo pronunciar un correo. Este proyecto junta las reglas que más llamadas han arreglado, cada una con su ejemplo antes / después, una plantilla base lista para adaptar y un **revisor** que lee un prompt y marca lo que le falta.

*English summary: a guide of proven rules for voice-agent prompts (each with a before/after example tied to a real failure mode), a base prompt template with the rules applied (pronunciations, tools, exit conditions, escalation) and a zero-dependency checker that reads a prompt and flags what is missing: no rule for tool failures, no "copy IDs exactly", unfilled {{variables}}, hard-coded UTC offsets, no business-hours escalation. Docs in Spanish and English, 18 tests.*

## Cómo funciona

```mermaid
flowchart LR
    A[Prompt de un agente<br/>.md] --> B[checkPrompt<br/>20 reglas]
    B --> C{¿Falta algo grave?}
    C -- sí --> D[Informe: qué falta<br/>y cómo arreglarlo<br/>código de salida 1]
    C -- no --> E[Pasa a llamadas de prueba]
    D --> F[Corregir con la guía<br/>y la plantilla base]
    F --> A
```

## Qué incluye

- **`docs/`**: [reglas con ejemplos antes / después](docs/es/01-reglas-con-ejemplos.md) (anuncio = acción, transferencia real, no confirmar de más, IDs exactos, fallos de herramienta, pronunciaciones, hora por herramienta, escalamiento, evaluación posterior a la llamada) y [lista de lo que debe tener un buen prompt](docs/es/02-lista-de-un-buen-prompt.md) con detalles de plataforma y cómo probar.
- **`examples/prompt-base.md`** (y `.en.md`): plantilla completa de un agente de citas ficticio, con los puntos a cambiar marcados «CAMBIAR AQUÍ».
- **`examples/prompt-con-problemas.md`**: un prompt típico "de primera versión" para ver qué marca el revisor.
- **`src/rules.ts`**: las 20 reglas del revisor, cada una con su gravedad, el texto en español e inglés y cómo arreglarla.
- **`src/checkPrompt.ts`**: `checkPrompt` (informe y puntaje) y `formatReport`.
- **`scripts/check.ts`**: línea de comandos; termina con código 1 si falta algo grave (sirve en CI).
- **18 tests**.

## Cómo se ve

![`npm run check`: un prompt de primera versión, con lo que le falta y cómo arreglarlo](docs/img/check.svg)

*`npm run check`: un prompt de primera versión, con lo que le falta y cómo arreglarlo.*

![`npm run check:good`: la plantilla base cumple todas las reglas](docs/img/check-good.svg)

*`npm run check:good`: la plantilla base cumple todas las reglas.*

![La misma revisión en el navegador, sin instalar nada](docs/img/prompt-checker-web.png)

*La misma revisión en el navegador, sin instalar nada.*

## Probarlo

```bash
npm install
npm test                 # 18 tests
npm run check            # revisa el prompt con problemas: puntaje bajo y lista de pendientes
npm run check:good       # revisa la plantilla base: 100/100
node scripts/check.ts mi-prompt.md        # tu prompt, en español
node scripts/check.ts my-prompt.md en     # informe en inglés
```

Requiere Node 22.18 o superior. El revisor busca la **presencia** de cada idea (en español o en inglés); no juzga si está bien escrita. Es para no olvidar cosas, no para reemplazar las llamadas de prueba.

## Documentación

| Español | English |
|---|---|
| [Reglas con ejemplos antes / después](docs/es/01-reglas-con-ejemplos.md) | [Rules with before / after examples](docs/en/01-rules-with-examples.md) |
| [Lista de un buen prompt](docs/es/02-lista-de-un-buen-prompt.md) | [Good prompt checklist](docs/en/02-good-prompt-checklist.md) |
