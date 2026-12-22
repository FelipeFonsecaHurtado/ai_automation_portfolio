import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDb, openReadOnly } from "../src/db.ts";
import { buildReport } from "../src/report.ts";
import { seedDemo } from "../src/seed.ts";
import { demoDb, handMade, insertRows } from "./helpers.ts";

const codes = (r: ReturnType<typeof buildReport>): string[] => r.issues.map((i) => i.code);

test("la base de ejemplo es siempre la misma: mismo número de llamadas y mismo reporte", () => {
  const a = createDb();
  const b = createDb();
  assert.equal(seedDemo(a), seedDemo(b));
  assert.deepEqual(buildReport(a, "2026-12-18"), buildReport(b, "2026-12-18"));
  assert.equal(seedDemo(createDb()), 4495);
});

test("día normal: datos ok, sin avisos, con comparación", () => {
  const r = buildReport(demoDb(), "2026-12-18");
  assert.equal(r.dataStatus, "ok");
  assert.deepEqual(r.issues, []);
  assert.equal(r.weekday, "viernes");
  assert.equal(r.metrics?.calls, 164);
  assert.equal(r.baseline?.daysUsed, 4);
  assert.ok(r.vsBaseline);
  assert.equal(r.peakHour?.hour, "11:00");
  assert.equal(r.byQueue.length, 2);
});

test("el día del incidente muestra más abandono y más espera que lo habitual", () => {
  const r = buildReport(demoDb(), "2026-12-18");
  assert.ok((r.vsBaseline?.abandonmentPp ?? 0) > 1);
  assert.ok((r.vsBaseline?.avgWaitS ?? 0) > 5);
});

test("carga cortada a mitad del día: avisa de poco volumen y de horas sin llamadas, pero calcula", () => {
  const r = buildReport(demoDb(), "2026-12-17");
  assert.equal(r.dataStatus, "with-warnings");
  assert.deepEqual(codes(r), ["low-volume", "hour-gap"]);
  assert.equal(r.issues[1]?.detail.firstHour, "11:00");
  assert.equal(r.issues[1]?.detail.hours, 8);
  assert.ok(r.metrics);
});

test("la base no llega al día pedido: no confiable y sin ninguna cifra", () => {
  const r = buildReport(demoDb(), "2026-12-19");
  assert.equal(r.dataStatus, "unreliable");
  assert.deepEqual(codes(r), ["stale"]);
  assert.equal(r.issues[0]?.severity, "error");
  assert.equal(r.metrics, null);
  assert.equal(r.baseline, null);
  assert.equal(r.vsBaseline, null);
  assert.deepEqual(r.byQueue, []);
  assert.equal(r.peakHour, null);
});

test("un día sin llamadas con fechas posteriores en la base es una carga fallida, no «base atrasada»", () => {
  const db = demoDb();
  db.exec("DELETE FROM calls WHERE started_at >= '2026-12-16' AND started_at < '2026-12-17'");
  const r = buildReport(db, "2026-12-16");
  assert.equal(r.dataStatus, "unreliable");
  assert.deepEqual(codes(r), ["no-data"]);
});

test("una base vacía también es no confiable", () => {
  const r = buildReport(createDb(), "2026-12-18");
  assert.equal(r.dataStatus, "unreliable");
  assert.equal(r.issues[0]?.code, "stale");
  assert.match(r.issues[0]?.message ?? "", /vacía/);
});

test("pocos días comparables: advierte; ninguno: no compara", () => {
  const one = buildReport(demoDb(), "2026-11-26"); // solo existe el jueves 19
  assert.equal(one.baseline?.daysUsed, 1);
  assert.deepEqual(codes(one), ["no-baseline"]);
  assert.match(one.issues[0]?.message ?? "", /Solo hay 1 día comparable/);
  const none = buildReport(demoDb(), "2026-11-20");
  assert.equal(none.baseline, null);
  assert.equal(none.vsBaseline, null);
  assert.equal(none.issues[0]?.detail.days, 0);
  assert.ok(none.metrics);
  assert.equal(none.dataStatus, "with-warnings");
});

test("filas inválidas: se excluyen y se avisa cuántas", () => {
  const db = createDb();
  insertRows(db, [...handMade("2026-12-18"), [50, "2026-12-18 12:00:00", null, "agente", 0, "venta", 1, 1], [51, "2026-12-18 12:01:00", "ventas", "agente", 0, "x", 1, 1]]);
  const r = buildReport(db, "2026-12-18");
  assert.equal(r.metrics?.calls, 10);
  assert.equal(r.issues.find((i) => i.code === "invalid-rows")?.detail.rows, 2);
});

test("un día con todas las filas inválidas es no confiable", () => {
  const db = createDb();
  insertRows(db, [[1, "2026-12-18 12:00:00", null, null, null, null, null, null]]);
  const r = buildReport(db, "2026-12-18");
  assert.equal(r.dataStatus, "unreliable");
  assert.deepEqual(codes(r).sort(), ["invalid-rows", "no-data"]);
  assert.match(r.issues[0]?.message ?? "", /datos inválidos/);
});

test("los errores van antes que los avisos", () => {
  const db = createDb();
  insertRows(db, [[1, "2026-12-18 12:00:00", null, null, null, null, null, null]]);
  const r = buildReport(db, "2026-12-18");
  assert.equal(r.issues[0]?.severity, "error");
});

test("los mensajes salen en el idioma pedido y con la coma o el punto de ese idioma", () => {
  const es = buildReport(demoDb(), "2026-12-17", "es").issues[0]?.message ?? "";
  const en = buildReport(demoDb(), "2026-12-17", "en").issues[0]?.message ?? "";
  assert.match(es, /185,5/);
  assert.match(en, /185\.5/);
  assert.match(en, /less than half/);
  assert.equal(buildReport(demoDb(), "2026-12-18", "en").weekday, "Friday");
});

test("una hora sin llamadas no es un hueco si lo habitual son pocas llamadas", () => {
  const db = createDb();
  // Cuatro jueves con una llamada por hora entre las 9 y las 18; el jueves 17 trae una hora vacía.
  const rows: Parameters<typeof insertRows>[1] = [];
  let id = 1;
  for (const d of ["2026-11-19", "2026-11-26", "2026-12-03", "2026-12-10", "2026-12-17"]) {
    for (let h = 9; h <= 18; h++) {
      if (d === "2026-12-17" && h === 14) continue;
      rows.push([id++, `${d} ${String(h).padStart(2, "0")}:15:00`, "ventas", "agente", 0, "resuelta", 60, 2]);
    }
  }
  insertRows(db, rows);
  const r = buildReport(db, "2026-12-17");
  assert.ok(!r.issues.some((i) => i.code === "hour-gap"));
});

test("la base se abre en solo lectura: el reporte no puede modificarla", () => {
  const dir = mkdtempSync(join(tmpdir(), "reporte-"));
  const file = join(dir, "x.db");
  const db = createDb(file);
  insertRows(db, handMade("2026-12-18"));
  db.close();
  const ro = openReadOnly(file);
  assert.throws(() => ro.exec("DELETE FROM calls"));
  assert.equal(buildReport(ro, "2026-12-18").metrics?.calls, 10);
  ro.close();
});
