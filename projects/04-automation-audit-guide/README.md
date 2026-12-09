# 04 · Auditoría y mantenimiento de flujos de automatización

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

**En una línea:** un método y dos herramientas para encontrar lo que falla en silencio en tus flujos y en tus citas prometidas (26 tests).

Una automatización no se termina cuando se publica. Con el tiempo se vencen conexiones, los proveedores cambian, aparecen casos que nadie pensó y, lo peor, **algunos errores no hacen ruido**: el agente le dice a la persona que su cita quedó confirmada mientras el sistema falló por detrás.

Este proyecto reúne el método que sigo para auditar un conjunto de flujos y dos herramientas que lo vuelven repetible:

- **Guía de auditoría**: inventariar, clasificar cada error, priorizar por impacto en la persona final, arreglar de uno en uno y verificar la versión publicada.
- **`auditWorkflow`**: revisa un flujo n8n exportado y marca patrones que causan fallas silenciosas (GET con cuerpo, "continuar ante fallo", llamadas sin reintento, claves escritas en el flujo, webhooks que nunca responden).
- **`reconcile`**: cruza "las citas que el agente dijo que agendó" con "las que existen en el calendario" y entrega la lista priorizada de a quién llamar.
- **26 tests** y ejemplos con datos ficticios.

*English summary: a field-tested method and two zero-dependency tools to audit automation workflows. A static auditor for exported n8n workflows (GET-with-body, continue-on-fail, no retry, secrets in the flow, webhooks that never respond) and a reconciliation script that cross-checks what the voice agent promised against the real calendar. Guide, checklist and report template in Spanish and English. 26 tests.*

## Cómo funciona

```mermaid
flowchart LR
    A[1. Inventario<br/>qué flujos hay] --> B[2. Clasificar errores<br/>definición · conexión · dato]
    B --> C[3. Priorizar<br/>por impacto en la persona]
    C --> D[4. Arreglar uno<br/>y verificar la versión publicada]
    D --> E[5. Documentar<br/>causa, arreglo, pendiente]
    E -.-> A
    F[Auditor estático<br/>auditWorkflow] --> B
    G[Cruce con el calendario<br/>reconcile] --> C
```

## Cómo se ve

![`npm run audit`: el auditor sobre un flujo con problemas a propósito](docs/img/audit.svg)

*`npm run audit`: el auditor sobre un flujo con problemas a propósito.*

![`npm run reconcile`: a quién hay que llamar porque su cita no aparece en el calendario](docs/img/reconcile.svg)

*`npm run reconcile`: a quién hay que llamar porque su cita no aparece en el calendario.*

## Probarlo

```bash
npm install
npm test            # 26 tests
npm run audit       # audita un flujo de ejemplo con problemas a propósito
npm run reconcile   # cruza citas prometidas contra el calendario (datos ficticios)
```

Requiere Node 22.18 o superior. Para auditar un flujo tuyo, expórtalo desde n8n (menú del flujo → *Download*) y corre:

```bash
node scripts/audit.ts mi-flujo.json          # informe legible
node scripts/audit.ts mi-flujo.json --json   # para otras herramientas
```

Termina con código 1 si hay hallazgos de severidad alta, así se puede usar en CI para bloquear un flujo con problemas graves.

> El auditor es una revisión estática: marca sospechas para mirar. No reemplaza revisar las ejecuciones reales.

## Qué detecta el auditor

| Regla | Severidad | Por qué importa |
|---|---|---|
| `get-con-cuerpo` | Alta | Con GET los datos viajan en la URL; si el flujo que los recibe los lee del cuerpo, llegan vacíos |
| `continuar-ante-fallo` | Alta | Esconde el error y el paso siguiente recibe datos vacíos |
| `credencial-en-el-flujo` | Alta | Quien reciba el export ve la clave |
| `webhook-sin-respuesta` | Alta | Quien llama se queda esperando hasta agotar el tiempo |
| `sin-reintento` | Media | Una falla pasajera del proveedor termina el flujo |
| `sin-flujo-de-errores` | Media | Nadie se entera de que falló hasta que alguien se queja |
| `respuesta-inmediata-ignorada` | Media | El nodo de respuesta nunca se usa |

## Documentación

| Español | English |
|---|---|
| [Guía de auditoría](docs/es/01-guia-de-auditoria.md) | [Audit guide](docs/en/01-audit-guide.md) |
| [Lista de verificación](docs/es/02-lista-de-verificacion.md) | [Checklist](docs/en/02-checklist.md) |
| [Plantilla de informe](docs/es/03-plantilla-de-informe.md) | [Report template](docs/en/03-report-template.md) |
| [Casos y aprendizajes](docs/es/04-casos-y-aprendizajes.md) | [Cases and lessons](docs/en/04-cases-and-lessons.md) |
