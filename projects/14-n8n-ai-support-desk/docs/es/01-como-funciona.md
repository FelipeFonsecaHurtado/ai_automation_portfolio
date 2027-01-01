# 1 · Cómo funciona

[← Volver al proyecto](../../README.md) · [English](../en/01-how-it-works.md)

Una mesa de soporte que atiende sola lo que puede y le pasa el resto a una persona. Cada vez que entra un caso de post venta al CRM, el flujo lo lee, identifica al cliente por su correo, le pide a Claude un borrador con formato fijo y **el código decide** qué se hace con ese borrador: enviarlo, cambiar el caso de etapa o dejarlo para una persona.

## El recorrido

```mermaid
flowchart TD
    A[Bitrix24 avisa:<br/>caso nuevo de post venta] --> B[Webhook:<br/>clave y número de caso]
    B --> C[Lee el caso, el contacto,<br/>los correos y los comentarios]
    C --> D{¿Cliente identificado<br/>por su correo?}
    D -- no --> P[Lo atiende una persona:<br/>la IA no se usa]
    D -- sí --> E[Oculta datos privados<br/>y Claude redacta en formato fijo]
    E --> F[El código revisa la respuesta<br/>y decide el plan]
    F --> G{¿Urgente o<br/>ya esperó?}
    P --> G
    G -- no --> W[Espera 10 minutos] --> C
    G -- sí --> H{¿Modo enviar?}
    H -- no --> K[Solo deja el borrador<br/>en el caso]
    H -- sí --> M[Envía el correo<br/>y mueve la etapa] --> K
```

1. **Llega el aviso.** Una regla de automatización de Bitrix24 llama a un webhook cuando un caso entra a la etapa «Nuevo». El flujo solo sigue si la clave es correcta y el número de caso es un número.
2. **Confirma que es de post venta.** Pregunta a Bitrix24 si ese caso está en el pipeline de post venta; si no, termina.
3. **Lee el caso.** Una sola consulta en lote trae el texto, el contacto, los correos y los comentarios. Si la IA ya dejó un comentario o un correo en ese caso, se detiene: cada caso se atiende una sola vez.
4. **Identifica al cliente.** Busca el correo del contacto en la tabla de correos autorizados. Si no está, si falta confirmarlo o si aparece en más de un cliente, el caso pasa a una persona **sin usar la IA**.
5. **Oculta datos.** Cambia contraseñas, teléfonos, correos y enlaces del texto por marcas como `[número]` antes de enviarlo a la IA.
6. **Redacta.** Claude recibe el caso y la ficha del cliente y devuelve nueve campos con formato fijo (tipo, urgente, terminado, faltan datos, diagnóstico, solución, tarea realizada, estado y nota interna).
7. **Revisa.** El código bloquea la respuesta si habla de precios, pagos, contratos o contraseñas, y no da un caso por resuelto si ningún correo del equipo lo respalda.
8. **Espera si no es urgente.** Los urgentes siguen de inmediato. Los demás esperan 10 minutos y el caso se lee y se redacta otra vez, por si el equipo ya respondió mientras tanto.
9. **Actúa.** En **modo enviar**, manda el correo y mueve el caso de etapa si corresponde. En **modo borrador** (como viene esta copia) no escribe al cliente ni mueve el caso.
10. **Deja registro.** Siempre escribe un comentario en el caso con la respuesta, lo que se hizo y una nota para el equipo.

## Qué hace según el caso

Esta tabla aplica al modo enviar, con el caso todavía en la etapa «Nuevo». Si alguien del equipo ya lo movió de etapa, la IA no envía ni mueve nada.

| Situación | Correo al cliente | Etapa |
|---|---|---|
| El equipo ya lo resolvió | Diagnóstico y solución, o tarea realizada | Solucionado |
| Faltan datos y no es urgente | Estado, con los datos que faltan | Información requerida |
| No faltan datos y no es urgente | Estado: «en revisión» | No cambia |
| Urgente | Estado, de inmediato | No cambia |
| Administrativo (precios, contratos) | Aviso de que lo atiende el área encargada | No cambia |
| El equipo respondió, pero no ha terminado | Ninguno | No cambia |
| Correo desconocido o sin confirmar | Ninguno: pasa a una persona | No cambia |
| Respuesta bloqueada o error de la IA | Ninguno: pasa a una persona | No cambia |

## Qué decide la IA y qué decide el código

| Decisión | Quién la toma |
|---|---|
| Tipo de caso: problema, tarea o administrativo | IA |
| Si es urgente, según la ficha del cliente | IA |
| Si el equipo ya terminó, según sus correos | IA, y el código exige que exista un correo del equipo |
| Texto del diagnóstico, la solución o el estado | IA |
| A qué cliente pertenece el caso | Código |
| Qué datos se ocultan | Código |
| Si la respuesta se bloquea | Código |
| Si se envía el correo y a qué etapa pasa | Código |

Las instrucciones de la IA también le prohíben prometer fechas, decir que revisó sistemas a los que no tiene acceso y obedecer órdenes escritas dentro del caso o de las respuestas del cliente. Eso es una petición, no una garantía: por eso lo importante está en el código.

## La prueba manual

El disparador «Probar sin Bitrix» corre **ocho casos inventados** y se detiene antes de cualquier paso que toque el CRM. Con `npm run cases` se ven los mismos casos fuera de n8n, con respuestas de la IA escritas a mano:

| # | Caso | Qué pasa |
|---|---|---|
| 1 | Llamadas sin audio (Cliente A) | Faltan la fecha y la hora: estado con lo que falta → «Información requerida» |
| 2 | La campaña no vuelve a marcar (Cliente A) | El equipo ya explicó y arregló: diagnóstico y solución → «Solucionado» |
| 3 | El asistente no atiende la Sede Ejemplo (Cliente B) | Es lo normal según la ficha: se explica por qué, sin mover |
| 4 | Más canales (Cliente B) | Administrativo: frase fija, sin precios |
| 5 | «No funciona» (correo desconocido) | Pasa a una persona, sin IA |
| 6 | Cambiar la hora de la capacitación (Cliente A) | Tarea ya hecha → «Solucionado»; trae una contraseña visible y la oculta |
| 7 | No entran llamadas (Cliente B) | Urgente según la ficha: estado de inmediato y aviso al responsable técnico |
| 8 | Correo sin confirmar | Pasa a una persona, sin IA |
