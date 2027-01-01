# 4 · Real status and limits

[← Back to the project](../../README.md) · [Español](../es/04-estado-y-limites.md)

What this prototype is **not** and does **not** do, plainly.

## Real status

- **It is the demo copy of a real flow.** The original was switched on on 1 January 2027 and has no results to show yet: the day this was written it had recorded a single automatic execution, and it was a test case; the other ten were manual.
- **Checked in the original:** reading a Bitrix24 case and leaving a comment on it.
- **Not checked in the original with a real case:** sending the email and changing the stage.
- **Checked in this copy:** the logic of its code nodes, **outside n8n**, with hand-written simulated AI answers (92 tests). The node versions and parameter names were also compared against the node definitions of an n8n instance.
- **This copy has not been imported or run in n8n.** The test harness imitates just enough of n8n (Code nodes, conditions, expressions and the Set node); if n8n behaves differently in some detail, the tests will not see it.
- **The AI answers used in the tests are hand-written**, not outputs of any model. They test what the code does with each kind of answer, not the quality of what Claude would write.
- **There are no metrics**: no time saved, no cases solved, no satisfaction. This project claims none.

## Design limits

- **Each case is handled only once.** If the team solves it afterwards, the AI does not write again nor move it to "Solved".
- **The AI does not query phone systems or other systems.** It only knows the case, the emails and the profile; that is why the system message forbids it from saying it checked anything.
- **The forbidden-topics filter searches for words.** It over-blocks ("aprecio" contains "precio") and lets through sentences worded differently ("pagar" is not "pago"). It is a safety net, not a guarantee.
- **Data hiding is also pattern-based.** A number written in an odd way, or a key without the word "clave" or "contraseña" in front of it, can reach the AI.
- **The AI can be wrong about what it does decide:** the case type, whether it is urgent and whether the team has finished. The code requires a team email before treating something as solved, but it does not judge whether that email really solved the problem.
- **It depends on the profiles being right and up to date.** A profile that says something false produces false answers in a nice tone.
- **The sample key is accepted.** As long as `token_aviso` is `CAMBIA_ESTA_CLAVE`, anyone who knows the webhook address can send notifications.
- **A detail that does not happen today:** if the case's email or contact were missing, "Armar borrador" would not send the email but would leave the target stage in the plan. It does not happen because "Preparar caso" already sends cases without an email to a person (a test documents it).

## What the project 04 auditor finds

`npm run audit` runs this flow through the [n8n flow auditor](../../../04-automation-audit-guide) and gives 7 findings. They are in plain sight, with their explanation:

| Finding | Node | What really happens |
|---|---|---|
| Continues on failure (high) | Redactar con IA | On purpose: if the AI fails, "Armar borrador" detects it and the case goes to a person. Tested. |
| Continues on failure (high) | Enviar correo al cliente | On purpose: "Registrar resultado" checks that Bitrix24 confirmed the send; if not, it does not move the case and asks for a review. Tested. |
| Continues on failure (high) | Mover de etapa | On purpose: "Dejar borrador en el caso" adds "No se pudo mover de etapa" to the comment. Tested. |
| No retry (medium) | Enviar correo al cliente | On purpose: repeating the send could email the customer twice. |
| No retry (medium) | Mover de etapa | **Improvable:** moving to the same stage twice does no harm, so this one could be retried. |
| No retry (medium) | Dejar borrador en el caso | On purpose: repeating it could duplicate the comment. |
| No error workflow (medium) | The whole flow | **Genuinely pending:** if something fails in an unforeseen way, nobody gets notified. An error workflow still has to be set up in n8n. |

Five of the seven findings are conscious decisions (three of them with their handling tested) and two are pending improvements. They are left as they are in the copy so it matches the original flow.

## About the data

- **Everything is made up**: "Customer A" and "Customer B", the `.example` emails, the 555-01xx phone numbers, the cases and the profiles. There is nothing from any real customer.
- **It is not a production product.** It is a prototype to show the pattern: CRM → identify the customer → AI drafts → code decides → leave a record.
