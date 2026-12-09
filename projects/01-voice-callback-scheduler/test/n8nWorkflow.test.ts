import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Ejecuta el código del nodo "Code" del flujo de n8n tal como lo haría n8n,
// para comprobar que el JSON generado está al día con src/callbackTime.ts.
const workflow = JSON.parse(
  readFileSync(new URL("../n8n/callback-scheduler.workflow.json", import.meta.url), "utf8"),
);
const payload = JSON.parse(
  readFileSync(new URL("../examples/sample-payload.json", import.meta.url), "utf8"),
);

function runCodeNode(json: unknown) {
  const node = workflow.nodes.find((n: { type: string }) => n.type === "n8n-nodes-base.code");
  assert.ok(node, "el flujo debe tener un nodo Code");
  const fn = new Function("$json", node.parameters.jsCode);
  return fn(json) as { json: Record<string, unknown> };
}

test("el nodo Code de n8n interpreta el payload de ejemplo", () => {
  const out = runCodeNode({ body: payload, headers: {} });
  assert.equal(out.json.callbackAtLocal, "2026-11-28T10:00:00-08:00");
  assert.equal(out.json.callbackAtUtc, "2026-11-28T18:00:00.000Z");
  assert.equal(out.json.assistant_id, payload.assistant_id);
});

test("el nodo Code usa la zona por defecto si el payload no trae una", () => {
  const out = runCodeNode({ body: { ...payload, contact: { phone: "+15555550123" } } });
  assert.equal(out.json.timeZone, "America/Los_Angeles");
});

test("el flujo no trae datos de ejecuciones (pinData) ni está activo", () => {
  assert.equal(workflow.pinData, undefined);
  assert.equal(workflow.active, false);
});
