# Registro de cambios de las herramientas (plantilla)

Cuando algo falla semanas después, lo primero que se pregunta es qué cambió y cuándo. Lleva este registro en una hoja de cálculo compartida, una fila por cambio. Las filas de abajo son de ejemplo y ficticias.

## Columnas

| Fecha y hora | Herramienta | Qué se cambió | Motivo | Referencia | Estado |
|---|---|---|---|---|---|
| 2026-12-01 09:15 | `create_appointment` | Corrección del tipo de cita por inicio y final del ID | Tres llamadas transferidas por IDs mezclados | Llamadas de ejemplo A, B, C | Publicado |
| 2026-12-02 16:40 | `check_availability` | Reintento solo ante 5xx | El catálogo de doctores falló 3 veces en el día por error del proveedor | Reporte al proveedor #1 | Publicado |
| 2026-12-03 11:05 | `create_patient` | Tratar 409 como "ya existe" | Un paciente nuevo recibió error aunque sí se creó | Llamada de ejemplo D | En pausa: incidente aislado |

Estados sugeridos: **Borrador**, **Publicado**, **En pausa** (con el motivo), **Revertido**.

## Cómo usarlo

1. **Antes de publicar**, revisa el borrador y anota la fila con el estado Borrador.
2. **Después de publicar**, revisa la versión publicada (no solo el borrador) y cambia el estado.
3. **Cada semana**, revisa por herramienta las ejecuciones fallidas y las llamadas que terminaron en transferencia. Anota cada pendiente en pausa con su motivo, para que no se pierda.
4. **Guarda la referencia** de la llamada o la ejecución, no datos del paciente.

> Nunca pegues en este registro nombres, documentos ni teléfonos de pacientes.
