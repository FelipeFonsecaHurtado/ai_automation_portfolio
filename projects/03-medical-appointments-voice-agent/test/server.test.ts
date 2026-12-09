import { test, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { FakeProvider } from "../src/fakeProvider.ts";
import { HttpProvider } from "../src/httpProvider.ts";
import { createToolServer } from "../src/server.ts";
import { ProviderError } from "../src/types.ts";

const SECRET = "secreto-de-prueba-largo-123456";
const server = createToolServer(
  { provider: new FakeProvider(), clinic: { name: "Clínica Demo", timeZone: "America/Bogota" }, retry: { sleep: async () => {} } },
  SECRET,
);
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const call = (path: string, init: RequestInit = {}, secret: string | null = SECRET) =>
  fetch(base + path, { ...init, headers: { "content-type": "application/json", ...(secret ? { "x-webhook-secret": secret } : {}) } });

test("rechaza llamadas sin el secreto correcto", async () => {
  assert.equal((await call("/tools/get_clinic_context", { method: "POST", body: "{}" }, null)).status, 401);
  assert.equal((await call("/tools/get_clinic_context", { method: "POST", body: "{}" }, "otro-secreto-distinto-000")).status, 401);
});

test("ejecuta una herramienta y responde en la misma llamada", async () => {
  const res = await call("/tools/get_doctor_id", { method: "POST", body: JSON.stringify({ doctorName: "Herrera" }) });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; data: { doctorName: string } };
  assert.equal(body.ok, true);
  assert.equal(body.data.doctorName, "Dr. Luis Herrera");
});

test("herramienta desconocida, JSON inválido y health", async () => {
  assert.equal((await call("/tools/borrar_todo", { method: "POST", body: "{}" })).status, 404);
  assert.equal((await call("/tools/get_doctor_id", { method: "POST", body: "{no json" })).status, 400);
  assert.equal((await call("/health")).status, 200);
});

// --- HttpProvider: cada error HTTP debe convertirse en ProviderError con su código ---

const fakeFetch = (status: number, body: unknown = {}): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

test("HttpProvider convierte 4xx y 5xx en ProviderError con el código", async () => {
  for (const status of [403, 409, 502]) {
    const p = new HttpProvider({ baseUrl: "https://api.ejemplo.test/v1/", apiKey: "k", fetchImpl: fakeFetch(status) });
    await assert.rejects(p.listDoctors(), (e: ProviderError) => e instanceof ProviderError && e.status === status);
  }
});

test("HttpProvider: 404 al buscar paciente significa 'no existe'", async () => {
  const p = new HttpProvider({ baseUrl: "https://api.ejemplo.test", apiKey: "k", fetchImpl: fakeFetch(404) });
  assert.equal(await p.findPatient("123"), null);
});

test("HttpProvider: sin respuesta de red se trata como 503 (reintentable)", async () => {
  const failing = (async () => {
    throw new Error("ECONNRESET");
  }) as typeof fetch;
  const p = new HttpProvider({ baseUrl: "https://api.ejemplo.test", apiKey: "k", fetchImpl: failing });
  await assert.rejects(p.listDoctors(), (e: ProviderError) => e.status === 503);
});
