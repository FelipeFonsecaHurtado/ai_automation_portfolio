import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAppointment, resolveAppointmentType, resolveDoctor } from "../src/idRepair.ts";
import { DEMO_APPOINTMENT_TYPES as TYPES, DEMO_DOCTORS as DOCTORS } from "../src/fakeProvider.ts";

const [general, control, specialist] = TYPES;
const [martinez, herrera] = DOCTORS;

// --- Doctor ---------------------------------------------------------------

test("doctor: ID exacto", () => {
  const r = resolveDoctor(DOCTORS, { id: herrera!.id, name: "cualquier cosa" });
  assert.ok(r.ok);
  assert.equal(r.value.id, herrera!.id);
  assert.equal(r.method, "exact");
});

test("doctor: ID inventado se corrige por nombre exacto, sin tildes ni título", () => {
  const r = resolveDoctor(DOCTORS, { id: "00000000-0000-4000-8000-000000000000", name: "dra ana martinez" });
  assert.ok(r.ok);
  assert.equal(r.value.id, martinez!.id);
  assert.equal(r.method, "by-name");
});

test("doctor: nombre parcial único se acepta", () => {
  const r = resolveDoctor(DOCTORS, { name: "Herrera" });
  assert.ok(r.ok);
  assert.equal(r.value.id, herrera!.id);
});

test("doctor: nombre parcial que coincide con dos doctores es ambiguo", () => {
  const r = resolveDoctor(DOCTORS, { name: "Dr. Luis" });
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "ambiguous");
});

test("doctor: sin ID ni nombre válidos, no se encuentra", () => {
  const r = resolveDoctor(DOCTORS, { id: "x", name: "Pedro Pérez" });
  assert.equal(!r.ok && r.reason, "not-found");
});

// --- Tipo de cita ---------------------------------------------------------

test("tipo de cita: ID exacto", () => {
  const r = resolveAppointmentType(TYPES, general!.id);
  assert.ok(r.ok);
  assert.equal(r.method, "exact");
});

test("tipo de cita: un carácter mal copiado se corrige (distancia <= 3)", () => {
  const broken = general!.id.replace("1111", "1121").replace("0123", "0133");
  const r = resolveAppointmentType(TYPES, broken);
  assert.ok(r.ok);
  assert.equal(r.value.id, general!.id);
  assert.equal(r.method, "fuzzy");
});

test("tipo de cita: solo el inicio coincide con un único tipo", () => {
  const r = resolveAppointmentType(TYPES, "f0e1d2c3-9999-4zzz-8yyy-000000000000");
  assert.ok(r.ok);
  assert.equal(r.value.id, specialist!.id);
  assert.equal(r.method, "partial");
});

test("tipo de cita: inicio de uno y final de otro es ambiguo (no adivina)", () => {
  const r = resolveAppointmentType(TYPES, "f0e1d2c3-9999-4zzz-8yyy-0123456789ab");
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "ambiguous");
});

test("tipo de cita: el inicio coincide con dos tipos y no hay más pistas es ambiguo", () => {
  const r = resolveAppointmentType(TYPES, "a1b2c3d4-9999-4zzz-8yyy-000000000000");
  assert.equal(!r.ok && r.reason, "ambiguous");
});

test("tipo de cita: ID vacío o desconocido", () => {
  assert.equal(resolveAppointmentType(TYPES, "")?.ok, false);
  const r = resolveAppointmentType(TYPES, "zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz");
  assert.equal(!r.ok && r.reason, "not-found");
  assert.ok(control);
});

test("resolveAppointment: exacto, casi igual, inicio y final, y ambiguo", () => {
  const mk = (id: string) => ({ id, patientId: "p", doctorId: "d", appointmentTypeId: "t", start: "2026-12-03T10:00:00-05:00" });
  const a = mk("aaaaaaaa-1111-4111-8111-111111111111");
  const b = mk("bbbbbbbb-2222-4222-8222-222222222222");
  const exact = resolveAppointment([a, b], a.id);
  assert.ok(exact.ok && exact.method === "exact");
  const close = resolveAppointment([a, b], "aaaaaaaa-1111-4111-8111-11111111111X");
  assert.ok(close.ok && close.method === "fuzzy" && close.value.id === a.id);
  const mixed = resolveAppointment([a, b], "aaaaaaaa-9999-4999-8999-222222222222");
  assert.equal(mixed.ok, false);
  assert.equal(!mixed.ok && mixed.reason, "ambiguous");
  const partial = resolveAppointment([a, b], "aaaaaaaa-0000-4000-8000-111111111111");
  assert.ok(partial.ok && partial.method === "partial" && partial.value.id === a.id);
  const none = resolveAppointment([a, b], "zzzzzzzz-0000-4000-8000-000000000000");
  assert.equal(!none.ok && none.reason, "not-found");
  assert.equal(!resolveAppointment([a], "").ok, true);
});
