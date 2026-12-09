# Guía de diseño: entrevistas agendadas con un agente de voz

Cubre los dos momentos del proceso: **reservar** la entrevista y **llamar** al candidato a la hora de su cita.

## Parte 1. Reservar con la respuesta real del calendario

### El fallo que se quiere evitar

El agente ofrece un horario, la herramienta llama al flujo de reserva **sin esperar su resultado**, recibe una respuesta vacía y le dice al candidato "listo, quedó agendada". Pero el calendario rechazó la reserva. El candidato espera una entrevista que no existe.

Causas típicas que se combinan:

- La herramienta no es sincrónica: no espera la respuesta del flujo.
- Los reintentos ante un error 400 duran minutos. Un 400 no se arregla repitiéndolo.
- El agente reserva un horario que no estaba en la disponibilidad (lo inventó o lo copió mal).
- El plan B tenía datos de prueba fijos.

### Cómo lo resuelve `bookInterview`

1. **Valida el horario.** Debe ser exactamente uno de los que devolvió la consulta de disponibilidad (se comparan instantes, no texto). Si no, responde `HORARIO_NO_OFRECIDO` sin llamar al calendario.
2. **Intenta con la cuenta principal** y, si responde 429 (límite de la API), 5xx o no responde, **con la cuenta de respaldo**.
3. **Corta de inmediato ante un 4xx** (menos el 429): reintentar o cambiar de cuenta no arregla un dato rechazado, y solo hace esperar al candidato.
4. **Respeta un tiempo máximo.** El agente espera un límite por herramienta (por ejemplo 15 segundos). La función usa 12 y cancela lo que quede colgado.
5. **Responde con un mensaje para el modelo**, no solo un código:

| Código | Cuándo | Qué le dice al agente |
|---|---|---|
| `RESERVADA` | El calendario respondió 2xx | Ya puede confirmar y despedirse |
| `HORARIO_NO_OFRECIDO` | El horario no está en la disponibilidad | NO confirmar; usar exactamente uno de los horarios devueltos |
| `HORARIO_OCUPADO` | 409 | NO confirmar; disculparse y ofrecer otro |
| `DATOS_RECHAZADOS` | Otro 4xx | NO confirmar; verificar nombre y correo y reintentar una vez |
| `ERROR_TECNICO` | Todas las cuentas fallaron | NO confirmar; una persona del equipo lo contactará |

Cada respuesta incluye además `attempts` (cuenta y código de cada intento) para el registro, que no se le dice al candidato.

### Dónde va cada cosa en tu plataforma

- **Herramienta sincrónica.** En la plataforma de voz, activa la espera de la respuesta del webhook y pon el tiempo máximo.
- **Descripción del parámetro del horario.** Es la primera defensa: dile al modelo que debe usar *exactamente* un horario devuelto por la consulta de disponibilidad (texto en [Prompts y mensajes](02-prompts-y-mensajes.md)).
- **Rama de error en el flujo.** Si implementas esto en un flujo no-code en vez de código, cada resultado (éxito y cada tipo de fallo) debe terminar en una respuesta con su mensaje.

## Parte 2. Llamar al candidato justo a la hora de su cita

### Por qué un marcador de campañas no sirve

Un marcador recorre una lista de contactos: no entiende de citas ni de zonas horarias. Si la agenda está en hora de Colombia y los candidatos están en hora de Los Ángeles, "a las 3 de la tarde" significa dos instantes distintos.

### El flujo

1. **Leer la agenda.** `parseIcs` lee el `.ics` exportado del calendario y saca, por cada cita, id, hora, estado, nombre, correo y teléfono.
2. **Planear.** `planCalls` convierte cada hora al instante UTC exacto (respetando la zona del evento y el horario de verano), escribe esa hora también en la zona del candidato, y **omite con motivo** lo que no se puede llamar:

| Motivo | Significado |
|---|---|
| `cancelada` | La cita está cancelada |
| `sin-telefono` / `telefono-invalido` | No hay teléfono o no se puede llevar a formato internacional |
| `sin-hora` | Evento de día completo o fecha ilegible |
| `ya-paso` | La hora ya pasó (hay unos minutos de gracia) |
| `recurrente` | Los eventos recurrentes no se expanden: crea las citas una por una |
| `duplicada` | La misma cita aparece dos veces; gana la de mayor `SEQUENCE` |
| `sin-id` | El evento no trae UID, así que no se podría cancelar luego |

3. **Esperar y llamar.** Cada llamada se envía a un flujo que espera hasta `callAtUtc` y entonces lanza la llamada con el asistente de voz y las variables del candidato (nombre y la hora local, `callAtLocal`). Usa el "esperar hasta una fecha" de tu plataforma de automatización o un programador propio.

### Cancelaciones y cambios de hora

Una cita puede cancelarse o moverse después de haber programado la llamada. Para no llamar a quien ya no tiene cita:

1. Guarda el plan que ya enviaste (el id de cada cita sirve como identificador de la llamada).
2. Cada vez que leas la agenda, calcula el plan nuevo y compáralo: `diffPlans(planAnterior, planNuevo)` devuelve `create` (citas nuevas), `move` (cambió la hora o el teléfono: cancela la llamada vieja y crea la nueva) y `cancel` (la cita se canceló o desapareció).
3. Aplica cada grupo en tu plataforma: cancela las ejecuciones en espera y programa las nuevas.

### Lo que no cubre este prototipo

- **Transferencia al reclutador** si el candidato lo pide: depende de tu plataforma de voz. El prompt de ejemplo describe cuándo hacerlo.
- **Eventos recurrentes**: se omiten a propósito (ver la tabla).
- **Reintento si el candidato no contesta**: define una política (por ejemplo, un segundo intento a los 10 minutos y un mensaje de texto).
- **Programador**: el prototipo calcula el plan; quien espera y llama es tu plataforma de automatización o de voz.

## Antes de ponerlo en producción

- [ ] La herramienta de reserva es sincrónica y el tiempo máximo cabe en el del agente.
- [ ] El parámetro del horario dice que se use exactamente uno de la disponibilidad.
- [ ] Hay una cuenta de respaldo y se probó forzando un 429.
- [ ] Se probó un 400 y se comprobó que el agente NO confirma.
- [ ] La agenda y los candidatos están en zonas horarias distintas en tus pruebas, y la hora que se dice en la llamada es la del candidato.
- [ ] Se probó una cita cancelada y una movida: la llamada vieja no sale.
- [ ] Un candidato sin teléfono no rompe el flujo.
- [ ] Hay un registro de cada llamada programada y de cada intento de reserva.
