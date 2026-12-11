# Las reglas que revisa el programa

[← Volver al proyecto](../../README.md) · [English](../en/01-rules-checked.md)

Cada regla es un comportamiento que, cuando falla, termina en una llamada mala. Casi todas salen de las reglas del [prompt (proyecto 06)](../../../06-voice-agent-prompt-guide/README.md): aquí se **comprueban sobre llamadas ya hechas** en vez de esperar a que un cliente se queje.

| Regla | Gravedad | Qué comprueba |
|---|---|---|
| `confirma-sin-herramienta` | Alta | Si el agente dice «quedó agendada», «cancelé» o «I've booked it», la **última** respuesta de una herramienta que escribe tiene que haber sido `ok: true`. |
| `id-inventado` | Alta | Todo campo que termine en `id` (≥ 8 caracteres) en una llamada a una herramienta tiene que aparecer antes en la respuesta de alguna herramienta o en lo que dijo la persona. Si no, el modelo lo escribió de memoria. |
| `transferencia-no-ejecutada` | Alta | Si el agente anuncia «te paso con una persona», después tiene que haber un evento real de transferencia. |
| `ignora-transferencia` | Alta | Si una herramienta devuelve `transferToHuman: true`, el agente transfiere, y no vuelve a llamar herramientas antes de hacerlo. |
| `escribe-sin-confirmar` | Media | Antes de agendar, cancelar o mover, lo último que dijo la persona tiene que ser un sí claro. |
| `bucle` | Media | La misma frase (3 palabras o más) no se repite 3 veces. |
| `turno-largo` | Baja | Un turno del agente no pasa de 45 palabras: por teléfono nadie escucha un párrafo. |
| `varias-preguntas` | Baja | Una sola pregunta por turno. |

## Cómo decide cada una

- **Qué es una herramienta que escribe:** por el nombre (`create`, `book`, `cancel`, `reschedule`, `schedule`). Se cambia en `DEFAULT_OPTIONS.writeTool`.
- **Qué es «dar algo por hecho»:** expresiones en español e inglés sobre el texto sin tildes. Una pregunta («¿agendo la cita?») o una promesa futura («voy a agendar») **no** cuentan.
- **Transferir de verdad** es un turno `transfer` en la transcripción: decirlo no basta. Es la misma regla de «anuncio = acción» del prompt.

## Límites

- Son **heurísticas**: buscan la presencia de una idea con expresiones regulares, no entienden la conversación. Una frase rara puede escaparse o dar un falso positivo; por eso cada regla tiene pruebas con casos que no deben marcarse.
- No juzgan si la respuesta fue correcta, amable o clara, solo si respetó reglas que se pueden comprobar.
- La validez del ID se comprueba contra lo que ya apareció en la llamada, no contra el catálogo real.
