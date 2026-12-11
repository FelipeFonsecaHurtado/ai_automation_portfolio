# Formato del CSV

[← Volver al proyecto](../../README.md) · [English](../en/02-csv-format.md)

Un archivo CSV con encabezado, una fila por llamada. Los nombres de columna van en inglés (así coinciden con los campos de la mayoría de plataformas).

| Columna | Obligatoria | Valores |
|---|---|---|
| `call_id` | sí | Texto, único. Una fila repetida se descarta. |
| `duration_s` | sí | Segundos (número ≥ 0). |
| `appointment_booked` | sí | `yes`, `no` o `not_asked` (no se llegó a pedir cita). |
| `booking_tool_status` | sí | `ok`, `error` o `none` (no se llamó a la herramienta). |
| `transferred` | sí | `yes` o `no` (también `sí`, `true`, `1`). |
| `started_at` | no | Fecha y hora ISO, solo informativa. |
| `assistant` | no | Nombre del asistente, para el desglose. |
| `transfer_reason` | no | Texto corto con el motivo. |
| `transfer_connected` | no | `yes` o `no`: si alguien contestó al otro lado. Vacío si no aplica. |
| `tool_errors` | no | Cantidad de herramientas que fallaron en la llamada (entero ≥ 0). |
| `repeated_agent_turns` | no | Veces seguidas que el agente repitió casi la misma frase (entero ≥ 0). |

Reglas:

- Una fila con un valor inválido **no detiene el análisis**: se omite y el programa dice en qué línea estaba y por qué.
- Si falta una columna obligatoria, el programa lo dice y no analiza nada.
- Acepta comillas dobles, comas dentro de comillas, saltos de línea de Windows y BOM.
- No pongas teléfonos, nombres ni correos de personas: las métricas no los necesitan.

Ejemplo mínimo:

```csv
call_id,duration_s,appointment_booked,booking_tool_status,transferred
a1,120,yes,ok,no
a2,95,yes,error,no
a3,40,no,none,yes
```

Los datos de [`examples/calls-demo.csv`](../../examples/calls-demo.csv) son **ficticios**, generados con una semilla fija (`npm run demo-data`); no vienen de ninguna llamada real.
