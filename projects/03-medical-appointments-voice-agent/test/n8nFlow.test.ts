import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { DEMO_APPOINTMENT_TYPES as TYPES, DEMO_DOCTORS as DOCTORS } from "../src/fakeProvider.ts";

interface N8nNode { name: string; type: string; parameters: Record<string, unknown>; onError?: string; retryOnFail?: boolean }
interface Flow { nodes: N8nNode[]; connections: Record<string, { main: { node: string }[][] }> }

const raw = readFileSync(new URL("../n8n/create-appointment.workflow.json", import.meta.url), "utf8");
const flow: Flow = JSON.parse(raw);
const byName = (name: string) => flow.nodes.find((n) => n.name === name)!;

test("todas las conexiones apuntan a nodos que existen", () => {
  const names = new Set(flow.nodes.map((n) => n.name));
  for (const [from, outputs] of Object.entries(flow.connections)) {
    assert.ok(names.has(from), `origen desconocido: ${from}`);
    for (const group of outputs.main) for (const link of group) assert.ok(names.has(link.node), `destino desconocido: ${link.node}`);
  }
});

test("el flujo trae marcadores CAMBIAR y ninguna credencial real", () => {
  assert.match(raw, /CAMBIAR/);
  assert.doesNotMatch(raw, /Bearer\s+[A-Za-z0-9._-]{16,}/);
  assert.doesNotMatch(raw, /[?&](api[_-]?key|token|secret)=/i);
});

test("ningún nodo esconde errores: solo se usa la salida de error", () => {
  for (const n of flow.nodes) assert.notEqual(n.onError, "continueRegularOutput", n.name);
  for (const name of ["Obtener doctores", "Obtener tipos de cita", "Guardar cita (PUT por ID, no duplica)"]) {
    assert.equal(byName(name).onError, "continueErrorOutput");
    assert.equal(byName(name).retryOnFail, true);
  }
});

test("guardar la cita es un PUT por ID (idempotente) y el webhook responde con un nodo", () => {
  assert.equal(byName("Guardar cita (PUT por ID, no duplica)").parameters.method, "PUT");
  assert.equal(byName("Webhook de la herramienta").parameters.responseMode, "responseNode");
  assert.ok(flow.nodes.some((n) => n.type === "n8n-nodes-base.respondToWebhook"));
});

// Ejecuta el código del nodo Code tal como lo haría n8n, con $() simulado.
function runCodeNode(body: Record<string, unknown>): Record<string, unknown> {
  const code = String(byName("Validar y corregir IDs").parameters.jsCode);
  const data: Record<string, unknown[]> = {
    "Webhook de la herramienta": [{ json: { body } }],
    "Obtener doctores": DOCTORS.map((d) => ({ json: d })),
    "Obtener tipos de cita": TYPES.map((t) => ({ json: t })),
  };
  const $ = (name: string) => ({ first: () => data[name]![0], all: () => data[name]! });
  const result = vm.runInNewContext(`(function () {\n${code}\n})()`, { $, crypto: globalThis.crypto }) as { json: Record<string, unknown> };
  return result.json;
}

const booking = {
  patientId: "p-1",
  doctorId: DOCTORS[0]!.id,
  doctorName: DOCTORS[0]!.name,
  appointmentTypeId: TYPES[0]!.id,
  start: "2026-12-03T10:30:00-05:00",
};

test("el código generado corre y arma la cita con un UUID nuevo", () => {
  const out = runCodeNode(booking) as { ok: boolean; appointment: { id: string; doctorId: string }; corrections: string[] };
  assert.equal(out.ok, true);
  assert.match(out.appointment.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(out.appointment.doctorId, DOCTORS[0]!.id);
  assert.equal(out.corrections.length, 0);
});

test("el código generado corrige un ID de doctor y un tipo de cita mal copiados", () => {
  const out = runCodeNode({
    ...booking,
    doctorId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    appointmentTypeId: TYPES[0]!.id.replace("1111", "1121"),
  }) as { ok: boolean; corrections: string[]; appointment: { doctorId: string; appointmentTypeId: string } };
  assert.equal(out.ok, true);
  assert.equal(out.corrections.length, 2);
  assert.equal(out.appointment.doctorId, DOCTORS[0]!.id);
  assert.equal(out.appointment.appointmentTypeId, TYPES[0]!.id);
});

test("el código generado no adivina cuando el tipo de cita es ambiguo", () => {
  const out = runCodeNode({ ...booking, appointmentTypeId: "f0e1d2c3-9999-4zzz-8yyy-0123456789ab" });
  assert.equal(out.ok, false);
  assert.equal(out.code, "TIPO_CITA_AMBIGUO");
  assert.equal(out.transferToHuman, true);
});

test("el JSON publicado está al día con el código fuente (corre 'npm run build' si falla)", async () => {
  const { execFileSync } = await import("node:child_process");
  const before = raw;
  execFileSync(process.execPath, ["scripts/build-n8n.mjs"], { cwd: new URL("..", import.meta.url) });
  const after = readFileSync(new URL("../n8n/create-appointment.workflow.json", import.meta.url), "utf8");
  assert.equal(after, before);
});
