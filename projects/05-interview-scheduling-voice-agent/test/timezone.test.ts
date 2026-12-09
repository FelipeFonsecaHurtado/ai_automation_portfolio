import { test } from "node:test";
import assert from "node:assert/strict";
import { offsetMs, toIsoWithOffset, zonedTimeToUtc } from "../src/timezone.ts";

const H = 3_600_000;

test("Bogotá no cambia de hora: siempre -5", () => {
  assert.equal(offsetMs(Date.UTC(2026, 0, 15, 12), "America/Bogota"), -5 * H);
  assert.equal(offsetMs(Date.UTC(2026, 6, 15, 12), "America/Bogota"), -5 * H);
});

test("Los Ángeles: -8 en invierno y -7 en verano", () => {
  assert.equal(offsetMs(Date.UTC(2026, 11, 10, 12), "America/Los_Angeles"), -8 * H);
  assert.equal(offsetMs(Date.UTC(2026, 6, 10, 12), "America/Los_Angeles"), -7 * H);
});

test("15:00 en Bogotá son las 20:00 UTC", () => {
  const d = zonedTimeToUtc({ year: 2026, month: 12, day: 9, hour: 15, minute: 0 }, "America/Bogota");
  assert.equal(d.toISOString(), "2026-12-09T20:00:00.000Z");
});

test("la misma hora local en Los Ángeles depende del horario de verano", () => {
  const winter = zonedTimeToUtc({ year: 2026, month: 12, day: 9, hour: 9, minute: 0 }, "America/Los_Angeles");
  const summer = zonedTimeToUtc({ year: 2026, month: 7, day: 9, hour: 9, minute: 0 }, "America/Los_Angeles");
  assert.equal(winter.toISOString(), "2026-12-09T17:00:00.000Z");
  assert.equal(summer.toISOString(), "2026-07-09T16:00:00.000Z");
});

test("el día del cambio de horario de verano también se convierte bien", () => {
  // 2026-03-08: a las 2:00 Los Ángeles pasa de -8 a -7. Las 10:00 locales ya son -7.
  const d = zonedTimeToUtc({ year: 2026, month: 3, day: 8, hour: 10, minute: 0 }, "America/Los_Angeles");
  assert.equal(d.toISOString(), "2026-03-08T17:00:00.000Z");
});

test("toIsoWithOffset escribe la hora local con su desfase", () => {
  const d = new Date("2026-12-09T20:00:00Z");
  assert.equal(toIsoWithOffset(d, "America/Bogota"), "2026-12-09T15:00:00-05:00");
  assert.equal(toIsoWithOffset(d, "America/Los_Angeles"), "2026-12-09T12:00:00-08:00");
  assert.equal(toIsoWithOffset(new Date("2026-07-09T16:00:00Z"), "America/Los_Angeles"), "2026-07-09T09:00:00-07:00");
});

test("ida y vuelta: convertir a UTC y volver a la zona da la misma hora", () => {
  const local = { year: 2026, month: 12, day: 9, hour: 15, minute: 30 };
  const utc = zonedTimeToUtc(local, "America/Bogota");
  assert.equal(toIsoWithOffset(utc, "America/Bogota"), "2026-12-09T15:30:00-05:00");
});
