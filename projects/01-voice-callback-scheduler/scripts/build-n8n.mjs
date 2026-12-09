// Genera n8n/callback-scheduler.workflow.json a partir de src/callbackTime.ts.
// Así el código que corre en el nodo "Code" de n8n es exactamente el mismo que pasa los tests.
//
// Uso: npm run build

import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/callbackTime.ts", import.meta.url), "utf8");

// 1. TypeScript -> JavaScript (el nodo Code de n8n ejecuta JavaScript).
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: false },
});

// 2. n8n no admite "export": se quitan.
const library = outputText.replace(/^export \{\};?\s*$/gm, "").replace(/^export /gm, "");

const handler = `
// ============================================================================
// CAMBIAR AQUÍ: configuración del flujo
// ============================================================================
const CONFIG = {
  // Zona horaria a usar si el payload no trae contact.timezone.
  defaultTimeZone: "America/Los_Angeles",
  // Horario en que se permite llamar (hora local del contacto).
  callingHours: { start: 9, end: 19 },
  // Horas a esperar si no se entiende la hora pedida.
  fallbackHours: 2,
  // "MDY" para fechas tipo 11/30 (EE. UU.), "DMY" para 30/11 (Latinoamérica).
  dateOrder: "MDY",
};
// ============================================================================

const body = $json.body ?? $json;
const contact = body.contact ?? {};

const result = resolveCallbackTime(body.callback_requested ?? "", {
  timeZone: contact.timezone || CONFIG.defaultTimeZone,
  reference: new Date(body.call_ended_at || Date.now()),
  callingHours: CONFIG.callingHours,
  fallbackHours: CONFIG.fallbackHours,
  dateOrder: CONFIG.dateOrder,
});

return {
  json: {
    call_id: body.call_id ?? null,
    assistant_id: body.assistant_id ?? null,
    contact,
    ...result,
  },
};
`;

const jsCode = `// Generado desde src/callbackTime.ts con "npm run build". No editar la parte de abajo a mano:\n// edita el archivo .ts, corre los tests y vuelve a generar.\n\n${library.trim()}\n${handler}`;

const instructions = [
  "## Callback scheduler (prototipo)",
  "",
  "1. **Webhook**: copia la URL de producción y configúrala en tu plataforma de voz como webhook post-llamada.",
  "2. **Interpretar hora**: ajusta el bloque CONFIG (zona por defecto, horario de llamadas).",
  "3. **Llamar de nuevo**: cambia la URL `CAMBIAR-AQUI` por el endpoint de tu plataforma de voz y crea una credencial *Header Auth* con tu API key.",
  "",
  "Guía completa: docs/INSTRUCTIVO.md del repositorio.",
].join("\n");

const workflow = {
  name: "Voice agent callback scheduler",
  nodes: [
    {
      parameters: { content: instructions, height: 300, width: 460, color: 4 },
      id: "a1b2c3d4-0000-4000-8000-000000000001",
      name: "Instrucciones",
      type: "n8n-nodes-base.stickyNote",
      typeVersion: 1,
      position: [-80, -360],
    },
    {
      parameters: {
        httpMethod: "POST",
        path: "callback-request",
        responseMode: "onReceived",
        options: {},
      },
      id: "a1b2c3d4-0000-4000-8000-000000000002",
      name: "Webhook post-llamada",
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [0, 0],
      webhookId: "00000000-0000-4000-8000-000000000000",
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose" },
          conditions: [
            {
              id: "a1b2c3d4-0000-4000-8000-0000000000c1",
              leftValue: "={{ ($json.body ?? $json).contact?.phone }}",
              rightValue: "",
              operator: { type: "string", operation: "notEmpty", singleValue: true },
            },
          ],
          combinator: "and",
        },
        options: {},
      },
      id: "a1b2c3d4-0000-4000-8000-000000000003",
      name: "¿Tiene teléfono?",
      type: "n8n-nodes-base.if",
      typeVersion: 2,
      position: [220, 0],
    },
    {
      parameters: { mode: "runOnceForEachItem", jsCode },
      id: "a1b2c3d4-0000-4000-8000-000000000004",
      name: "Interpretar hora de rellamada",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [440, -100],
    },
    {
      parameters: {},
      id: "a1b2c3d4-0000-4000-8000-000000000005",
      name: "Sin teléfono: descartar",
      type: "n8n-nodes-base.noOp",
      typeVersion: 1,
      position: [440, 120],
    },
    {
      parameters: { resume: "specificTime", dateTime: "={{ $json.callbackAtUtc }}" },
      id: "a1b2c3d4-0000-4000-8000-000000000006",
      name: "Esperar hasta la hora pedida",
      type: "n8n-nodes-base.wait",
      typeVersion: 1.1,
      position: [660, -100],
      webhookId: "00000000-0000-4000-8000-000000000001",
    },
    {
      parameters: {
        method: "POST",
        url: "https://CAMBIAR-AQUI.tu-plataforma-de-voz.example/v1/calls",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody:
          "={{ JSON.stringify({ assistant_id: $json.assistant_id, phone_number: $json.contact.phone, variables: { name: $json.contact.name, reason: 'requested_callback', requested_text: $json.input } }) }}",
        options: { timeout: 15000 },
      },
      id: "a1b2c3d4-0000-4000-8000-000000000007",
      name: "Llamar de nuevo (CAMBIAR AQUÍ)",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [880, -100],
      retryOnFail: true,
      maxTries: 3,
      waitBetweenTries: 5000,
    },
  ],
  connections: {
    "Webhook post-llamada": { main: [[{ node: "¿Tiene teléfono?", type: "main", index: 0 }]] },
    "¿Tiene teléfono?": {
      main: [
        [{ node: "Interpretar hora de rellamada", type: "main", index: 0 }],
        [{ node: "Sin teléfono: descartar", type: "main", index: 0 }],
      ],
    },
    "Interpretar hora de rellamada": { main: [[{ node: "Esperar hasta la hora pedida", type: "main", index: 0 }]] },
    "Esperar hasta la hora pedida": { main: [[{ node: "Llamar de nuevo (CAMBIAR AQUÍ)", type: "main", index: 0 }]] },
  },
  settings: { executionOrder: "v1" },
  active: false,
};

writeFileSync(
  new URL("../n8n/callback-scheduler.workflow.json", import.meta.url),
  JSON.stringify(workflow, null, 2) + "\n",
);
console.log("OK: n8n/callback-scheduler.workflow.json");
