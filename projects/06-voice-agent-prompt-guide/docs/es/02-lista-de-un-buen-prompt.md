# Lista de lo que debe tener un buen prompt de voz

[← Volver al proyecto](../../README.md) · [English](../en/02-good-prompt-checklist.md)

Plantilla completa y revisada en [`examples/prompt-base.md`](../../examples/prompt-base.md). Lo marcado «CAMBIAR AQUÍ» es lo que cada quien adapta.

## Estructura (en este orden)

1. **Rol y objetivo.** Quién es y qué hace, en 2 o 3 líneas.
2. **Reglas críticas.** Las 5 o 6 que no pueden fallar, arriba de todo y numeradas (anuncio = acción, transferencia real, cita = herramienta, IDs exactos, datos ya dichos, no repetir en círculo).
3. **Tono.** Frases cortas, una pregunta por turno, varía la redacción, no narra pasos internos, idioma.
4. **Contexto.** Datos cortos y estables: dirección, horario, qué ofrece. Lo largo va a una base de conocimiento.
5. **Pronunciaciones.** Teléfonos, correos, fechas, horas, precios, documentos y nombres difíciles, con ejemplos entrada → salida.
6. **Herramientas.** Lista cerrada, cuándo usar cada una, qué hacer si fallan y cuándo NO usarlas.
7. **Reglas.** Las generales: consultar antes de afirmar, turno del agente tras un resultado, preguntas médicas, fuera de tema, interrupciones.
8. **Flujo de la conversación.** Un paso por situación, cada uno con «Sale cuando…».
9. **Escalamiento y seguridad.** Dentro y fuera de horario, urgencias, qué decir si la transferencia falla.

## Detalles de plataforma que ahorran sorpresas

- **Variables.** Solo se llenan las de **llave simple** `{nombre}`. Las de doble llave `{{nombre}}` llegan como «NOT SET». El revisor lo marca.
- **Mensaje inicial.** En unos modos se pronuncia tal cual; en otros hay que escribir «Di exactamente esto: "…"». Si el mensaje inicial ya hace una pregunta, el flujo debe decir **no la repitas** y esperar.
- **Teclado numérico.** Para documentos y teléfonos suele ser más fiable que la voz: pídelo por teclado, nunca lo leas en voz alta y confirma con el nombre (o repite el teléfono para que lo confirmen). Cuando llega un dígito por teclado, el turno es del agente de inmediato.
- **Idioma.** Si fijas el idioma («solo español»), que no haya idiomas secundarios configurados. Si la voz habla un idioma que no es el nativo del modelo, una línea de ritmo («habla despacio y claro») ayuda.
- **Fecha y hora.** Con una herramienta (`get_current_time`), siempre.
- **Colgar y transferir** son herramientas de la plataforma: descríbelas en el prompt como acciones silenciosas.
- **Reenganche por silencio.** Escribe también el mensaje de «¿sigues ahí?»: si había una acción pendiente (consultar, registrar, transferir), debe **ejecutarla**, no solo preguntar.
- **Temperatura y razonamiento.** Para flujos con reglas, una temperatura moderada y probar la versión del modelo con llamadas reales; un modelo nuevo no siempre sigue mejor un prompt escrito para otro.
- **Longitud.** Por encima de ~3.500 palabras, mover datos a la base de conocimiento.

## Cómo probar un prompt (antes y después de cambiarlo)

1. Pasa el revisor: `npm run check` (o `node scripts/check.ts mi-prompt.md`). Arregla primero lo grave.
2. Haz 5 llamadas de prueba, una por cada camino: lo normal, el dato que la persona ya dijo, una herramienta que falla, una persona que pide un humano, una pregunta fuera de tema.
3. Mira la transcripción, no el resultado: ¿hubo silencios después de «un momento»? ¿confirmó algo que la herramienta no confirmó? ¿repitió una pregunta?
4. Un cambio a la vez. Si cambias cinco cosas y mejora, no sabes cuál ayudó; si empeora, tampoco.
5. Guarda el prompt anterior y anota **qué problema** arreglas con cada cambio (ver el registro de cambios del proyecto 03).

## Qué NO hace el revisor

Busca la presencia de cada idea con expresiones regulares, en español y en inglés, y marca un conjunto de frases que contradicen las reglas («di que quedó agendada aunque la herramienta falle», «inventa», «ignora los errores»). No entiende si la regla está **bien escrita**, no detecta toda contradicción posible ni sabe si el flujo es correcto: sirve para no olvidar cosas, no para reemplazar las llamadas de prueba.
