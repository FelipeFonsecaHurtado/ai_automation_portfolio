# Instructivo: de la plantilla a tu agente de citas

Tiempo aproximado: 1 a 2 horas con una agenda que tenga API REST.

## Lo que necesitas

1. Una plataforma de agentes de voz que permita **herramientas durante la llamada** (mid-call tools) con webhook síncrono.
2. Un proveedor de agenda médica con **API REST** y una clave de API.
3. Un lugar donde correr un servidor Node 22 (Railway, Render, un VPS o un contenedor).

## Paso 1. Prueba la plantilla sin tocar nada

```bash
npm install && npm test && npm run demo
```

Si los 63 tests pasan, el entorno está bien. La demo corre contra una agenda simulada.

## Paso 2. Conecta tu proveedor de agenda

Abre `src/httpProvider.ts` y revisa cada método marcado `CAMBIAR AQUÍ`:

| Método | Qué cambiar |
|---|---|
| `listDoctors`, `listAppointmentTypes` | Ruta del catálogo y nombres de campos |
| `getAvailability` | Ruta y formato de fecha; debe devolver una lista de horarios ISO |
| `findPatient`, `createPatient` | Búsqueda por documento; el 404 de "no existe" ya está contemplado |
| `upsertAppointment` | Debe actualizar y no duplicar si llega el mismo ID. Si tu API solo tiene `POST`, ver "Idempotencia" abajo. También sirve para **reagendar** (mismo ID, hora nueva) |
| `cancelAppointment` | Cancelar con `DELETE` o con un cambio de estado. Si la cita ya no existe debe salir como `ProviderError(404)`: la herramienta lo trata como "ya cancelada" |

**Regla de oro:** todo error HTTP debe salir como `ProviderError(status)`. De ese código depende qué se reintenta.

## Paso 3. Variables de entorno

```bash
cp .env.example .env
```

Cambia `WEBHOOK_SECRET` por un texto aleatorio largo (el servidor no arranca con el de ejemplo ni con menos de 16 caracteres), pon `PROVIDER=http` y completa `PROVIDER_BASE_URL` y `PROVIDER_API_KEY`. En producción pon estas variables en el panel de tu hosting, no en un archivo.

## Paso 4. Despliega y prueba

```bash
npm start
curl localhost:8080/health
```

Prueba cada herramienta con `curl` antes de conectar el agente. Empieza por `get_clinic_context`.

## Paso 5. Registra las herramientas en tu plataforma de voz

Usa `tools/tool-definitions.json` como guía: URL base, cabecera `x-webhook-secret`, nombre, descripción y parámetros de cada una. Configura el **tiempo máximo en 30 segundos** o lo que permita tu plataforma, y que la respuesta sea síncrona.

## Paso 6. Pega el prompt

Usa [la plantilla del prompt](01-prompt-del-agente.md). Haz llamadas de prueba con casos difíciles: un doctor con nombre parecido a otro, un paciente nuevo, un horario ya ocupado, y una llamada con el proveedor apagado.

## Errores que vas a ver y qué significan

| `code` | Qué pasó | Qué hacer |
|---|---|---|
| `PROVEEDOR_403` | El proveedor rechazó la petición | Casi siempre un ID mal copiado que no se pudo corregir. Revisa `corrections` en el log |
| `PROVEEDOR_422` | Datos inválidos para el proveedor | Revisa el formato de fecha o los campos requeridos |
| `PROVEEDOR_NO_DISPONIBLE` | 5xx tras los reintentos | Falla del proveedor. El agente transfiere. Anota la hora para reportarla |
| `DOCTOR_AMBIGUO` | El nombre coincide con varios doctores | El agente pregunta cuál |
| `TIPO_CITA_AMBIGUO` | El ID apunta a dos tipos distintos | El agente transfiere: no se adivina |
| `FALTAN_DATOS` | El modelo no mandó un campo requerido | Revisa la descripción de la herramienta en tu plataforma |
| `CITA_NO_ENCONTRADA` | El ID no corresponde a ninguna cita **de ese paciente** | El agente lee `data.appointments` y pregunta cuál. Nunca se toca la cita de otra persona |
| `CITA_AMBIGUA` | El ID se parece a más de una cita del paciente | El agente pregunta cuál: no se adivina |
| `CITA_PASADA` | La cita ya pasó | El agente lo dice y ofrece agendar una nueva |
| `HORARIO_NO_DISPONIBLE` | El horario nuevo está ocupado | La cita actual **no se movió**; el agente ofrece uno de `data.alternatives` |
| `FECHA_PASADA` | El horario nuevo ya pasó | El agente pide otra fecha |

## Decisiones de diseño que conviene mantener

- **No escondas errores.** Dejar un flujo en "continuar ante fallo" oculta el problema y deja al agente sin datos. Es mejor devolver un `code` claro y transferir.
- **Separa errores propios de errores del proveedor.** Con el log de cada ejecución (entrada, salida y tiempos) puedes saber de quién es la falla y reportarla con el endpoint, la cantidad de fallos y la hora de cada uno.
- **No cambies un flujo por un incidente aislado.** Primero confirma que se repite. Anota la decisión en el [registro de cambios](03-registro-de-cambios.md).
- **Los reintentos cuentan dentro del tiempo máximo.** Con 3 intentos y esperas de 0,4 y 0,8 s, más el tiempo de cada petición, una herramienta lenta puede acercarse al límite de 30 s. Si tu proveedor es lento, baja `attempts` o sube el tiempo máximo.
- **Ojo con las colas de la plataforma.** A veces una ejecución espera en cola y arranca mucho después de ser llamada: el agente da por perdida la primera, reintenta, y la primera termina creando el paciente. Por eso un 409 al crear paciente se trata como "ya existe".

## Idempotencia: si tu API no permite `PUT` con ID

Agendar es seguro de reintentar solo si repetirlo no duplica la cita. Opciones:

1. **ID generado por ti.** La herramienta crea el UUID una sola vez y lo manda en cada intento (lo que hace esta plantilla). Funciona si la API actualiza cuando recibe un ID existente.
2. **Clave de idempotencia.** Si tu proveedor acepta una cabecera `Idempotency-Key`, mándala con el ID de la cita.
3. **Comprobar antes de reintentar.** Si ninguna de las dos existe, antes de reintentar un 5xx llama a `findAppointments` y revisa si la cita ya quedó.
