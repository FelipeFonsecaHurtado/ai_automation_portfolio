# Reglas para prompts de agentes de voz, con ejemplos antes / después

[← Volver al proyecto](../../README.md) · [English](../en/01-rules-with-examples.md)

> Cada regla nació de un fallo visto en llamadas reales de agentes en producción. Los ejemplos son ficticios y están redactados de nuevo; ninguno es texto de un cliente.

Un prompt de voz no se lee: se **escucha, turno a turno**. Lo que en un chat es un detalle (una frase de más, una pregunta doble) por teléfono es una llamada perdida. Estas reglas están ordenadas de mayor a menor daño. El revisor de este proyecto (`npm run check`) busca cada una.

## 1. Anuncio = acción

**El fallo.** El agente dice «un momento, lo verifico» y se queda callado: la herramienta nunca se llamó y la persona espera a que el agente hable (y el agente a que la persona hable).

| Antes | Después |
|---|---|
| «Cuando tengas el correo, di que registras los datos.» | «Si dices "un momento, registro tus datos", llama `crear_paciente` en ese mismo turno. Si no vas a llamar nada, no digas frase de espera: haz la siguiente pregunta.» |

**Por qué funciona.** Une la frase y la acción en un solo turno. Es la regla que más silencios elimina.

## 2. Transferencia real

**El fallo.** El agente dice «te comunico con una persona» y no ejecuta la transferencia; luego dice «ya casi te comunico» mientras la persona espera en una línea que nadie va a contestar.

| Antes | Después |
|---|---|
| «Si piden una persona, transfiere la llamada.» | «Nunca digas "te transfiero" sin ejecutar la herramienta en ese turno. Si después de llamarla sigues hablando con la persona, la transferencia falló: di una sola vez "No logré transferir la llamada en este momento" y ofrece seguir ayudando. Nunca digas "sigo intentando".» |

Complemento: si la persona pide un humano, ofrece **una sola vez** ayudarla tú («normalmente es más rápido»); si insiste, se molesta o ya hubo un fallo, transfiere sin más preguntas.

## 3. Cita = herramienta (no confirmar de más)

**El fallo.** El agente confirma una cita que el sistema nunca creó (la herramienta falló o ni se llamó). La persona llega y no existe. Es el error más caro: parece que todo salió bien.

| Antes | Después |
|---|---|
| «Cuando la persona elija un horario, agenda la cita y confírmala.» | «Nunca digas que quedó agendada si `crear_cita` no devolvió éxito en ESTA llamada. Antes del cierre revisa en orden: ¿el paciente existe?, ¿dijo "sí" al horario repetido?, ¿la herramienta respondió con éxito? Si falta algo, hazlo ahora.» |

Y del lado de la herramienta (ver proyecto 03): que devuelva un mensaje para el modelo, «NO confirmes la cita, ofrece otro horario», cuando el sistema la rechaza.

## 4. IDs exactos

**El fallo.** Los modelos copian mal los IDs largos (cambian un carácter) o los leen en voz alta. La siguiente herramienta recibe un ID que no existe.

| Antes | Después |
|---|---|
| «Usa el ID del doctor para consultar la agenda.» | «Copia `doctor_id` exactamente como lo devolvió la herramienta, sin cambiar ni un carácter, y nunca lo leas en voz alta. Para confirmar con la persona usa el nombre, no el ID.» |

El proyecto 03 agrega la red de seguridad del lado del código (reparar IDs casi iguales); la regla del prompt reduce cuántas veces hace falta.

## 5. Si una herramienta falla

**El fallo.** No hay instrucción: el agente inventa el resultado, reintenta sin fin o se queda mudo.

| Antes | Después |
|---|---|
| *(nada)* | «Si una herramienta falla, reintenta una vez sin narrarlo. Si falla dos veces, di "No logré completarlo en este momento" y aplica el Escalamiento. Nunca inventes el resultado.» |

## 6. No repetir en círculo

**El fallo.** Una búsqueda falla, el agente pide el dato otra vez, falla otra vez, y la persona termina colgando molesta.

| Antes | Después |
|---|---|
| «Si no encuentras al médico, pide el nombre de nuevo.» | «Si vas a hacer la misma pregunta por tercera vez, si la persona rechaza dos veces lo que ofreces o si una búsqueda falla dos veces, no empieces de nuevo: aplica el Escalamiento en ese mismo turno.» |

## 7. Datos ya dichos

**El fallo.** La persona dice «quiero una cita de control con el cardiólogo para marzo» y el agente pregunta «¿para qué especialidad?» y «¿para cuándo?».

| Antes | Después |
|---|---|
| «Pregunta especialidad, tipo de cita y fecha.» | «Extrae de cada frase todo lo que la persona ya dio y no se lo vuelvas a preguntar. Si dijo un mes ("para marzo"), úsalo como fecha de inicio de la búsqueda.» |

## 8. Turnos cortos, una pregunta por turno

Por teléfono la gente recuerda **una** cosa. Pide 1 o 2 frases cortas por turno y una sola pregunta. Varía la redacción («no repitas la misma frase dos veces seguidas») para que no suene a grabación. Ofrece como máximo **2 opciones** por turno; leer una lista de cinco nombres es el mejor camino a «¿cómo dijo?».

## 9. La hora sale de una herramienta

**El fallo.** El agente «sabe» qué día es por lo que dice el prompt, y se equivoca; o el prompt trae un desfase como «UTC-8» escrito, que deja de ser cierto el día que cambia la hora.

| Antes | Después |
|---|---|
| «Hoy es 8 de diciembre. Estamos en UTC-5.» | «Antes de consultar agenda llama `get_current_time`. Nunca calcules fechas ni zonas horarias de memoria; si necesitas convertir, usa la herramienta.» |

Las cuentas de fechas («dentro de tres días hábiles»), las conversiones de zona horaria y cualquier aritmética se **delegan a una herramienta o al servidor** (proyecto 01). El modelo conversa; el código calcula.

## 10. Pronunciaciones

Lo que el modelo lee mal, lo lee mal siempre. Una sección «Pronunciaciones» con ejemplos de **entrada → salida** arregla casi todo:

- **Teléfonos:** en grupos de dos o tres dígitos, con el ritmo de tu país.
- **Correos:** «@» = «arroba», «.» = «punto», «-» = «guion», «_» = «guion bajo»; para deletrear, palabras («c de casa, o de oso»).
- **Fechas y horas:** «Día de Mes», año solo si no es el actual; «14:30» → «dos y media de la tarde»; si una herramienta devuelve ISO, conviértelo antes de decirlo.
- **Precios:** «$370.000» → «trescientos setenta mil pesos».
- **Documentos de identidad:** no leerlos en voz alta; confirmar con el nombre de la persona.
- **Nombres difíciles** (marcas, apellidos, siglas): escribe cómo se dicen, por ejemplo con guiones («Hurtado» → «Ur-tá-do»).
- **Pausas:** si la plataforma lo permite, marca pausas breves antes de una pregunta o tras dar un dato.

## 11. Herramientas: cuáles existen y cuándo NO usarlas

Lista **todas** las herramientas con una línea cada una y añade «no existe ninguna otra: no intentes usar herramientas que no estén en esta lista». Agrega un bloque «Cuándo NO usar herramientas» (saludos, datos que ya están en el contexto): evita llamadas inútiles que alargan los silencios.

- Dile al modelo **cuándo** llamar cada una y qué necesita antes (por ejemplo «`buscar_paciente`: solo después de recibir el documento»).
- Las herramientas que escriben (crear, cancelar) se llaman **una sola vez** y solo con el «sí» explícito de la persona.
- Al reagendar: primero crea la cita nueva y **solo si salió bien** cancela la vieja.

## 12. Flujo con condiciones de salida

Cada paso del flujo dice cuándo termina: «Sale cuando `crear_cita` respondió con éxito y se lo dijiste a la persona». Sin condición de salida el agente se queda en el paso anterior o salta al siguiente sin haber terminado.

## 13. Escalamiento con horario

Define **dos caminos**: dentro del horario hábil (frase fija + transferencia en el mismo turno) y fuera de él (decir el horario de atención y ofrecer otra ayuda). Un agente que promete transferir a las 11 de la noche a una línea que nadie contesta es peor que no ofrecer nada.

## 14. Temas fuera de alcance

Una frase fija de redirección («Por esta línea solo puedo ayudarte con citas. ¿Continuamos?») evita que el agente opine de lo que sea. Para preguntas médicas o legales: **no interpretar**, derivar al especialista; si hay una urgencia, transferir.

## 15. Cierre y colgar

Al terminar: una frase de despedida y la herramienta de colgar **en silencio**. Después no se genera audio. Sin esto el agente se despide dos veces o cuelga sin decir nada.

## 16. Lo que no va en el prompt

Listas largas (profesionales, tarifas, convenios, preguntas frecuentes) **no van en el prompt**: con más de ~3.500 palabras el modelo pierde el foco. Van en una base de conocimiento que se consulta con una herramienta. Si el prompt crece, probablemente falta una herramienta, no más texto.

---

## Y el lado de la evaluación posterior a la llamada

Los campos que se llenan al terminar la llamada (¿agendó?, ¿transfirió?, ¿por qué?) son tan importantes como el prompt, y se pueden volver ruido si se redactan con ligereza.

- **Define la condición de verdad con la herramienta.** «`agendo` = TRUE solo si en la transcripción aparece `crear_cita` con respuesta exitosa. Si falló o no se ejecutó, FALSE aunque se haya mencionado un médico o una fecha». Si no, el campo mide lo que el agente *dijo*, no lo que *pasó*.
- **Separa «dijo que transfería» de «transfirió».** Dos campos: uno para la transferencia ejecutada y otro para la fallida (dijo que transfería y la llamada siguió).
- **Valor por defecto «no preguntado».** Para respuestas sí/no usa tres valores (`sí`, `no`, `no_preguntado`): un «false» no distingue «dijo que no» de «nunca se lo pregunté» y arruina los reportes.
- **Un campo por motivo de transferencia** (pidió persona, no encontró médico, fallo de documento, bucle…) te dice qué parte del flujo mejorar.
- **Una definición de «misión cumplida» explícita**, con casos que cuentan y casos que no (colgó antes de resolver, falla técnica, silencio).
