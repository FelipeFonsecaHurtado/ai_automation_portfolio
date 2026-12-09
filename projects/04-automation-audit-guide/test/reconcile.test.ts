import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../src/csv.ts";
import { normalizeEmail, normalizePhone, reconcile } from "../src/reconcile.ts";

const NOW = new Date("2026-12-08T17:00:00Z"); // 12:00 en Bogotá
const opts = { now: NOW, timeZone: "America/Bogota" };

test("normaliza teléfonos con distintos formatos", () => {
  for (const v of ["+57 300 111 2233", "(300) 111-2233", "3001112233", "573001112233"]) {
    assert.equal(normalizePhone(v), "3001112233", v);
  }
  assert.equal(normalizePhone("12345"), "");
  assert.equal(normalizePhone(undefined), "");
});

test("normaliza correos", () => {
  assert.equal(normalizeEmail("  Persona@Ejemplo.TEST "), "persona@ejemplo.test");
});

test("cita presente en el calendario (mismo teléfono en otro formato) queda confirmada", () => {
  const r = reconcile(
    [{ phone: "+57 300 111 2233", scheduledAt: "2026-12-08T15:00:00-05:00" }],
    [{ phone: "573001112233", start: "2026-12-08T15:00:00-05:00" }],
    opts,
  );
  assert.equal(r.matched.length, 1);
  assert.equal(r.missing.length, 0);
});

test("se puede cruzar por correo cuando no hay teléfono", () => {
  const r = reconcile(
    [{ email: "A@Ejemplo.test", scheduledAt: "2026-12-09T09:00:00-05:00" }],
    [{ email: "a@ejemplo.test", start: "2026-12-09T09:00:00-05:00" }],
    opts,
  );
  assert.equal(r.matched.length, 1);
});

test("la hora se compara en instantes: distinta zona horaria, misma cita", () => {
  const r = reconcile(
    [{ phone: "3001112233", scheduledAt: "2026-12-08T15:00:00-05:00" }],
    [{ phone: "3001112233", start: "2026-12-08T20:00:00Z" }],
    opts,
  );
  assert.equal(r.matched.length, 1);
});

test("el contacto tiene cita a otra hora: va a 'por verificar', no a 'llamar'", () => {
  const r = reconcile(
    [{ phone: "3001112233", scheduledAt: "2026-12-10T11:00:00-05:00" }],
    [{ phone: "3001112233", start: "2026-12-10T14:00:00-05:00" }],
    opts,
  );
  assert.equal(r.toVerify.length, 1);
  assert.equal(r.missing.length, 0);
});

test("la tolerancia es configurable", () => {
  const promised = [{ phone: "3001112233", scheduledAt: "2026-12-10T11:00:00-05:00" }];
  const calendar = [{ phone: "3001112233", start: "2026-12-10T11:45:00-05:00" }];
  assert.equal(reconcile(promised, calendar, { ...opts, toleranceMinutes: 30 }).toVerify.length, 1);
  assert.equal(reconcile(promised, calendar, { ...opts, toleranceMinutes: 60 }).matched.length, 1);
});

test("quita duplicados de la misma persona y la misma hora", () => {
  const p = { phone: "3001112233", scheduledAt: "2026-12-09T09:00:00-05:00" };
  const r = reconcile([p, { ...p, phone: "+57 300 111 2233" }, p], [], opts);
  assert.equal(r.missing.length, 1);
  assert.equal(r.duplicatesRemoved, 2);
});

test("las faltantes se ordenan: hoy, próximas, pasadas", () => {
  const r = reconcile(
    [
      { phone: "3000000001", scheduledAt: "2026-12-07T10:00:00-05:00" },
      { phone: "3000000002", scheduledAt: "2026-12-09T09:00:00-05:00" },
      { phone: "3000000003", scheduledAt: "2026-12-08T17:30:00-05:00" },
    ],
    [],
    opts,
  );
  assert.deepEqual(r.missing.map((m) => m.priority), ["hoy", "próxima", "pasada"]);
});

test("'hoy' se mide en la zona horaria indicada, no en UTC", () => {
  // 23:30 en Bogotá del 8 de diciembre ya es el 9 en UTC, pero sigue siendo 'hoy' en Bogotá.
  const r = reconcile([{ phone: "3000000009", scheduledAt: "2026-12-08T23:30:00-05:00" }], [], opts);
  assert.equal(r.missing[0]?.priority, "hoy");
});

test("sin teléfono ni correo no se puede cruzar: va a 'llamar'", () => {
  const r = reconcile([{ name: "Sin datos", scheduledAt: "2026-12-09T09:00:00-05:00" }], [{ phone: "3001112233", start: "2026-12-09T09:00:00-05:00" }], opts);
  assert.equal(r.missing.length, 1);
});

test("CSV: comillas, comas dentro de un campo y líneas vacías", () => {
  const rows = parseCsv('nombre,nota\n"Pérez, Ana","dijo ""hola"""\n\nLuis,ok\r\n');
  assert.deepEqual(rows, [
    { nombre: "Pérez, Ana", nota: 'dijo "hola"' },
    { nombre: "Luis", nota: "ok" },
  ]);
});
