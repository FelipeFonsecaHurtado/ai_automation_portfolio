# Guía: las 13 secciones indispensables de un prompt de voz

[← Volver al proyecto](../../README.md) · [English](../en/01-section-guide.md)

Un prompt de agente de voz no es un texto largo cualquiera: cada sección evita un fallo concreto que se repite en llamadas reales. Esta es la lista que usan todas las plantillas y que revisa `npm run check`. Los títulos van con `##`; el orden importa porque lo más grave va primero.

| # | Sección | Para qué sirve |
|---|---|---|
| 1 | **Rol y objetivo** | Quién es el agente, qué busca en la llamada y qué NO hace. Sin esto, improvisa. |
| 2 | **Reglas críticas** | Lo que nunca se puede romper (anuncio = acción, transferencia real, la herramienta manda…). Va arriba porque los modelos pesan más lo que leen primero. |
| 3 | **Personalidad y tono** | Cómo suena: frases cortas, una pregunta por turno, empatía. En voz, la longitud es parte del tono. |
| 4 | **Contexto** | El negocio, el horario y **cada variable `{x}`** que llega a la llamada. Si el prompt usa `{x}` y no está declarada aquí, el agente dirá las llaves en voz alta. |
| 5 | **Pronunciaciones** | Cómo decir teléfonos, correos, fechas, horas, precios y nombres difíciles. Sin esto, «14:30» sale como «catorce dos puntos treinta». |
| 6 | **Herramientas** | Cuáles existen, para qué y cuándo usarlas, y qué hacer si fallan. Incluye la hora actual, los IDs exactos y el colgar. |
| 7 | **Restricciones y límites** | Lo que no debe decir ni prometer, y cómo responder si preguntan si es una IA. |
| 8 | **Audio poco claro e interrupciones** | Respuestas de una palabra, silencios, ruido, llamadas entrecortadas, personas que interrumpen. Es la sección que más se olvida y la que más se nota por teléfono. |
| 9 | **Reglas** | Las normas de conducta del día a día (consultar antes de decir, no quedarse callado tras una herramienta). |
| 10 | **Flujo de la conversación** | Pasos numerados, cada uno con su condición de salida («Sale cuando…»). Sin condición de salida, el agente se queda dando vueltas. |
| 11 | **Situaciones frecuentes y objeciones** | Las negativas y dudas que más se oyen, con una sola respuesta por cada una. |
| 12 | **Seguridad y escalamiento** | Cuándo y cómo pasar a una persona (dentro y fuera de horario) y qué hacer ante una urgencia o una amenaza. |
| 13 | **Datos a guardar al final** | Los campos que se llenan al terminar la llamada: resultado, motivo, fecha. Es lo que luego se mide. |

## Lo que se añadió a la lista habitual

Los editores de prompts de varias plataformas ofrecen 7 u 8 de estas secciones (rol, personalidad, contexto, pronunciaciones, herramientas, reglas, flujo y, opcional, seguridad). Aquí se añadieron cinco que en llamadas reales marcan la diferencia:

- **Reglas críticas**, separadas de las reglas normales.
- **Restricciones y límites**, que incluye la respuesta ante «¿eres un robot?».
- **Audio poco claro e interrupciones.**
- **Situaciones frecuentes y objeciones.**
- **Datos a guardar al final.**

Y la de **Seguridad y escalamiento** aquí es obligatoria, no opcional: toda llamada puede necesitar pasar a una persona.

## Cómo lo comprueba el validador

`npm run check` busca los títulos `##` (en español o en inglés), avisa de las secciones que faltan o están fuera de orden, y además pasa el prompt por las 20 reglas del [proyecto 06](../../../06-voice-agent-prompt-guide). Es una revisión por patrones: encuentra lo que falta, **no** juzga si lo que escribiste es bueno. La prueba de verdad es llamar al agente y escuchar.
