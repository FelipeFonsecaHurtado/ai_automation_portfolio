import { test } from "node:test";
import assert from "node:assert/strict";
import { codeOf, getNode, allStrings, targets } from "../src/workflow.ts";
import { checkWorkflow, RULES } from "../src/check.ts";
import { newSim, tables, wf } from "./helpers.ts";

test("el flujo trae 28 nodos: siete con código propio, uno con los casos de prueba, y una nota", () => {
  assert.equal(wf.nodes.length, 28);
  const code = wf.nodes.filter((n) => n.type === "n8n-nodes-base.code");
  assert.equal(code.length, 7);
  assert.ok(code.some((n) => n.name === "Casos de prueba"));
  assert.equal(wf.nodes.filter((n) => n.type === "n8n-nodes-base.stickyNote").length, 1);
});

test("viene apagado, sin datos fijados y con zona horaria de Bogotá", () => {
  assert.equal(wf.active, false);
  assert.deepEqual(wf.pinData, {});
  assert.equal(wf.settings?.timezone, "America/Bogota");
});

test("la revisión de consistencia pasa con el flujo y las tablas de ejemplo", () => {
  assert.deepEqual(checkWorkflow(wf, tables), []);
  assert.equal(RULES.length, 10);
});

test("viene en modo borrador y con marcadores en lugar de claves", () => {
  const cfg = newSim().config();
  assert.equal(cfg.modo, "borrador");
  assert.equal(cfg.token_aviso, "CAMBIA_ESTA_CLAVE");
  assert.match(cfg.bitrix_url, /^https:\/\/tu-empresa\.example\/rest\/1\/TU_CLAVE_DE_BITRIX\/$/);
  assert.equal(cfg.solo_enviar_a, "");
  assert.equal(cfg.minutos_espera, 10);
  for (const n of wf.nodes) assert.equal(n.credentials, undefined, n.name);
});

test("ningún nodo HTTP trae una dirección fija: todas salen de la configuración", () => {
  const http = wf.nodes.filter((n) => n.type === "n8n-nodes-base.httpRequest");
  assert.equal(http.length, 5);
  for (const n of http) assert.match(String(n.parameters.url), /^=\{\{ .*base \}\}[a-z.]+\.json$/, n.name);
});

test("el flujo no trae correos reales, teléfonos reales ni enlaces fuera de .example", () => {
  const text = allStrings(wf).join("\n");
  const emails = [...text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map((m) => m[0]);
  assert.ok(emails.length >= 6);
  for (const e of emails) assert.match(e, /\.example$/);
  const links = [...text.matchAll(/https?:\/\/[^\s"'\\]+/g)].map((m) => m[0]);
  for (const l of links) assert.match(l, /\.example\//, l);
});

test("los clientes de ejemplo son solo «Cliente A» y «Cliente B», con correos de dominios inventados", () => {
  assert.deepEqual([...new Set(tables.correos.map((c) => c.cliente))], ["Cliente A", "Cliente B"]);
  assert.deepEqual(tables.fichas.map((f) => f.cliente), ["Cliente A", "Cliente B"]);
  for (const c of tables.correos) assert.match(c.correo, /@(cliente-a|cliente-b)\.example$/);
});

test("el disparador manual termina antes de cualquier paso que toque el CRM", () => {
  // Con los casos de prueba, «¿Es un caso real?» da falso y esa salida no tiene conexiones.
  const sim = newSim();
  assert.equal(sim.evalIf("¿Es un caso real?", { prueba: true }), false);
  assert.deepEqual(targets(wf, "¿Es un caso real?", 1), []);
  assert.deepEqual(targets(wf, "¿Es un caso real?", 0), ["¿Urgente o ya esperó?"]);
});

test("el camino real pasa por el webhook, la configuración, la clave y la consulta del pipeline", () => {
  assert.deepEqual(targets(wf, "Aviso de Bitrix"), ["Configuración"]);
  assert.deepEqual(targets(wf, "Configuración"), ["Leer aviso"]);
  assert.deepEqual(targets(wf, "Leer aviso"), ["Consultar el pipeline"]);
  assert.deepEqual(targets(wf, "Consultar el pipeline"), ["¿Es un caso de post venta?"]);
  assert.deepEqual(targets(wf, "¿Es un caso de post venta?", 0), ["Leer el caso"]);
  assert.deepEqual(targets(wf, "¿Es un caso de post venta?", 1), []);
});

test("un caso no urgente espera y vuelve a leerse antes de responder", () => {
  assert.deepEqual(targets(wf, "¿Urgente o ya esperó?", 0), ["¿Responder al cliente?"]);
  assert.deepEqual(targets(wf, "¿Urgente o ya esperó?", 1), ["Esperar 10 minutos"]);
  assert.deepEqual(targets(wf, "Esperar 10 minutos"), ["Leer el caso"]);
});

test("el asunto del correo es el mismo en «Caso» y en «Armar borrador»", () => {
  for (const name of ["Caso", "Armar borrador"]) assert.match(codeOf(wf, name), /'Soporte Demo - Caso #'/);
});

test("los tres nodos que siguen ante un fallo lo manejan a propósito; los demás no", () => {
  const seguir = wf.nodes.filter((n) => n.onError === "continueRegularOutput").map((n) => n.name);
  assert.deepEqual(seguir.sort(), ["Enviar correo al cliente", "Mover de etapa", "Redactar con IA"]);
  // enviar el correo y mover la etapa no se reintentan solos: repetirlos podría duplicar el correo
  assert.equal(getNode(wf, "Enviar correo al cliente").retryOnFail, false);
  assert.equal(getNode(wf, "Mover de etapa").retryOnFail, false);
  // leer sí se reintenta
  assert.equal(getNode(wf, "Leer el caso").retryOnFail, true);
});

test("las dos tablas de ejemplo: columnas, correos .example y cada cliente con su ficha", () => {
  assert.equal(tables.correos.length, 4);
  assert.deepEqual(tables.fichas.map((f) => f.cliente), ["Cliente A", "Cliente B"]);
  assert.equal(tables.correos.filter((c) => !c.confirmado).length, 1);
  for (const f of tables.fichas) for (const s of ["SERVICIO:", "NORMAL:", "DATOS NECESARIOS:", "FALLAS CONOCIDAS:", "URGENTE:"]) assert.match(f.ficha, new RegExp(`^${s}`, "m"));
});
