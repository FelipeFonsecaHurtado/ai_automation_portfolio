# 2 · Adaptarlo a tu base de datos

[← Volver al proyecto](../../README.md)

El ejemplo usa SQLite con una tabla `calls` inventada. Para usar el reporte con tus datos hay **un solo lugar que cambiar**: [`src/queries.ts`](../../src/queries.ts), que es el único archivo que conoce la base.

## Qué tiene que devolver tu consulta

`ROWS_SQL` debe devolver, para un rango de fechas, estas columnas con estos nombres:

| Columna | Tipo | Significado |
|---|---|---|
| `id` | número | Identificador de la llamada |
| `started_at` | texto `AAAA-MM-DD HH:MM:SS` | Cuándo empezó, en hora local |
| `queue` | texto | `ventas` o `soporte` |
| `handled_by` | texto | `agente` si contestó primero el agente, `persona` si contestó una persona |
| `transferred` | 0 o 1 | 1 si el agente la pasó a una persona |
| `outcome` | texto | `resuelta`, `venta`, `sin-resolver` o `abandonada` |
| `duration_s` | entero ≥ 0 | Segundos de conversación (0 si se abandonó) |
| `wait_s` | entero ≥ 0 | Segundos de espera antes de que contestaran |

Los parámetros son siempre dos: la fecha de inicio (incluida) y la fecha final (excluida), como texto `AAAA-MM-DD`.

## Pasos

1. Escribe tu consulta en `ROWS_SQL`. Si tus columnas se llaman distinto, renómbralas con `AS` en la propia consulta: `SELECT call_id AS id, fecha_inicio AS started_at, …`.
2. Si tus valores son distintos (por ejemplo, `outcome` trae «cerrada» en vez de «resuelta»), tradúcelos en la consulta con `CASE WHEN …`. Así el resto del código no cambia.
3. Cambia `BOUNDS_SQL` si tu tabla no se llama `calls`.
4. Si tu motor no es SQLite (PostgreSQL, MySQL…), reemplaza `fetchRaw` y `fetchBounds` en ese mismo archivo para que usen tu cliente. Devuelven filas como objetos con esas columnas; lo demás no cambia.
5. Ejecuta `npm test` y `node scripts/report.ts tu-base.db ayer`. Las filas que no cumplan las reglas no se pierden en silencio: aparecen en el aviso `invalid-rows`.

## Otras colas, otros resultados

Las colas (`ventas`, `soporte`) y los resultados están en [`src/rows.ts`](../../src/rows.ts). Si tienes otras, agrégalas ahí; el reporte por cola se arma solo con las que encuentre.

## Programarlo

[`examples/crontab.txt`](../../examples/crontab.txt) trae un ejemplo de cron para días hábiles a las 6:30 a. m.; el reporte de «ayer» se calcula con la fecha del equipo (hora local), o con `--hoy AAAA-MM-DD` para probar. En Windows sirve el Programador de tareas, y en n8n un nodo de horario que ejecute el mismo comando. Lo importante es el código de salida: **1 significa que los datos no son confiables** y la tarea debería avisar.
