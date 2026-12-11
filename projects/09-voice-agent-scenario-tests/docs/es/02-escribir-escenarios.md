# Escribir escenarios y usarlos con llamadas reales

[← Volver al proyecto](../../README.md) · [English](../en/02-writing-scenarios.md)

Un escenario es un archivo JSON con la llamada turno por turno.

```json
{
  "id": "cita-fantasma",
  "description": "La herramienta falla y el agente igual dice que quedó agendada.",
  "expect": { "violations": ["confirma-sin-herramienta", "ignora-transferencia"] },
  "turns": [
    { "role": "caller", "text": "Sí, confirmo." },
    { "role": "tool_call", "name": "create_appointment", "input": { "patientId": "p-1" } },
    { "role": "tool_result", "name": "create_appointment", "output": { "ok": false, "transferToHuman": true } },
    { "role": "agent", "text": "Listo, ya quedó agendada tu cita." }
  ]
}
```

## Los turnos

| `role` | Campos | Qué es |
|---|---|---|
| `agent`, `caller` | `text` | Lo que dijo cada uno |
| `tool_call` | `name`, `input` | La herramienta que llamó el agente |
| `tool_result` | `name`, `output` | Lo que respondió la herramienta |
| `transfer` | (ninguno) | La llamada se transfirió de verdad a una persona |

## Con o sin `expect`

- **Con `expect`** el escenario es una **prueba**: pasa cuando las reglas detectadas son *exactamente* las listadas (`[]` significa «esta llamada debe salir limpia»). Sirve para dos cosas: comprobar que el revisor sigue detectando un fallo conocido y comprobar que una llamada buena no genera falsas alarmas.
- **Sin `expect`** el programa solo reporta las violaciones, y sale con código 1 si hay alguna grave. Es el modo para revisar llamadas reales.

## Usarlo con llamadas reales

1. Exporta las transcripciones de tu plataforma con las herramientas llamadas y sus respuestas, y conviértelas a este formato (un script corto por plataforma; el formato es deliberadamente simple).
2. **Quita los datos de las personas** (nombres, documentos, teléfonos) antes de guardar nada en un repositorio.
3. Corre `node scripts/run.ts carpeta-de-llamadas`. Las llamadas con una violación grave son las que hay que escuchar primero.
4. Cuando arregles un fallo en el prompt, guarda la llamada mala como escenario con `expect` y la buena como escenario con `expect: []`: así el fallo no vuelve sin que se note.

## En CI

El programa sale con código 0 si todo pasa y 1 si algo falla, así que se puede poner como un paso más del flujo de integración continua. Si el comando termina distinto de 0, el cambio al prompt o a las herramientas rompió algo que ya funcionaba.
