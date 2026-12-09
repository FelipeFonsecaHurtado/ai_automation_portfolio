# Plantilla de informe de auditoría

Copia esta plantilla, llénala y guárdala junto al registro de cambios. Los ejemplos son ficticios.

## Resumen

- **Fecha de la auditoría:** AAAA-MM-DD
- **Alcance:** cuántos flujos se revisaron y cuáles
- **Periodo de ejecuciones revisado:** del ___ al ___
- **Resultado en una frase:** por ejemplo, "5 arreglos publicados y verificados; 2 pendientes en pausa"

## Hallazgos

| # | Flujo / herramienta | Qué pasaba | Causa | Tipo | Personas afectadas | Prioridad | Arreglo | Estado |
|---|---|---|---|---|---|---|---|---|
| 1 | Agendar entrevista | Las reservas llegaban sin nombre ni fecha, y el agente decía que quedaron confirmadas | La herramienta enviaba GET con los datos en el cuerpo | Definición | Todas las reservas de un tipo de sesión durante varias semanas | 1 | Cambiar a POST, agregar respuesta de éxito y de fallo | Publicado y verificado |
| 2 | Identificar llamante | Error 403 con números desconocidos | Una lista vacía contaba como "existe" y el segundo paso quedaba sin ID | Dato | Llamadas entrantes de números nuevos | 2 | Revisar el primer elemento y responder "contacto nuevo" | Publicado y verificado |
| 3 | Correo de confirmación | Dejó de enviarse | Conexión de correo expirada | Conexión | Quienes esperaban confirmación | 1 | Reconectar la cuenta | Publicado y verificado |

## Recuperación de lo perdido

- Citas prometidas revisadas: ___
- Confirmadas en el calendario: ___
- Por verificar: ___
- A llamar: ___ (entregada a: ___ el ___)

## Pendientes y decisiones

| Qué | Por qué no se cambió | Cuándo se revisa |
|---|---|---|
| Reintento en la consulta de disponibilidad | Incidente aislado; se vigila una semana | AAAA-MM-DD |

## Reporte al proveedor (si aplica)

- Endpoint afectado:
- Cantidad de fallos y hora de cada uno:
- Código de error:
- Sin credenciales ni datos de personas.
