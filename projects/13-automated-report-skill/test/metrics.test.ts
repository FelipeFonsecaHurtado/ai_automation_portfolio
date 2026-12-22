import { test } from "node:test";
import assert from "node:assert/strict";
import { createDb } from "../src/db.ts";
import { baselineOf, callsPerHour, compare, dayMetrics, peakHour, queueMetrics } from "../src/metrics.ts";
import { fetchRaw } from "../src/queries.ts";
import { parseRows } from "../src/rows.ts";
import { handMade, insertRows } from "./helpers.ts";

const load = (date = "2026-12-18") => {
  const db = createDb();
  insertRows(db, handMade(date));
  return parseRows(fetchRaw(db, date, "2026-12-19")).rows;
};

test("las 10 llamadas hechas a mano dan las métricas que salen con calculadora", () => {
  const m = dayMetrics(load());
  assert.equal(m.calls, 10);
  assert.equal(m.abandonmentPct, 20); // 2 de 10
  assert.equal(m.avgWaitS, 8.4); // 67 s entre 8 atendidas = 8,375
  assert.equal(m.avgDurationMin, 3.1); // 1500 s entre 8 = 187,5 s = 3,125 min
  assert.equal(m.agentOnlyPct, 50); // 4 de 8 atendidas, sin transferir
  assert.equal(m.transferPct, 33.3); // 2 de las 6 que contestó primero el agente
  assert.equal(m.sales, 2);
  assert.equal(m.unresolved, 2);
});

test("un día vacío no divide entre cero", () => {
  const m = dayMetrics([]);
  assert.deepEqual(m, { calls: 0, abandonmentPct: 0, avgWaitS: 0, avgDurationMin: 0, agentOnlyPct: 0, transferPct: 0, sales: 0, unresolved: 0 });
});

test("por cola: ventas y soporte por separado", () => {
  const q = queueMetrics(load());
  assert.deepEqual(q.map((x) => x.queue), ["soporte", "ventas"]);
  const soporte = q[0];
  assert.equal(soporte?.calls, 6);
  assert.equal(soporte?.abandonmentPct, 33.3); // 2 de 6
  assert.equal(soporte?.avgWaitS, 9.3); // (2 + 4 + 30 + 1) / 4 = 9,25
  assert.equal(q[1]?.calls, 4);
});

test("hora pico: la hora con más llamadas; si empatan, la más temprana", () => {
  // 8:00 → 3 llamadas, 9:00 → 4, 10:00 → 3
  assert.deepEqual(peakHour(load()), { hour: "09:00", calls: 4 });
  const h = callsPerHour(load());
  assert.equal(h[8], 3);
  assert.equal(h[9], 4);
  assert.equal(h[10], 3);
  assert.equal(peakHour([]), null);
});

test("el habitual es el promedio de los días comparables y las diferencias salen de los números redondeados", () => {
  const today = dayMetrics(load());
  const lastWeek = dayMetrics(load("2026-12-11")); // mismas 10 llamadas
  const bigger = { ...lastWeek, calls: 20, sales: 4, abandonmentPct: 10, avgWaitS: 5.2, transferPct: 30 };
  const b = baselineOf([lastWeek, bigger]);
  assert.ok(b);
  assert.equal(b.daysUsed, 2);
  assert.equal(b.calls, 15);
  assert.equal(b.sales, 3);
  assert.equal(b.abandonmentPct, 15); // (20 + 10) / 2
  assert.equal(b.avgWaitS, 6.8); // (8,4 + 5,2) / 2 = 6,8
  const c = compare(today, b);
  assert.equal(c.callsPct, -33.3); // (10 - 15) / 15
  assert.equal(c.abandonmentPp, 5); // 20 - 15
  assert.equal(c.avgWaitS, 1.6); // 8,4 - 6,8
  assert.equal(c.salesPct, -33.3);
  assert.equal(baselineOf([]), null);
});

test("si el habitual es cero la diferencia porcentual es null, no infinito", () => {
  const m = dayMetrics(load());
  const c = compare(m, { daysUsed: 1, calls: 0, abandonmentPct: 0, avgWaitS: 0, transferPct: 0, sales: 0 });
  assert.equal(c.callsPct, null);
  assert.equal(c.salesPct, null);
});

test("filas con datos inválidos se descartan y se cuentan", () => {
  const db = createDb();
  insertRows(db, [
    ...handMade("2026-12-18"),
    [100, "2026-12-18 11:00:00", null, "agente", 0, "resuelta", 10, 1], // cola vacía
    [101, "2026-12-18 11:01:00", "ventas", "agente", 0, "inventada", 10, 1], // resultado que no existe
    [102, "2026-12-18 11:02:00", "ventas", "agente", 0, "venta", -5, 1], // duración negativa
    [103, "2026-12-18 11:03:00", "ventas", "persona", 1, "venta", 10, 1], // transferida sin pasar por el agente
    [104, "ayer a las 11", "ventas", "agente", 0, "venta", 10, 1], // fecha ilegible
  ]);
  const { rows, invalid } = parseRows(fetchRaw(db, "2026-12-18", "2026-12-19"));
  assert.equal(rows.length, 10);
  assert.equal(invalid, 4); // la de fecha ilegible no entra en la consulta del día
});
