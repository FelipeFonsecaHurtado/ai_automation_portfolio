# Campos del escenario

[← Volver al proyecto](../../README.md) · [English](../en/02-scenario.md)

El escenario es un JSON. Los dos ejemplos de `examples/` tienen datos **ficticios**: cámbialos por los tuyos.

| Campo | Qué es |
|---|---|
| `name`, `currency` | Nombre y etiqueta de la moneda (`USD`, `COP`…). No convierte monedas |
| `intervalMinutes` | Tamaño de cada franja en minutos. Debe dividir 60 (15, 30 o 60) |
| `callsPerDay` | Llamadas entrantes de un día típico (> 0) |
| `openHour`, `closeHour` | Hora de apertura (0 a 23) y de cierre (1 a 24, mayor que la de apertura) |
| `hourlyWeights` | Opcional. Peso relativo de cada hora abierta; debe tener `closeHour − openHour` valores. Sin él, todas pesan igual |
| `aht.talkSeconds`, `aht.holdSeconds`, `aht.wrapSeconds` | TMO en segundos: conversación, espera con el cliente en línea y trabajo posterior a la llamada |
| `serviceLevel.target`, `serviceLevel.seconds` | Objetivo, por ejemplo `0.8` y `20` = 80 % contestadas en 20 s. El porcentaje debe ser mayor que 0 y menor que 1 |
| `maxOccupancy` | Tope de ocupación de las personas en línea (> 0 y hasta 1), por ejemplo `0.85` |
| `shrinkage` | Parte del tiempo pagado no disponible (0 a menos de 1), por ejemplo `0.3` |
| `hourlyCost` | Opcional. Costo por hora de una persona; sin él no se calcula costo |
| `voiceAgent.share` | Opcional. Parte de las llamadas que contesta primero el agente de voz |
| `voiceAgent.transferRate` | De esas, cuántas pasan a una persona |
| `voiceAgent.transferAhtSeconds` | TMO de una llamada transferida (suele ser mayor) |

Si el escenario tiene errores, el programa los lista **todos de una vez** (campo y motivo) y termina con código 2.

## Cómo conseguir los números reales

- **Llamadas por día y por hora:** del reporte de llamadas entrantes de tu central o marcador, de varios días típicos (no de un día raro).
- **TMO:** del mismo reporte. Pide las tres partes por separado; si solo tienes el total, ponlo en `talkSeconds` y deja las otras en 0.
- **Nivel de servicio:** es una decisión tuya o de tu contrato. 80/20 es un punto de partida muy usado, no una ley.
- **Ocupación máxima y shrinkage:** de tus reportes de asistencia y de la política de pausas. Un shrinkage de 0 casi nunca es real.
- **Datos del agente de voz:** del [proyecto 07](../../../07-voice-agent-call-metrics/README.md) sobre tus llamadas, o del [proyecto 10](../../../10-voice-agent-cost-calculator/README.md) si ya los usas allí.
