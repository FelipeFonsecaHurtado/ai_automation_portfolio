# 3 · The rules live in the code

[← Back to the project](../../README.md) · [Español](../es/03-las-reglas-en-el-codigo.md)

The AI drafts and classifies; **what gets sent and where the case goes is decided by code**. There are seven nodes with JavaScript. These are the fragments that matter, copied from the flow (the full code is in `workflow/soporte-ia-demo.json`). A test checks that every fragment on this page is still identical to the one in the flow. The code is in Spanish, as in the flow; the explanations are in English.

## Leer aviso: rejects notifications without the key

```js
if (!/^[0-9]+$/.test(id)) return [];
// Sin la clave correcta no se atiende ningún aviso
if (!cfg.token_aviso || clave !== cfg.token_aviso) return [];
```

If the case number is not valid or the key does not match, the flow ends there. *Limit:* the sample key (`CAMBIA_ESTA_CLAVE`) is also accepted: you must change it.

## Caso: avoids answering twice

```js
if (comentarios.some(c => /(Borrador|Respuesta) de soporte \(IA\)/.test(String(c.COMMENT || '')))) return [];
```
```js
if (lista.some(a => String(a.SUBJECT || '').trim() === 'Soporte Demo - Caso #' + d.ID)) return [];
```

It looks for an earlier AI comment or email on that case. If it finds one, it does nothing else.

## Preparar caso: hides data before the AI

```js
const ocultar = t => t.replace(/((?:contrase(?:ñ|n)as?|password|passwd|pass|pwd|clave|secret)[ \t]*(?:voip|sip)?[ \t]*[:=][ \t]*)(\S+)/gi, '$1[oculto]');
const paraIA = t => ocultar(t)
  .replace(/https?:[/][/]\S+/gi, '[enlace]')
  .replace(/[^\s@]+@[^\s@]+/g, '[correo]')
  .replace(/[+]?[0-9(][0-9 \t().-]{5,}[0-9]/g, m => /^[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(m) || m.replace(/[^0-9]/g, '').length < 7 ? m : '[número]');
```

`ocultar` masks passwords. Dates and short numbers are kept, because they help understand the case. The person reviewing the draft does see the original text, except for the password.

## Preparar caso: decides whether it goes to a person

```js
if (!correo) motivo = 'El caso no tiene un correo de contacto.';
else if (!filas.length) motivo = 'El correo no está en la lista de clientes.';
else if (clientes.length > 1) motivo = 'El correo está en más de un cliente.';
else if (!confirmado && (!c.prueba || c.exigir_confirmado)) motivo = 'El correo está en la lista, pero falta confirmarlo.';
else if (!ficha) motivo = 'El cliente no tiene ficha.';
```

If there is a reason, the AI is not used. That way information from two customers is never mixed and nothing is written to an email nobody confirmed.

## Armar borrador: blocks topics the AI must not handle

```js
const prohibido = /precio|costo|cuesta|tarifa|factur|licencia|contrato|cotiza|descuento|\bpagos?\b|contraseñ|password|[$][ ]?[0-9]/i;
if (prohibido.test([r.diagnostico, r.solucion, r.tarea_realizada, r.estado].join(' ')) && r.tipo !== 'administrativo') {
```

It checks only what the AI wrote, not the customer's text. For administrative cases the AI's text is not used at all, only a fixed sentence.

## Armar borrador: does not believe a "finished" without backing

```js
} else if (c.equipo_respondio && r.terminado && r.tipo === 'problema' && t(r.diagnostico) && t(r.solucion)) {
```

To treat a problem as solved, the AI must say `terminado`, a team email must exist, and the AI must have written both a diagnosis and a solution. If anything is missing, the case goes out as a plain status.

## Armar borrador: decides the send and the stage

```js
let plan = nada;
if (origen.etapa === 'C1:NEW') {
  if (resultado === 'problema' || resultado === 'tarea') plan = { responder: true, etapa: 'C1:SOLUCIONADO' };
  else if (!c.equipo_respondio) plan = { responder: true, etapa: resultado === 'estado' && r.faltan_datos === true && !r.urgente ? 'C1:INFO_REQUERIDA' : '' };
}
```

If someone on the team already moved the case out of "New", the AI sends nothing. Then the mode and the test recipient decide whether the plan is carried out:

```js
const permitido = !soloA || soloA === String(origen.correo || '').trim().toLowerCase();
```
```js
const activo = !c.prueba && cfg.modo === 'enviar' && permitido;
```

## Registrar resultado: does not assume the send worked

```js
const enviado = c.enviar && !!$input.first().json.result;
const fallo = c.enviar && !enviado;
```

If Bitrix24 does not confirm the email, the case does not change stage and the comment asks a person to check whether it went out before replying.

## What tests what

| Rule | Where it is tested |
|---|---|
| Key, case number and notification shapes | `test/nodes.test.ts` (Leer aviso) |
| Not answering twice | `test/nodes.test.ts` (Caso) and `test/flow.test.ts` (the subject it sends is the one "Caso" recognizes) |
| Hidden data and reasons to go to a person | `test/nodes.test.ts` (Preparar caso) and `test/flow.test.ts` (no private data reaches the AI) |
| Topic filter, sending, stage, mode and test recipient | `test/nodes.test.ts` (Armar borrador, Registrar resultado) |
| The eight cases end to end | `test/flow.test.ts` |
| Names, connections, subject, configuration, sample data | `test/check.test.ts` and `test/workflow.test.ts` |

In addition, `npm run mutate` breaks the flow's code in 18 different ways (removing the topic filter, accepting notifications without the key, sending in draft mode, treating an unconfirmed email as sent…) and checks that the tests detect each one. If one slipped through, the command fails.
