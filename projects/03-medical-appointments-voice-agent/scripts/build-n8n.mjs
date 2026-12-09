// Genera n8n/create-appointment.workflow.json a partir de src/*.ts.
// El código del nodo "Validar y corregir IDs" es exactamente el que pasa los tests (idRepair.ts + prepareAppointment.ts).
//
// Uso: npm run build

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import ts from "typescript";

const read = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8");

// 1. Unir los módulos en un solo texto, sin sus "import" ni "export" (el nodo Code de n8n no los admite).
const combined = ["similarity.ts", "idRepair.ts", "prepareAppointment.ts"]
  .map((f) => read(f).replace(/^import .*;\s*$/gm, "").replace(/^export /gm, ""))
  .join("\n");

// 2. TypeScript -> JavaScript.
const { outputText } = ts.transpileModule(combined, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: false },
});
const library = outputText.replace(/^export \{\};?\s*$/gm, "").trim();

const handler = `
// ============================================================================
// CAMBIAR AQUÍ: cómo leer las respuestas del proveedor
// ============================================================================
// n8n convierte una lista JSON en un ítem por elemento. Si tu API devuelve { "data": [...] },
// cambia estas dos líneas por: $('Obtener doctores').first().json.data
const doctors = $('Obtener doctores').all().map((item) => item.json);
const types = $('Obtener tipos de cita').all().map((item) => item.json);
// ============================================================================

const body = $('Webhook de la herramienta').first().json.body ?? {};

// El ID de la cita se genera UNA sola vez, aquí. Como el proveedor actualiza (no duplica) cuando recibe
// el mismo ID, los reintentos del nodo siguiente son seguros.
const newId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });

const prepared = prepareAppointment(body, doctors, types, newId);

if (!prepared.ok) {
  return { json: { ok: false, ...prepared.result } };
}
return {
  json: {
    ok: true,
    appointment: prepared.appointment,
    doctorName: prepared.doctorName,
    appointmentType: prepared.appointmentType,
    durationMinutes: prepared.durationMinutes,
    corrections: prepared.corrections,
  },
};
`;

const jsCode = `// Generado desde src/*.ts con "npm run build". No edites la parte de arriba a mano:\n// edita los archivos .ts, corre los tests y vuelve a generar.\n\n${library}\n${handler}`;

const instructions = [
  "## Agendar cita (prototipo)",
  "",
  "1. **Webhook**: crea una credencial *Header Auth* con el secreto compartido y pégala aquí. Copia la URL de producción en tu plataforma de voz.",
  "2. **Obtener doctores / tipos de cita / Guardar cita**: cambia las URLs `CAMBIAR-AQUI` por las de tu proveedor y crea una credencial *Header Auth* con tu API key.",
  "3. **Validar y corregir IDs**: si tu API devuelve los catálogos dentro de un campo (por ejemplo `data`), ajusta el bloque marcado CAMBIAR AQUÍ.",
  "4. Configura un flujo de errores en los ajustes del flujo para que alguien se entere cuando falle.",
  "",
  "Los reintentos de n8n repiten cualquier error, no solo los 5xx. Aquí solo se usan en peticiones que se pueden repetir sin duplicar.",
  "Guía completa: docs/es/04-flujo-n8n.md",
].join("\n");

const id = (n) => `b3c4d5e6-0000-4000-8000-${String(n).padStart(12, "0")}`;
const provider = "https://CAMBIAR-AQUI.api-de-tu-proveedor.example/v1";
const providerCredential = { httpHeaderAuth: { id: "CAMBIAR_AQUI", name: "API del proveedor (CAMBIAR AQUÍ)" } };

const providerGet = (n, name, path, position) => ({
  parameters: {
    method: "GET",
    url: `${provider}${path}`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    options: { timeout: 8000 },
  },
  id: id(n),
  name,
  type: "n8n-nodes-base.httpRequest",
  typeVersion: 4.2,
  position,
  credentials: providerCredential,
  retryOnFail: true,
  maxTries: 3,
  waitBetweenTries: 800,
  onError: "continueErrorOutput",
});

const respond = (n, name, body, position) => ({
  parameters: { respondWith: "json", responseBody: body, options: {} },
  id: id(n),
  name,
  type: "n8n-nodes-base.respondToWebhook",
  typeVersion: 1.1,
  position,
});

const providerDown = JSON.stringify({
  ok: false,
  code: "PROVEEDOR_NO_DISPONIBLE",
  message: "La agenda no respondió",
  transferToHuman: true,
});

const workflow = {
  name: "Voice agent: agendar cita (create_appointment)",
  nodes: [
    {
      parameters: { content: instructions, height: 330, width: 520, color: 4 },
      id: id(1),
      name: "Instrucciones",
      type: "n8n-nodes-base.stickyNote",
      typeVersion: 1,
      position: [-120, -420],
    },
    {
      parameters: {
        httpMethod: "POST",
        path: "create-appointment",
        authentication: "headerAuth",
        responseMode: "responseNode",
        options: {},
      },
      id: id(2),
      name: "Webhook de la herramienta",
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [0, 0],
      webhookId: "00000000-0000-4000-8000-000000000002",
      credentials: { httpHeaderAuth: { id: "CAMBIAR_AQUI", name: "Secreto del webhook (CAMBIAR AQUÍ)" } },
    },
    providerGet(3, "Obtener doctores", "/doctors", [240, 0]),
    providerGet(4, "Obtener tipos de cita", "/appointment-types", [480, 0]),
    {
      parameters: { mode: "runOnceForEachItem", jsCode },
      id: id(5),
      name: "Validar y corregir IDs",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [720, -80],
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [
            {
              id: id(51),
              leftValue: "={{ $json.ok }}",
              rightValue: "",
              operator: { type: "boolean", operation: "true", singleValue: true },
            },
          ],
          combinator: "and",
        },
        options: {},
      },
      id: id(6),
      name: "¿IDs válidos?",
      type: "n8n-nodes-base.if",
      typeVersion: 2,
      position: [960, -80],
    },
    {
      parameters: {
        method: "PUT",
        url: `=${provider}/appointments/{{ $json.appointment.id }}`,
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.appointment) }}",
        options: { timeout: 8000 },
      },
      id: id(7),
      name: "Guardar cita (PUT por ID, no duplica)",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1200, -160],
      credentials: providerCredential,
      retryOnFail: true,
      maxTries: 3,
      waitBetweenTries: 1000,
      onError: "continueErrorOutput",
    },
    respond(
      8,
      "Responder: cita creada",
      "={{ JSON.stringify({ ok: true, data: { appointmentId: $('Validar y corregir IDs').first().json.appointment.id, doctorName: $('Validar y corregir IDs').first().json.doctorName, appointmentType: $('Validar y corregir IDs').first().json.appointmentType, durationMinutes: $('Validar y corregir IDs').first().json.durationMinutes, start: $('Validar y corregir IDs').first().json.appointment.start }, corrections: $('Validar y corregir IDs').first().json.corrections }) }}",
      [1440, -240],
    ),
    respond(9, "Responder: proveedor no disponible", providerDown, [1440, 40]),
    respond(
      10,
      "Responder: datos inválidos o ambiguos",
      "={{ JSON.stringify({ ok: false, code: $json.code, message: $json.message, corrections: $json.corrections ?? [], transferToHuman: true }) }}",
      [1200, 120],
    ),
  ],
  connections: {
    "Webhook de la herramienta": { main: [[{ node: "Obtener doctores", type: "main", index: 0 }]] },
    "Obtener doctores": {
      main: [
        [{ node: "Obtener tipos de cita", type: "main", index: 0 }],
        [{ node: "Responder: proveedor no disponible", type: "main", index: 0 }],
      ],
    },
    "Obtener tipos de cita": {
      main: [
        [{ node: "Validar y corregir IDs", type: "main", index: 0 }],
        [{ node: "Responder: proveedor no disponible", type: "main", index: 0 }],
      ],
    },
    "Validar y corregir IDs": { main: [[{ node: "¿IDs válidos?", type: "main", index: 0 }]] },
    "¿IDs válidos?": {
      main: [
        [{ node: "Guardar cita (PUT por ID, no duplica)", type: "main", index: 0 }],
        [{ node: "Responder: datos inválidos o ambiguos", type: "main", index: 0 }],
      ],
    },
    "Guardar cita (PUT por ID, no duplica)": {
      main: [
        [{ node: "Responder: cita creada", type: "main", index: 0 }],
        [{ node: "Responder: proveedor no disponible", type: "main", index: 0 }],
      ],
    },
  },
  settings: { executionOrder: "v1" },
  active: false,
};

mkdirSync(new URL("../n8n/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../n8n/create-appointment.workflow.json", import.meta.url),
  JSON.stringify(workflow, null, 2) + "\n",
);
console.log("OK: n8n/create-appointment.workflow.json");
