import { test } from "node:test";
import assert from "node:assert/strict";
import { bookInterview, type BookingRequest, type CalendarAccount } from "../src/booking.ts";

const slots = ["2026-12-09T15:00:00-05:00", "2026-12-09T16:00:00-05:00"];
const request: BookingRequest = { slot: "2026-12-09T15:00:00-05:00", candidate: { name: "Persona Uno", email: "uno@ejemplo.test" } };

const account = (name: string, ...statuses: (number | Error | "colgar")[]): CalendarAccount & { calls: number } => {
  const a = {
    name,
    calls: 0,
    async book(_r: BookingRequest, signal: AbortSignal) {
      const next = statuses[Math.min(a.calls, statuses.length - 1)]!;
      a.calls++;
      if (next === "colgar") await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("abortado"))));
      if (next instanceof Error) throw next;
      return { status: next as number, eventId: "evt-1" };
    },
  };
  return a;
};

test("reserva con la cuenta principal y confirma", async () => {
  const main = account("principal", 201);
  const backup = account("respaldo", 201);
  const r = await bookInterview(request, { availableSlots: slots, accounts: [main, backup] });
  assert.equal(r.confirmed, true);
  assert.equal(r.code, "RESERVADA");
  assert.equal(r.usedAccount, "principal");
  assert.equal(backup.calls, 0);
});

test("un horario que no estaba en la disponibilidad NO se reserva ni se confirma", async () => {
  const main = account("principal", 201);
  const r = await bookInterview({ ...request, slot: "2026-12-09T15:30:00-05:00" }, { availableSlots: slots, accounts: [main] });
  assert.equal(r.confirmed, false);
  assert.equal(r.code, "HORARIO_NO_OFRECIDO");
  assert.equal(main.calls, 0);
  assert.match(r.agentMessage, /NO confirmes/);
});

test("el horario se compara como instante: misma hora con otra zona vale", async () => {
  const main = account("principal", 201);
  const r = await bookInterview({ ...request, slot: "2026-12-09T20:00:00Z" }, { availableSlots: slots, accounts: [main] });
  assert.equal(r.confirmed, true);
});

test("429 (límite de la API) en la principal: usa la cuenta de respaldo", async () => {
  const r = await bookInterview(request, { availableSlots: slots, accounts: [account("principal", 429), account("respaldo", 201)] });
  assert.equal(r.confirmed, true);
  assert.equal(r.usedAccount, "respaldo");
  assert.deepEqual(r.attempts, [{ account: "principal", status: 429 }, { account: "respaldo", status: 201 }]);
});

test("5xx o sin respuesta también pasan a la cuenta de respaldo", async () => {
  for (const first of [503, new Error("ECONNRESET")]) {
    const r = await bookInterview(request, { availableSlots: slots, accounts: [account("principal", first), account("respaldo", 200)] });
    assert.equal(r.usedAccount, "respaldo");
  }
});

test("400 NO se reintenta ni se prueba con otra cuenta: se corta de inmediato", async () => {
  const main = account("principal", 400);
  const backup = account("respaldo", 201);
  const r = await bookInterview(request, { availableSlots: slots, accounts: [main, backup] });
  assert.equal(r.confirmed, false);
  assert.equal(r.code, "DATOS_RECHAZADOS");
  assert.equal(main.calls, 1);
  assert.equal(backup.calls, 0);
  assert.match(r.agentMessage, /NO confirmes/);
});

test("409: el horario se ocupó; el agente debe ofrecer otro", async () => {
  const r = await bookInterview(request, { availableSlots: slots, accounts: [account("principal", 409), account("respaldo", 201)] });
  assert.equal(r.code, "HORARIO_OCUPADO");
  assert.match(r.agentMessage, /ofrécele otro/);
});

test("si todas las cuentas fallan: error técnico, sin confirmar", async () => {
  const r = await bookInterview(request, { availableSlots: slots, accounts: [account("principal", 500), account("respaldo", 429)] });
  assert.equal(r.confirmed, false);
  assert.equal(r.code, "ERROR_TECNICO");
  assert.equal(r.attempts.length, 2);
});

test("respeta el tiempo máximo: una cuenta colgada no deja esperando al agente", async () => {
  const started = Date.now();
  const r = await bookInterview(request, { availableSlots: slots, accounts: [account("principal", "colgar"), account("respaldo", "colgar")], deadlineMs: 120 });
  assert.equal(r.code, "ERROR_TECNICO");
  assert.ok(Date.now() - started < 1000, "no debe esperar más del tiempo máximo");
});
