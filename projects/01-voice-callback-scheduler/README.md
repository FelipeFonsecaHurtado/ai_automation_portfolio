# 01 · Voice agent callback scheduler

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

**En una línea:** convierte «llámame mañana por la tarde» en una fecha exacta en la zona horaria del contacto, también cuando cambia la hora (35 tests).

Cuando un agente de voz con IA llama a alguien y esa persona responde "llámame mañana en la mañana", la plataforma suele guardar la frase tal cual. Un flujo de automatización no puede esperar hasta "tomorrow morning": necesita una fecha exacta, en la zona horaria correcta y dentro del horario en que se permite llamar.

Este repositorio resuelve ese paso. Incluye:

- **`src/callbackTime.ts`**: una función sin dependencias que convierte la frase en una fecha ISO con zona horaria.
- **`n8n/callback-scheduler.workflow.json`**: un flujo de n8n listo para importar, que recibe el webhook post-llamada, interpreta la hora, espera y vuelve a llamar.
- **Fechas imposibles y cambios de hora:** «31 de febrero» no se corrige en silencio (se trata como no entendido); una hora que no existe en el salto de primavera (2:30) se corre a la 3:30; una que ocurre dos veces en otoño toma la primera.
- **35 tests** que cubren inglés, español, fechas ISO, horario de verano y casos límite.

*English summary: turns callback requests captured by an AI voice agent ("tomorrow morning", "Friday at 3pm", "mañana por la tarde") into an exact timestamp in the contact's time zone, clamps it to calling hours, and schedules the call back in n8n. Zero dependencies, 35 tests.*

## Cómo funciona

```mermaid
flowchart LR
    A[Plataforma de voz<br/>webhook post-llamada] --> B{¿Tiene teléfono?}
    B -- no --> X[Descartar]
    B -- sí --> C[Interpretar hora<br/>callbackTime.ts]
    C --> D[Esperar hasta<br/>callbackAtUtc]
    D --> E[Llamar de nuevo<br/>API de la plataforma]
```

La función aplica estas reglas en orden:

1. **Referencia correcta.** Lee "mañana" o "hoy" desde la hora en que terminó la llamada, vista en la zona horaria del contacto y no en la del servidor.
2. **ISO con zona se respeta.** Si la plataforma ya entrega `2026-12-01T15:00:00-08:00`, no se vuelve a convertir. Convertirla dos veces corre la llamada tantas horas como el desfase (8 horas en Los Ángeles), un error que es fácil cometer y difícil de notar.
3. **Nunca en el pasado.** Si la hora pedida ya pasó, la rellamada se programa 2 horas después.
4. **Horario de llamadas.** Si cae antes de las 9:00 se mueve a las 9:00. Si cae después de las 19:00 pasa a las 9:00 del día siguiente. Las dos horas se pueden configurar.
5. **Plan B.** Si la frase no se entiende ("call me whenever"), la rellamada queda 2 horas después.

Cada ajuste queda registrado en `adjustments`, para que en el log se vea por qué la llamada salió a esa hora.

## Cómo se ve

![`npm run demo`: «tomorrow morning» → fecha exacta con zona horaria](docs/img/demo.svg)

*`npm run demo`: «tomorrow morning» → fecha exacta con zona horaria.*

## Ejemplos

Referencia: la llamada terminó el viernes 27 de noviembre de 2026 a las 14:30 en Los Ángeles.

| Lo que dijo la persona | Resultado | Nota |
|---|---|---|
| `tomorrow morning` | 2026-11-28T10:00:00-08:00 | |
| `Monday at 3pm` | 2026-11-30T15:00:00-08:00 | |
| `next Friday` | 2026-12-04T10:00:00-08:00 | |
| `in 2 hours` | 2026-11-27T16:30:00-08:00 | |
| `at 9am` | 2026-11-28T09:00:00-08:00 | Las 9:00 ya pasaron hoy |
| `2026-12-01T15:00:00Z` | 2026-12-01T09:00:00-08:00 | Eran las 7:00 locales, antes del horario |
| `call me whenever` | 2026-11-27T16:30:00-08:00 | No se entendió: 2 h después |
| `mañana por la tarde` (Bogotá) | 2026-11-28T15:00:00-05:00 | |

## Uso rápido

Requiere Node.js 22.18 o superior. Todos los comandos se corren dentro de esta carpeta.

```bash
cd projects/01-voice-callback-scheduler
npm install
npm test                                              # 35 tests
npm run demo -- "tomorrow morning" America/Los_Angeles
npm run demo -- "mañana por la tarde" America/Bogota
```

Como librería:

```ts
import { resolveCallbackTime } from "./src/callbackTime.ts";

const result = resolveCallbackTime("Friday afternoon", {
  timeZone: "America/Los_Angeles",
  reference: new Date("2026-11-27T22:30:00Z"),
  callingHours: { start: 9, end: 19 }, // opcional
  fallbackHours: 2,                    // opcional
  dateOrder: "MDY",                    // "DMY" para 30/11
});
// result.callbackAtLocal -> "2026-11-27T15:00:00-08:00"
// result.callbackAtUtc   -> "2026-11-27T23:00:00.000Z"
```

## Usarlo en n8n

Importa `n8n/callback-scheduler.workflow.json`, cambia los puntos marcados con **CAMBIAR AQUÍ** y conecta tu plataforma de voz. El paso a paso está en [docs/INSTRUCTIVO.md](docs/INSTRUCTIVO.md).

El código del nodo "Code" se genera desde `src/callbackTime.ts` con `npm run build`, y un test ejecuta ese nodo con el payload de ejemplo. Así lo que corre en n8n es lo mismo que pasa los tests.

## Decisiones de diseño

- **Sin librerías de fechas.** Todo sale de `Intl.DateTimeFormat`, que existe en Node, en el nodo Code de n8n y en la mayoría de plataformas no-code que ejecutan JavaScript. No hay nada que instalar en el entorno de automatización.
- **"at 4" sin am/pm se lee como 16:00.** En horario de llamadas, las horas de 1 a 7 sin am/pm casi siempre son de la tarde.
- **"mañana" en español.** Primero se detecta la franja ("por la mañana", "en la tarde") y se quita del texto, para no confundir *mañana* (tomorrow) con *la mañana* (morning).
- **Fechas 11/30 vs 30/11.** Por defecto se leen como mes/día (EE. UU.); `dateOrder: "DMY"` cambia a día/mes.

## Estructura

```
src/callbackTime.ts                  función principal
test/                                tests (node:test)
n8n/callback-scheduler.workflow.json flujo para importar en n8n
scripts/build-n8n.mjs                genera el flujo desde el código
scripts/demo.ts                      prueba desde la terminal
examples/                            payload de ejemplo y script para probar el webhook
docs/INSTRUCTIVO.md                  guía de instalación paso a paso
```

## Licencia

MIT, ver [LICENSE](../../LICENSE) en la raíz del portafolio.
