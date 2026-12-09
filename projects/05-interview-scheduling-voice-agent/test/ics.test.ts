import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseIcs } from "../src/ics.ts";
import { toE164 } from "../src/phone.ts";

const wrap = (body: string) => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n${body}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;

test("hora con TZID se convierte a UTC", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART;TZID=America/Bogota:20261209T150000"));
  assert.equal(e?.start?.toISOString(), "2026-12-09T20:00:00.000Z");
});

test("hora con Z ya es UTC", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T230000Z"));
  assert.equal(e?.start?.toISOString(), "2026-12-09T23:00:00.000Z");
});

test("hora flotante usa la zona por defecto indicada", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T150000"), { defaultTimeZone: "America/Bogota" });
  assert.equal(e?.start?.toISOString(), "2026-12-09T20:00:00.000Z");
});

test("evento de día completo no trae hora", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART;VALUE=DATE:20261209"));
  assert.equal(e?.start, null);
});

test("une líneas largas partidas y quita los escapes", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T230000Z\r\nDESCRIPTION:Teléfono: 555-010-\r\n 0102\\nOtra\\, línea"));
  assert.equal(e?.description, "Teléfono: 555-010-0102\nOtra, línea");
  assert.equal(e?.phone, "555-010-0102");
});

test("asistente: nombre y correo en minúsculas, sin 'mailto:'", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T230000Z\r\nATTENDEE;CN=Persona Uno:mailto:Uno@Ejemplo.test"));
  assert.equal(e?.attendeeName, "Persona Uno");
  assert.equal(e?.attendeeEmail, "uno@ejemplo.test");
});

test("el organizador (ROLE=CHAIR) no se toma como candidato", () => {
  const [e] = parseIcs(
    wrap("UID:a\r\nDTSTART:20261209T230000Z\r\nATTENDEE;CN=Reclutador;ROLE=CHAIR:mailto:r@ejemplo.test\r\nATTENDEE;CN=Persona Uno:mailto:uno@ejemplo.test"),
  );
  assert.equal(e?.attendeeName, "Persona Uno");
});

test("estado, secuencia y recurrencia", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T230000Z\r\nSTATUS:CANCELLED\r\nSEQUENCE:3\r\nRRULE:FREQ=DAILY"));
  assert.equal(e?.status, "CANCELLED");
  assert.equal(e?.sequence, 3);
  assert.equal(e?.recurring, true);
});

test("el teléfono también puede venir en una propiedad X-PHONE", () => {
  const [e] = parseIcs(wrap("UID:a\r\nDTSTART:20261209T230000Z\r\nX-PHONE:+1 555 010 0199"));
  assert.equal(e?.phone, "+1 555 010 0199");
});

test("lee el archivo de ejemplo completo", () => {
  const events = parseIcs(readFileSync(new URL("../examples/agenda.ics", import.meta.url), "utf8"), { defaultTimeZone: "America/Bogota" });
  assert.equal(events.length, 6);
  assert.equal(events.filter((e) => e.status === "CANCELLED").length, 1);
  assert.equal(events.filter((e) => e.recurring).length, 1);
});

test("toE164: formatos de EE. UU.", () => {
  for (const v of ["+1 (555) 010-0101", "555-010-0101", "(555) 010 0101", "1-555-010-0101", "5550100101"]) {
    assert.equal(toE164(v), "+15550100101", v);
  }
});

test("toE164: Colombia y casos dudosos", () => {
  assert.equal(toE164("300 123 4567", "CO"), "+573001234567");
  assert.equal(toE164("+57 300 123 4567"), "+573001234567");
  assert.equal(toE164("12345"), null);
  assert.equal(toE164(undefined), null);
  assert.equal(toE164("Pendiente"), null);
});

import { parseIcs as parseIcsImpossible } from "../src/ics.ts";

test("un evento con fecha imposible queda sin hora (se omite al planear), no se mueve a otro día", () => {
  const ics = [
    "BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:x1", "SUMMARY:Entrevista",
    "DTSTART;TZID=America/Bogota:20270231T100000", "DTEND;TZID=America/Bogota:20270231T104500",
    "DESCRIPTION:Tel 3001234567", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const events = parseIcsImpossible(ics, { defaultTimeZone: "America/Bogota" });
  assert.equal(events.length, 1);
  assert.equal(events[0]?.start, null); // planCalls lo omite con el motivo «sin-hora»
});
