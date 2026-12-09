import { createServer, type Server } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { FakeProvider } from "./fakeProvider.ts";
import { HttpProvider } from "./httpProvider.ts";
import { TOOLS, isToolName, type ToolContext } from "./tools.ts";
import type { SchedulingProvider } from "./types.ts";

/**
 * Webhook síncrono para las herramientas del agente de voz.
 * La plataforma de voz llama POST /tools/<nombre> con un JSON y espera la respuesta en la misma llamada.
 */
export function createToolServer(ctx: ToolContext, secret: string): Server {
  const expected = Buffer.from(secret);
  return createServer(async (req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };

    if (req.method === "GET" && req.url === "/health") return send(200, { ok: true });

    const given = Buffer.from(String(req.headers["x-webhook-secret"] ?? ""));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return send(401, { ok: false, code: "NO_AUTORIZADO" });
    }

    const match = req.method === "POST" ? /^\/tools\/([a-z_]+)$/.exec(req.url ?? "") : null;
    const name = match?.[1];
    if (!name || !isToolName(name)) return send(404, { ok: false, code: "HERRAMIENTA_DESCONOCIDA" });

    let input: Record<string, unknown> = {};
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += (chunk as Buffer).length;
        if (size > 64 * 1024) return send(413, { ok: false, code: "CUERPO_MUY_GRANDE" });
        chunks.push(chunk as Buffer);
      }
      const text = Buffer.concat(chunks).toString("utf8");
      if (text) input = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return send(400, { ok: false, code: "JSON_INVALIDO" });
    }

    try {
      // Siempre 200 con { ok, code }: la plataforma de voz le pasa el resultado al agente.
      return send(200, await TOOLS[name](ctx, input));
    } catch (error) {
      console.error("Error inesperado en la herramienta", name, (error as Error).message);
      return send(200, { ok: false, code: "ERROR_INTERNO", transferToHuman: true });
    }
  });
}

function buildProvider(): SchedulingProvider {
  if (process.env.PROVIDER === "http") {
    const baseUrl = process.env.PROVIDER_BASE_URL;
    const apiKey = process.env.PROVIDER_API_KEY;
    if (!baseUrl || !apiKey || baseUrl.includes("CAMBIAR") || apiKey.startsWith("CAMBIAR")) {
      throw new Error("Define PROVIDER_BASE_URL y PROVIDER_API_KEY con valores reales (no los de ejemplo).");
    }
    return new HttpProvider({ baseUrl, apiKey });
  }
  return new FakeProvider();
}

if (import.meta.main) {
  const secret = process.env.WEBHOOK_SECRET ?? "";
  if (secret.length < 16 || secret.startsWith("CAMBIAR")) {
    console.error("Define WEBHOOK_SECRET (mínimo 16 caracteres, distinto del de ejemplo).");
    process.exit(1);
  }
  const port = Number(process.env.PORT ?? 8080);
  const ctx: ToolContext = {
    provider: buildProvider(),
    clinic: { name: process.env.CLINIC_NAME ?? "Clínica Demo", timeZone: process.env.CLINIC_TZ ?? "America/Bogota" },
  };
  createToolServer(ctx, secret).listen(port, () => console.log(`Herramientas escuchando en :${port}`));
}
