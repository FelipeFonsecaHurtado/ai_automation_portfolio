import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveCallbackTime, type ResolveOptions } from "../src/callbackTime.ts";

// Referencia: la llamada terminó el viernes 27 de noviembre de 2026 a las 14:30 en Los Ángeles (PST, -08:00).
const LA: ResolveOptions = {
  timeZone: "America/Los_Angeles",
  reference: new Date("2026-11-27T22:30:00Z"),
};

// Misma referencia vista desde Bogotá: viernes 17:30 (-05:00).
const BOG: ResolveOptions = {
  timeZone: "America/Bogota",
  reference: new Date("2026-11-27T22:30:00Z"),
};

function at(input: string | null, options: ResolveOptions = LA) {
  return resolveCallbackTime(input, options);
}

// ---------------------------------------------------------------------------
// Texto natural en inglés
// ---------------------------------------------------------------------------

test("tomorrow morning -> mañana a las 10:00 hora local", () => {
  const r = at("tomorrow morning");
  assert.equal(r.callbackAtLocal, "2026-11-28T10:00:00-08:00");
  assert.equal(r.callbackAtUtc, "2026-11-28T18:00:00.000Z");
  assert.equal(r.source, "natural");
});

test("tomorrow afternoon -> mañana a las 15:00", () => {
  assert.equal(at("tomorrow afternoon").callbackAtLocal, "2026-11-28T15:00:00-08:00");
});

test("Friday afternoon dicho un viernes a las 14:30 -> hoy a las 15:00", () => {
  assert.equal(at("Friday afternoon").callbackAtLocal, "2026-11-27T15:00:00-08:00");
});

test("next Friday -> el viernes de la próxima semana", () => {
  assert.equal(at("next Friday").callbackAtLocal, "2026-12-04T10:00:00-08:00");
});

test("Monday at 3pm -> el lunes siguiente a las 15:00", () => {
  assert.equal(at("Monday at 3pm").callbackAtLocal, "2026-11-30T15:00:00-08:00");
});

test("11/30 at 11am -> fecha mes/día", () => {
  assert.equal(at("11/30 at 11am").callbackAtLocal, "2026-11-30T11:00:00-08:00");
});

test("in 2 hours -> referencia + 2 h", () => {
  assert.equal(at("in 2 hours").callbackAtLocal, "2026-11-27T16:30:00-08:00");
});

test("in 30 minutes -> referencia + 30 min", () => {
  assert.equal(at("in 30 minutes").callbackAtLocal, "2026-11-27T15:00:00-08:00");
});

test("tonight -> hoy a las 18:00", () => {
  assert.equal(at("tonight").callbackAtLocal, "2026-11-27T18:00:00-08:00");
});

test("at 9am cuando ya pasaron las 9 -> mañana a las 9:00", () => {
  const r = at("at 9am");
  assert.equal(r.callbackAtLocal, "2026-11-28T09:00:00-08:00");
  assert.ok(r.adjustments.some((a) => a.includes("se pasó a mañana")));
});

test("at 4 sin am/pm -> se entiende 16:00", () => {
  assert.equal(at("call me back at 4").callbackAtLocal, "2026-11-27T16:00:00-08:00");
});

// ---------------------------------------------------------------------------
// Fechas ISO
// ---------------------------------------------------------------------------

test("ISO con desfase se respeta tal cual (sin doble conversión de zona)", () => {
  const r = at("2026-12-01T15:00:00-08:00");
  assert.equal(r.callbackAtLocal, "2026-12-01T15:00:00-08:00");
  assert.equal(r.source, "iso");
});

test("ISO sin zona se interpreta como hora local del contacto", () => {
  assert.equal(at("2026-12-01 15:00").callbackAtLocal, "2026-12-01T15:00:00-08:00");
});

test("ISO en UTC que cae a las 7:00 locales -> se mueve al inicio del horario (9:00)", () => {
  const r = at("2026-12-01T15:00:00Z");
  assert.equal(r.callbackAtLocal, "2026-12-01T09:00:00-08:00");
  assert.ok(r.adjustments.some((a) => a.includes("antes del horario")));
});

test("ISO en el pasado -> nunca se programa en el pasado", () => {
  const r = at("2026-11-20T10:00:00-08:00");
  assert.equal(r.callbackAtLocal, "2026-11-27T16:30:00-08:00");
  assert.ok(r.adjustments.some((a) => a.includes("pasado")));
});

// ---------------------------------------------------------------------------
// Valores por defecto y horario de llamadas
// ---------------------------------------------------------------------------

test("texto que no se entiende -> referencia + 2 h", () => {
  const r = at("call me whenever");
  assert.equal(r.callbackAtLocal, "2026-11-27T16:30:00-08:00");
  assert.equal(r.source, "fallback");
});

test("sin texto -> referencia + 2 h", () => {
  assert.equal(at(null).source, "fallback");
  assert.equal(at("").callbackAtLocal, "2026-11-27T16:30:00-08:00");
});

test("in 2 hours a las 18:00 -> queda fuera de horario y pasa al día siguiente a las 9:00", () => {
  const r = at("in 2 hours", { ...LA, reference: new Date("2026-11-28T02:00:00Z") });
  assert.equal(r.callbackAtLocal, "2026-11-28T09:00:00-08:00");
});

test("horario de llamadas configurable", () => {
  const r = at("tonight", { ...LA, callingHours: { start: 8, end: 17 } });
  assert.equal(r.callbackAtLocal, "2026-11-28T08:00:00-08:00");
});

test("cambio a horario de verano: el desfase pasa de -08:00 a -07:00", () => {
  // Sábado 7 de marzo de 2026, 10:00 PST. El domingo 8 empieza el horario de verano.
  const r = at("tomorrow morning", { ...LA, reference: new Date("2026-03-07T18:00:00Z") });
  assert.equal(r.callbackAtLocal, "2026-03-08T10:00:00-07:00");
  assert.equal(r.callbackAtUtc, "2026-03-08T17:00:00.000Z");
});

// ---------------------------------------------------------------------------
// Español
// ---------------------------------------------------------------------------

test("mañana por la tarde -> mañana a las 15:00 (Bogotá)", () => {
  assert.equal(at("mañana por la tarde", BOG).callbackAtLocal, "2026-11-28T15:00:00-05:00");
});

test("pasado mañana a las 10", () => {
  assert.equal(at("pasado mañana a las 10", BOG).callbackAtLocal, "2026-11-29T10:00:00-05:00");
});

test("el viernes por la mañana dicho un viernes en la tarde -> viernes de la próxima semana", () => {
  assert.equal(at("el viernes por la mañana", BOG).callbackAtLocal, "2026-12-04T10:00:00-05:00");
});

test("a las 3 de la tarde cuando ya pasó -> mañana a las 15:00", () => {
  assert.equal(at("a las 3 de la tarde", BOG).callbackAtLocal, "2026-11-28T15:00:00-05:00");
});

test("en 1 hora", () => {
  assert.equal(at("en una hora", BOG).callbackAtLocal, "2026-11-27T18:30:00-05:00");
});

test("30/11 con formato día/mes", () => {
  const r = at("30/11 a las 11am", { ...BOG, dateOrder: "DMY" });
  assert.equal(r.callbackAtLocal, "2026-11-30T11:00:00-05:00");
});

// ---------------------------------------------------------------------------
// Errores de configuración
// ---------------------------------------------------------------------------

test("zona horaria inválida -> error", () => {
  assert.throws(() => at("tomorrow", { ...LA, timeZone: "Mars/Olympus" }), RangeError);
});

// --- Fechas imposibles y cambios de hora ---
import { isValidLocalTime, zonedTimeToUtc } from "../src/callbackTime.ts";

test("una fecha imposible no se corrige en silencio: se tira RangeError", () => {
  assert.equal(isValidLocalTime(2027, 2, 31, 10, 0), false);
  assert.equal(isValidLocalTime(2028, 2, 29, 10, 0), true); // 2028 es bisiesto
  assert.equal(isValidLocalTime(2027, 2, 29, 10, 0), false);
  assert.throws(() => zonedTimeToUtc(2027, 2, 31, 10, 0, "America/Los_Angeles"), RangeError);
  assert.throws(() => zonedTimeToUtc(2027, 1, 1, 25, 0, "America/Los_Angeles"), RangeError);
});

test("«2027-02-31 10:00» no se vuelve 3 de marzo: se trata como no entendido", () => {
  const r = resolveCallbackTime("2027-02-31 10:00", LA);
  assert.equal(r.source, "fallback");
  assert.ok(!r.callbackAtLocal.startsWith("2027-03"));
});

test("una hora que no existe (salto de primavera) se corre hacia adelante: 2:30 → 3:30", () => {
  // Los Ángeles, 14 de marzo de 2027: a las 2:00 el reloj salta a las 3:00 (PDT, -07:00).
  assert.equal(zonedTimeToUtc(2027, 3, 14, 2, 30, "America/Los_Angeles").toISOString(), "2027-03-14T10:30:00.000Z");
});

test("una hora que ocurre dos veces (otoño) toma la primera", () => {
  // Los Ángeles, 1 de noviembre de 2026: la 1:30 pasa dos veces. La primera es PDT (-07:00).
  assert.equal(zonedTimeToUtc(2026, 11, 1, 1, 30, "America/Los_Angeles").toISOString(), "2026-11-01T08:30:00.000Z");
});

test("las horas normales, antes y después del cambio, no se alteran", () => {
  assert.equal(zonedTimeToUtc(2027, 3, 14, 12, 0, "America/Los_Angeles").toISOString(), "2027-03-14T19:00:00.000Z");
  assert.equal(zonedTimeToUtc(2026, 11, 1, 12, 0, "America/Los_Angeles").toISOString(), "2026-11-01T20:00:00.000Z");
  assert.equal(zonedTimeToUtc(2026, 12, 8, 15, 0, "America/Bogota").toISOString(), "2026-12-08T20:00:00.000Z");
});
