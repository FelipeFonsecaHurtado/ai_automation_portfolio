# 4 · Estado real y límites

[← Volver al proyecto](../../README.md) · [English](../en/04-status-and-limits.md)

Lo que este prototipo **no** es ni hace, dicho claro.

## Estado real

- **Es la copia de demostración de un flujo real.** El original se encendió el 1 de enero de 2027 y todavía no tiene resultados que mostrar: el día que se escribió esto solo registraba una ejecución automática, y era un caso de prueba; las otras diez fueron manuales.
- **Comprobado en el original:** leer un caso de Bitrix24 y dejarle un comentario.
- **Sin comprobar en el original con un caso real:** el envío del correo y el cambio de etapa.
- **Comprobado en esta copia:** la lógica de sus nodos de código, **fuera de n8n**, con respuestas de la IA simuladas a mano (92 pruebas). Además, las versiones de los nodos y los nombres de sus parámetros se contrastaron con las definiciones de nodos de una instancia de n8n.
- **Esta copia no se ha importado ni ejecutado en n8n.** El banco de pruebas imita lo justo de n8n (nodos Code, condiciones, expresiones y el nodo Set); si n8n se comporta distinto en algún detalle, las pruebas no lo ven.
- **Las respuestas de la IA de las pruebas están escritas a mano**, no son salidas de ningún modelo. Prueban qué hace el código con cada tipo de respuesta, no la calidad de lo que escribiría Claude.
- **No hay métricas**: ni tiempo ahorrado, ni casos resueltos, ni satisfacción. Este proyecto no afirma ninguna.

## Límites del diseño

- **Cada caso se atiende una sola vez.** Si el equipo lo resuelve después, la IA no vuelve a escribir ni lo mueve a «Solucionado».
- **La IA no consulta centrales telefónicas ni otros sistemas.** Solo conoce el caso, los correos y la ficha; por eso el mensaje de sistema le prohíbe decir que revisó algo.
- **El filtro de temas prohibidos busca palabras.** Bloquea de más («aprecio» contiene «precio») y deja pasar frases escritas de otra forma («pagar» no es «pago»). Es una red de seguridad, no una garantía.
- **Los ocultamientos también son patrones.** Un número escrito de forma rara o una clave sin la palabra «clave» o «contraseña» delante puede llegar a la IA.
- **La IA puede equivocarse en lo que sí decide:** el tipo de caso, si es urgente y si el equipo ya terminó. El código exige un correo del equipo para dar algo por resuelto, pero no juzga si ese correo de verdad resolvió el problema.
- **Depende de que la ficha esté bien y al día.** Una ficha que diga algo falso produce respuestas falsas con buen tono.
- **La clave de ejemplo se acepta.** Mientras `token_aviso` valga `CAMBIA_ESTA_CLAVE`, cualquiera que conozca la dirección del webhook puede enviar avisos.
- **Detalle que hoy no ocurre:** si faltara el correo o el contacto del caso, «Armar borrador» no enviaría el correo pero dejaría la etapa de destino en el plan. No pasa porque «Preparar caso» ya manda a una persona los casos sin correo (hay una prueba que lo documenta).

## Lo que encuentra el auditor del proyecto 04

`npm run audit` pasa este flujo por el [auditor de flujos n8n](../../../04-automation-audit-guide) y da 7 hallazgos. Están a la vista, con su explicación:

| Hallazgo | Nodo | Qué pasa en realidad |
|---|---|---|
| Continúa ante un fallo (alta) | Redactar con IA | A propósito: si la IA falla, «Armar borrador» lo detecta y el caso pasa a una persona. Tiene prueba. |
| Continúa ante un fallo (alta) | Enviar correo al cliente | A propósito: «Registrar resultado» comprueba que Bitrix24 confirmó el envío; si no, no mueve el caso y pide revisarlo. Tiene prueba. |
| Continúa ante un fallo (alta) | Mover de etapa | A propósito: «Dejar borrador en el caso» agrega «No se pudo mover de etapa» al comentario. Tiene prueba. |
| Sin reintento (media) | Enviar correo al cliente | A propósito: repetir el envío podría mandar el correo dos veces. |
| Sin reintento (media) | Mover de etapa | **Mejorable:** mover a la misma etapa dos veces no hace daño, así que aquí se podría reintentar. |
| Sin reintento (media) | Dejar borrador en el caso | A propósito: repetirlo podría duplicar el comentario. |
| Sin flujo de errores (media) | Todo el flujo | **Pendiente de verdad:** si algo falla fuera de lo previsto, nadie recibe un aviso. Falta configurar un flujo de errores en n8n. |

Cinco de los siete hallazgos son decisiones conscientes (tres de ellas con su manejo probado) y dos son mejoras pendientes. Se dejan así en la copia para que coincida con el flujo original.

## Sobre los datos

- **Todo es inventado**: «Cliente A» y «Cliente B», los correos `.example`, los teléfonos del rango 555-01xx, los casos y las fichas. No hay nada de ningún cliente real.
- **No es un producto en producción.** Es un prototipo para enseñar el patrón: CRM → identificar al cliente → IA redacta → el código decide → se deja registro.
