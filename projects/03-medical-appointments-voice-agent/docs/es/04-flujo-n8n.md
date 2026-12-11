# Flujo n8n: `create_appointment` sin escribir un servidor

Si prefieres una herramienta visual a un servidor propio, el archivo [`n8n/create-appointment.workflow.json`](../../n8n/create-appointment.workflow.json) hace lo mismo que la herramienta `create_appointment` del código. Se importa con un clic.

> El código del nodo "Validar y corregir IDs" **no está escrito a mano**: lo genera `npm run build` desde `src/idRepair.ts` y `src/prepareAppointment.ts`, los mismos archivos que pasan los tests. Una prueba verifica que el JSON publicado esté al día.

## Cómo funciona

```mermaid
flowchart LR
    W[Webhook<br/>POST + secreto] --> D[Obtener doctores]
    D --> T[Obtener tipos de cita]
    T --> V[Validar y corregir IDs<br/>nodo Code]
    V --> I{¿IDs válidos?}
    I -- sí --> P[Guardar cita<br/>PUT por ID]
    I -- ambiguo o no existe --> R2[Responder:<br/>transferir a una persona]
    P -- ok --> R1[Responder: cita creada]
    P -- error --> R3[Responder:<br/>proveedor no disponible]
    D -- error --> R3
    T -- error --> R3
```

Cada rama termina en un nodo "Respond to Webhook", así la plataforma de voz recibe la respuesta en la misma llamada. Todas las respuestas usan la misma forma que las herramientas del código: `{ ok, code, data, corrections, transferToHuman }`.

## Cómo importarlo

1. En n8n: **Workflows → Import from File** y elige `create-appointment.workflow.json`.
2. Crea dos credenciales **Header Auth**:
   - *Secreto del webhook*: el nodo Webhook la usa para rechazar llamadas que no traigan el secreto. Elige un texto largo y aleatorio.
   - *API del proveedor*: con la clave de tu agenda.
3. En los tres nodos HTTP, cambia `https://CAMBIAR-AQUI.api-de-tu-proveedor.example/v1` por la URL de tu proveedor y selecciona la credencial.
4. Si tu API devuelve los catálogos dentro de un campo (por ejemplo `data`), ajusta el bloque `CAMBIAR AQUÍ` del nodo Code.
5. En los ajustes del flujo, configura un **flujo de errores** que avise a una persona. No viene incluido porque depende de tu cuenta, y es lo único que el auditor del [proyecto 04](../../../04-automation-audit-guide) marca en este flujo.
6. Activa el flujo y registra la URL de producción en tu plataforma de voz como la herramienta `create_appointment`.

## Diferencias con la versión en código

| | Código (`src/tools.ts`) | Flujo n8n |
|---|---|---|
| Reintentos | Solo errores 5xx | n8n reintenta **cualquier** error (no permite filtrar por código) |
| Corrección de IDs | `idRepair.ts` | El mismo código, dentro del nodo Code |
| Idempotencia | UUID generado una vez, `PUT` por ID | Igual |
| Errores | `code` + `transferToHuman` | Salida de error de cada nodo, sin "continuar ante fallo" |
| Pruebas | 63 tests | Pruebas del JSON y del código del nodo |

Por eso los reintentos de n8n se usan solo en peticiones que se pueden repetir sin riesgo (las dos consultas y el `PUT` por ID). No los pongas en un `POST` que cree algo sin ID propio: reintentar un error que sí se aplicó duplicaría el registro.

## Qué no está verificado

Probé la estructura del JSON y ejecuté el código del nodo Code con datos simulados. **No lo importé en una instancia real de n8n** al generarlo, así que la primera vez revisa que los nodos HTTP y el Webhook queden con sus credenciales y que la expresión de "Responder: cita creada" muestre los datos esperados. El nodo Code usa `crypto.randomUUID()` y, si tu versión de n8n no lo expone, cae en un generador alterno.

## Si algo falla

| Síntoma | Qué mirar |
|---|---|
| El webhook responde 403 | La credencial *Header Auth* no coincide con la cabecera que manda tu plataforma de voz |
| `TIPO_CITA_NO_ENCONTRADO` siempre | Los catálogos llegan en otra forma (revisa el bloque `CAMBIAR AQUÍ`) |
| `PROVEEDOR_NO_DISPONIBLE` siempre | URL o credencial del proveedor mal puestas: abre la ejecución y mira el nodo en rojo |
| La plataforma de voz espera hasta agotar el tiempo | Algún camino no termina en "Respond to Webhook" |
