// Auditor de flujos n8n exportados (JSON). Busca patrones que causan fallas silenciosas.
// Es una revisión estática: encuentra sospechas para mirar, no reemplaza revisar las ejecuciones.

export type Severity = "alta" | "media" | "baja";

export interface Finding {
  rule: string;
  severity: Severity;
  node?: string;
  message: string;
  fix: string;
}

interface N8nNode {
  name?: string;
  type?: string;
  disabled?: boolean;
  onError?: string;
  continueOnFail?: boolean;
  retryOnFail?: boolean;
  parameters?: Record<string, unknown>;
}

export interface N8nWorkflow {
  name?: string;
  nodes?: N8nNode[];
  settings?: { errorWorkflow?: string; [key: string]: unknown };
}

const HTTP = "n8n-nodes-base.httpRequest";
const WEBHOOK = "n8n-nodes-base.webhook";
const RESPOND = "n8n-nodes-base.respondToWebhook";

// Patrones de credenciales escritas dentro del flujo. Las claves deben ir en credenciales, no en parámetros.
const SECRET_PATTERNS: RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._\-]{16,}/,
  /\bToken\s+token=[A-Za-z0-9._\-]{8,}/i,
  /\b(sk|pk|rk)[-_][A-Za-z0-9]{16,}/,
  /\bghp_[A-Za-z0-9]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /[?&](api[_-]?key|token|secret|access_token)=[A-Za-z0-9._\-]{8,}/i,
];

function walkStrings(value: unknown, visit: (text: string) => void): void {
  if (typeof value === "string") visit(value);
  else if (Array.isArray(value)) value.forEach((v) => walkStrings(v, visit));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => walkStrings(v, visit));
}

function isHttpWithBody(params: Record<string, unknown>): boolean {
  if (params.sendBody === true) return true;
  return Boolean(params.jsonBody) || Boolean(params.bodyParameters) || Boolean(params.body);
}

export function auditWorkflow(workflow: N8nWorkflow): Finding[] {
  const findings: Finding[] = [];
  const nodes = (workflow.nodes ?? []).filter((n) => !n.disabled);
  const add = (f: Finding) => findings.push(f);

  for (const node of nodes) {
    const name = node.name ?? "(sin nombre)";
    const params = node.parameters ?? {};

    // 1. Continuar ante fallo: oculta el error y deja al flujo siguiente sin datos.
    // "continueErrorOutput" (usar la salida de error) NO se marca: es la forma correcta de manejar el fallo.
    if (node.onError === "continueRegularOutput" || node.continueOnFail === true) {
      add({
        rule: "continuar-ante-fallo",
        severity: "alta",
        node: name,
        message: "El nodo sigue adelante aunque falle: el error queda escondido y el paso siguiente recibe datos vacíos.",
        fix: "Quita 'continuar ante fallo'. Si necesitas manejar el error, usa la salida de error y responde con un código claro.",
      });
    }

    if (node.type === HTTP) {
      const method = String(params.method ?? "GET").toUpperCase();

      // 2. GET que envía cuerpo: los datos viajan en la URL y quien los lee en el cuerpo los recibe vacíos.
      if (method === "GET" && isHttpWithBody(params)) {
        add({
          rule: "get-con-cuerpo",
          severity: "alta",
          node: name,
          message: "Petición GET con cuerpo. Muchos servicios ignoran el cuerpo en un GET y reciben campos vacíos.",
          fix: "Cambia el método a POST (o pon los datos como parámetros de la URL si la API así lo pide) y verifica con una ejecución real.",
        });
      }

      // 3. Sin reintento: una falla pasajera del proveedor termina el flujo.
      if (node.retryOnFail !== true) {
        add({
          rule: "sin-reintento",
          severity: "media",
          node: name,
          message: "Llamada HTTP sin reintento automático.",
          fix: "Activa 'Retry on fail' con 2 o 3 intentos. Solo es seguro si la operación se puede repetir sin duplicar (idempotente).",
        });
      }
    }

    // 4. Credenciales escritas en el flujo.
    let secretFound = false;
    walkStrings(params, (text) => {
      if (!secretFound && SECRET_PATTERNS.some((re) => re.test(text))) secretFound = true;
    });
    if (secretFound) {
      add({
        rule: "credencial-en-el-flujo",
        severity: "alta",
        node: name,
        message: "Hay algo que parece una clave o token escrito dentro de los parámetros del nodo. Quien reciba el export lo verá.",
        fix: "Muévelo al gestor de credenciales de la plataforma, revoca la clave que quedó expuesta y genera una nueva.",
      });
    }
  }

  // 5. Webhooks: respuesta sincrónica.
  const webhooks = nodes.filter((n) => n.type === WEBHOOK);
  const hasRespondNode = nodes.some((n) => n.type === RESPOND);
  for (const w of webhooks) {
    const mode = String((w.parameters ?? {}).responseMode ?? "onReceived");
    if (mode === "responseNode" && !hasRespondNode) {
      add({
        rule: "webhook-sin-respuesta",
        severity: "alta",
        node: w.name,
        message: "El webhook espera un nodo 'Respond to Webhook', pero el flujo no tiene ninguno. Quien llama se queda esperando hasta agotar el tiempo.",
        fix: "Agrega 'Respond to Webhook' en cada rama (éxito y fallo) o cambia el modo de respuesta.",
      });
    }
    if (mode === "onReceived" && hasRespondNode) {
      add({
        rule: "respuesta-inmediata-ignorada",
        severity: "media",
        node: w.name,
        message: "El webhook responde apenas recibe la petición, pero el flujo tiene un nodo 'Respond to Webhook' que nunca se usará.",
        fix: "Usa el modo 'Using Respond to Webhook Node' si quien llama necesita el resultado en la misma llamada.",
      });
    }
  }

  // 6. Sin flujo de errores global.
  if (!workflow.settings?.errorWorkflow) {
    add({
      rule: "sin-flujo-de-errores",
      severity: "media",
      message: "El flujo no tiene un flujo de errores configurado: cuando falla, nadie se entera hasta que alguien se queja.",
      fix: "Configura un flujo de errores que avise por correo o chat con el nombre del flujo, el nodo y la hora.",
    });
  }

  const order: Record<Severity, number> = { alta: 0, media: 1, baja: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function formatReport(workflowName: string, findings: Finding[]): string {
  if (findings.length === 0) return `${workflowName}: sin hallazgos.\n`;
  const lines = [`${workflowName}: ${findings.length} hallazgo(s)\n`];
  for (const f of findings) {
    lines.push(`[${f.severity.toUpperCase()}] ${f.rule}${f.node ? ` · nodo "${f.node}"` : ""}`);
    lines.push(`  ${f.message}`);
    lines.push(`  Arreglo: ${f.fix}\n`);
  }
  return lines.join("\n");
}
