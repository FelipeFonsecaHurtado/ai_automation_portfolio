import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auditWorkflow, formatReport, type N8nWorkflow } from "../src/auditWorkflow.ts";

const rules = (w: N8nWorkflow) => auditWorkflow(w).map((f) => f.rule);

const healthy: N8nWorkflow = {
  settings: { errorWorkflow: "wf-errores" },
  nodes: [
    { name: "Webhook", type: "n8n-nodes-base.webhook", parameters: { responseMode: "responseNode" } },
    {
      name: "Crear reserva",
      type: "n8n-nodes-base.httpRequest",
      retryOnFail: true,
      parameters: { method: "POST", sendBody: true, jsonBody: "={{ $json }}" },
    },
    { name: "Responder", type: "n8n-nodes-base.respondToWebhook", parameters: {} },
  ],
};

test("un flujo sano no tiene hallazgos", () => {
  assert.deepEqual(auditWorkflow(healthy), []);
});

test("detecta GET con cuerpo", () => {
  const w = structuredClone(healthy);
  w.nodes![1]!.parameters!.method = "GET";
  assert.ok(rules(w).includes("get-con-cuerpo"));
});

test("un GET sin cuerpo no se marca", () => {
  const w = structuredClone(healthy);
  w.nodes![1]!.parameters = { method: "GET", url: "https://api.ejemplo.test/x" };
  assert.ok(!rules(w).includes("get-con-cuerpo"));
});

test("detecta continuar ante fallo (onError y continueOnFail)", () => {
  for (const patch of [{ onError: "continueRegularOutput" }, { continueOnFail: true }]) {
    const w = structuredClone(healthy);
    Object.assign(w.nodes![1]!, patch);
    assert.ok(rules(w).includes("continuar-ante-fallo"), JSON.stringify(patch));
  }
});

test("usar la salida de error (continueErrorOutput) es correcto y no se marca", () => {
  const w = structuredClone(healthy);
  w.nodes![1]!.onError = "continueErrorOutput";
  assert.ok(!rules(w).includes("continuar-ante-fallo"));
});

test("detecta llamada HTTP sin reintento", () => {
  const w = structuredClone(healthy);
  w.nodes![1]!.retryOnFail = false;
  assert.ok(rules(w).includes("sin-reintento"));
});

test("detecta credenciales escritas en el flujo, también en objetos anidados", () => {
  const samples = [
    "Bearer token-de-prueba-largo-123456",
    "https://api.ejemplo.test/x?api_key=CAMBIAR_AQUI_clave",
    "Token token=CAMBIAR_AQUI_clave",
  ];
  for (const value of samples) {
    const w = structuredClone(healthy);
    w.nodes![1]!.parameters!.headerParameters = { parameters: [{ name: "Authorization", value }] };
    assert.ok(rules(w).includes("credencial-en-el-flujo"), value);
  }
});

test("una expresión que lee la clave de una credencial no se marca", () => {
  const w = structuredClone(healthy);
  w.nodes![1]!.parameters!.headerParameters = { parameters: [{ name: "Authorization", value: "={{ $credentials.api.token }}" }] };
  assert.ok(!rules(w).includes("credencial-en-el-flujo"));
});

test("detecta webhook que espera respuesta pero no hay nodo que la dé", () => {
  const w = structuredClone(healthy);
  w.nodes = w.nodes!.filter((n) => n.type !== "n8n-nodes-base.respondToWebhook");
  assert.ok(rules(w).includes("webhook-sin-respuesta"));
});

test("detecta respuesta inmediata con nodo de respuesta sin uso", () => {
  const w = structuredClone(healthy);
  w.nodes![0]!.parameters!.responseMode = "onReceived";
  assert.ok(rules(w).includes("respuesta-inmediata-ignorada"));
});

test("detecta que no hay flujo de errores", () => {
  const w = structuredClone(healthy);
  w.settings = {};
  assert.ok(rules(w).includes("sin-flujo-de-errores"));
});

test("los nodos desactivados se ignoran", () => {
  const w = structuredClone(healthy);
  Object.assign(w.nodes![1]!, { disabled: true, onError: "continueRegularOutput" });
  assert.deepEqual(auditWorkflow(w), []);
});

test("ordena por severidad: alta primero", () => {
  const w: N8nWorkflow = JSON.parse(readFileSync(new URL("../examples/flujo-con-problemas.json", import.meta.url), "utf8"));
  const sev = auditWorkflow(w).map((f) => f.severity);
  assert.deepEqual(sev, [...sev].sort((a, b) => ["alta", "media", "baja"].indexOf(a) - ["alta", "media", "baja"].indexOf(b)));
  assert.equal(sev.filter((s) => s === "alta").length, 4);
});

test("el informe lista causa y arreglo", () => {
  const w: N8nWorkflow = { name: "Demo", nodes: [], settings: {} };
  const text = formatReport("Demo", auditWorkflow(w));
  assert.match(text, /\[MEDIA\] sin-flujo-de-errores/);
  assert.match(text, /Arreglo:/);
  assert.equal(formatReport("Demo", []), "Demo: sin hallazgos.\n");
});
