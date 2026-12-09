import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseIcs, type CalendarEvent } from "../src/ics.ts";
import { diffPlans, planCalls } from "../src/planCalls.ts";

const NOW = new Date("2026-12-08T13:00:00Z");
const opts = { now: NOW, candidateTimeZone: "America/Los_Angeles" };

const event = (patch: Partial<CalendarEvent> = {}): CalendarEvent => ({
  uid: "cita-1",
  start: new Date("2026-12-09T20:00:00Z"),
  summary: "Entrevista",
  description: "",
  status: "CONFIRMED",
  sequence: 0,
  attendeeName: "Persona Uno",
  attendeeEmail: "uno@ejemplo.test",
  phone: "555-010-0101",
  recurring: false,
  ...patch,
});

test("programa la llamada para el instante exacto de la cita y la hora local del candidato", () => {
  const { calls } = planCalls([event()], opts);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.callAtUtc, "2026-12-09T20:00:00.000Z");
  assert.equal(calls[0]?.callAtLocal, "2026-12-09T12:00:00-08:00");
  assert.equal(calls[0]?.phone, "+15550100101");
});

test("omite cada caso con su motivo", () => {
  const cases: [Partial<CalendarEvent>, string][] = [
    [{ uid: "" }, "sin-id"],
    [{ status: "CANCELLED" }, "cancelada"],
    [{ recurring: true }, "recurrente"],
    [{ start: null }, "sin-hora"],
    [{ phone: undefined }, "sin-telefono"],
    [{ phone: "pendiente" }, "telefono-invalido"],
    [{ start: new Date("2026-12-01T20:00:00Z") }, "ya-paso"],
  ];
  for (const [patch, reason] of cases) {
    const r = planCalls([event(patch)], opts);
    assert.equal(r.calls.length, 0, reason);
    assert.equal(r.skipped[0]?.reason, reason);
  }
});

test("una cita que empezó hace pocos minutos todavía se llama (gracia)", () => {
  const fourMinutesAgo = new Date(NOW.getTime() - 4 * 60_000);
  assert.equal(planCalls([event({ start: fourMinutesAgo })], opts).calls.length, 1);
  const tenMinutesAgo = new Date(NOW.getTime() - 10 * 60_000);
  assert.equal(planCalls([event({ start: tenMinutesAgo })], opts).calls.length, 0);
});

test("leadSeconds adelanta la llamada", () => {
  const { calls } = planCalls([event()], { ...opts, leadSeconds: 60 });
  assert.equal(calls[0]?.callAtUtc, "2026-12-09T19:59:00.000Z");
});

test("misma cita dos veces: gana la de mayor SEQUENCE", () => {
  const { calls, skipped } = planCalls(
    [event({ sequence: 1, start: new Date("2026-12-09T21:00:00Z") }), event({ sequence: 0 })],
    opts,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.callAtUtc, "2026-12-09T21:00:00.000Z");
  assert.equal(skipped[0]?.reason, "duplicada");
});

test("las llamadas salen ordenadas por hora", () => {
  const { calls } = planCalls(
    [event({ uid: "b", start: new Date("2026-12-09T22:00:00Z") }), event({ uid: "a", start: new Date("2026-12-09T20:00:00Z") })],
    opts,
  );
  assert.deepEqual(calls.map((c) => c.id), ["a", "b"]);
});

test("agenda de ejemplo: 2 llamadas y 4 omitidas, cada una por su motivo", () => {
  const events = parseIcs(readFileSync(new URL("../examples/agenda.ics", import.meta.url), "utf8"), { defaultTimeZone: "America/Bogota" });
  const { calls, skipped } = planCalls(events, opts);
  assert.deepEqual(calls.map((c) => c.name), ["Persona Uno", "Persona Dos"]);
  assert.deepEqual(skipped.map((s) => s.reason).sort(), ["cancelada", "recurrente", "sin-telefono", "ya-paso"]);
  // Persona Uno: 15:00 en Bogotá = 12:00 en Los Ángeles (invierno).
  assert.equal(calls[0]?.callAtLocal, "2026-12-09T12:00:00-08:00");
});

// --- Cancelaciones y reagendamientos -----------------------------------------

const call = (patch = {}) => planCalls([event(patch)], opts).calls[0]!;

test("diff: cita nueva se crea", () => {
  const d = diffPlans([], [call()]);
  assert.equal(d.create.length, 1);
  assert.equal(d.cancel.length + d.move.length, 0);
});

test("diff: sin cambios no hace nada", () => {
  const d = diffPlans([call()], [call()]);
  assert.deepEqual([d.create.length, d.cancel.length, d.move.length], [0, 0, 0]);
});

test("diff: una cita cancelada (o borrada) cancela su llamada", () => {
  const before = [call()];
  const afterCancelled = planCalls([event({ status: "CANCELLED" })], opts).calls;
  assert.equal(diffPlans(before, afterCancelled).cancel.length, 1);
  assert.equal(diffPlans(before, []).cancel.length, 1);
});

test("diff: una cita que cambia de hora mueve la llamada, no la duplica", () => {
  const d = diffPlans([call()], [call({ start: new Date("2026-12-09T22:30:00Z"), sequence: 1 })]);
  assert.equal(d.move.length, 1);
  assert.equal(d.create.length, 0);
  assert.equal(d.move[0]?.to.callAtUtc, "2026-12-09T22:30:00.000Z");
});

test("diff: cambiar el teléfono también mueve la llamada", () => {
  const d = diffPlans([call()], [call({ phone: "555-010-0199" })]);
  assert.equal(d.move.length, 1);
});
