# 3 · Las reglas están en el código

[← Volver al proyecto](../../README.md) · [English](../en/03-rules-in-the-code.md)

La IA redacta y clasifica; **lo que se envía y a dónde va el caso lo decide código**. Son siete nodos con JavaScript. Estos son los fragmentos que importan, copiados del flujo (el código completo está en `workflow/soporte-ia-demo.json`). Una prueba comprueba que cada fragmento de esta página siga siendo idéntico al del flujo.

## Leer aviso: rechaza avisos sin la clave

```js
if (!/^[0-9]+$/.test(id)) return [];
// Sin la clave correcta no se atiende ningún aviso
if (!cfg.token_aviso || clave !== cfg.token_aviso) return [];
```

Si el número del caso no es válido o la clave no coincide, el flujo termina ahí. *Límite:* la clave de ejemplo (`CAMBIA_ESTA_CLAVE`) también se acepta: hay que cambiarla.

## Caso: evita responder dos veces

```js
if (comentarios.some(c => /(Borrador|Respuesta) de soporte \(IA\)/.test(String(c.COMMENT || '')))) return [];
```
```js
if (lista.some(a => String(a.SUBJECT || '').trim() === 'Soporte Demo - Caso #' + d.ID)) return [];
```

Busca un comentario o un correo anterior de la IA para ese caso. Si lo encuentra, no hace nada más.

## Preparar caso: oculta datos antes de la IA

```js
const ocultar = t => t.replace(/((?:contrase(?:ñ|n)as?|password|passwd|pass|pwd|clave|secret)[ \t]*(?:voip|sip)?[ \t]*[:=][ \t]*)(\S+)/gi, '$1[oculto]');
const paraIA = t => ocultar(t)
  .replace(/https?:[/][/]\S+/gi, '[enlace]')
  .replace(/[^\s@]+@[^\s@]+/g, '[correo]')
  .replace(/[+]?[0-9(][0-9 \t().-]{5,}[0-9]/g, m => /^[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(m) || m.replace(/[^0-9]/g, '').length < 7 ? m : '[número]');
```

`ocultar` tapa las contraseñas. Las fechas y los números cortos se conservan, porque ayudan a entender el caso. La persona que revisa el borrador sí ve el texto original, salvo la contraseña.

## Preparar caso: decide si pasa a una persona

```js
if (!correo) motivo = 'El caso no tiene un correo de contacto.';
else if (!filas.length) motivo = 'El correo no está en la lista de clientes.';
else if (clientes.length > 1) motivo = 'El correo está en más de un cliente.';
else if (!confirmado && (!c.prueba || c.exigir_confirmado)) motivo = 'El correo está en la lista, pero falta confirmarlo.';
else if (!ficha) motivo = 'El cliente no tiene ficha.';
```

Si hay un motivo, la IA no se usa. Así no se mezcla información de dos clientes y no se escribe a un correo que nadie confirmó.

## Armar borrador: bloquea temas que la IA no debe tratar

```js
const prohibido = /precio|costo|cuesta|tarifa|factur|licencia|contrato|cotiza|descuento|\bpagos?\b|contraseñ|password|[$][ ]?[0-9]/i;
if (prohibido.test([r.diagnostico, r.solucion, r.tarea_realizada, r.estado].join(' ')) && r.tipo !== 'administrativo') {
```

Revisa solo lo que escribió la IA, no el texto del cliente. En los casos administrativos no se usa el texto de la IA, sino una frase fija.

## Armar borrador: no cree un «terminado» sin respaldo

```js
} else if (c.equipo_respondio && r.terminado && r.tipo === 'problema' && t(r.diagnostico) && t(r.solucion)) {
```

Para dar un problema por resuelto hace falta que la IA diga `terminado`, que haya un correo del equipo y que la IA haya escrito diagnóstico y solución. Si falta algo, el caso sale como «estado».

## Armar borrador: decide el envío y la etapa

```js
let plan = nada;
if (origen.etapa === 'C1:NEW') {
  if (resultado === 'problema' || resultado === 'tarea') plan = { responder: true, etapa: 'C1:SOLUCIONADO' };
  else if (!c.equipo_respondio) plan = { responder: true, etapa: resultado === 'estado' && r.faltan_datos === true && !r.urgente ? 'C1:INFO_REQUERIDA' : '' };
}
```

Si alguien del equipo ya movió el caso de la etapa «Nuevo», la IA no envía nada. Después, el modo y el destinatario de prueba deciden si el plan se ejecuta:

```js
const permitido = !soloA || soloA === String(origen.correo || '').trim().toLowerCase();
```
```js
const activo = !c.prueba && cfg.modo === 'enviar' && permitido;
```

## Registrar resultado: no da por hecho el envío

```js
const enviado = c.enviar && !!$input.first().json.result;
const fallo = c.enviar && !enviado;
```

Si Bitrix24 no confirma el correo, el caso no cambia de etapa y el comentario pide que una persona revise si salió antes de responder.

## Qué prueba cada cosa

| Regla | Dónde se prueba |
|---|---|
| Clave, número de caso y formas del aviso | `test/nodes.test.ts` (Leer aviso) |
| No responder dos veces | `test/nodes.test.ts` (Caso) y `test/flow.test.ts` (el asunto que envía es el que «Caso» reconoce) |
| Datos ocultos y motivos para pasar a una persona | `test/nodes.test.ts` (Preparar caso) y `test/flow.test.ts` (a la IA no le llegan datos privados) |
| Filtro de temas, envío, etapa, modo y destinatario de prueba | `test/nodes.test.ts` (Armar borrador, Registrar resultado) |
| Los ocho casos de punta a punta | `test/flow.test.ts` |
| Nombres, conexiones, asunto, configuración, datos de ejemplo | `test/check.test.ts` y `test/workflow.test.ts` |

Además, `npm run mutate` rompe el código del flujo de 18 maneras distintas (quitar el filtro de temas, aceptar avisos sin clave, enviar en modo borrador, dar por enviado un correo que Bitrix24 no confirmó…) y comprueba que las pruebas detectan cada una. Si una se escapara, el comando falla.
