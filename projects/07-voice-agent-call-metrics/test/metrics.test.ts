import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCalls, parseCsv } from "../src/csv.ts";
import { computeMetrics, evaluate, hasHighAlerts, DEFAULT_THRESHOLDS } from "../src/metrics.ts";
import { formatReport } from "../src/report.ts";
import { generateDemoCsv } from "../src/demoData.ts";

const H = "call_id,assistant,duration_s,appointment_booked,booking_tool_status,transferred,transfer_reason,transfer_connected,tool_errors,repeated_agent_turns";
const csv = (...rows: string[]): string => [H, ...rows].join("\n");

test("parseCsv maneja comillas, comas dentro de comillas, CRLF y BOM", () => {
  const t = parseCsv('﻿a,b\r\n"x, y","di ""hola"""\r\n');
  assert.deepEqual(t, [["a", "b"], ["x, y", 'di "hola"']]);
});

test("parseCalls reporta columnas faltantes sin lanzar error", () => {
  const r = parseCalls("call_id,duration_s\nA,10");
  assert.equal(r.rows.length, 0);
  assert.match(r.errors[0]?.message ?? "", /faltan columnas/);
});

test("parseCalls descarta filas malas, las reporta por línea y sigue con el resto", () => {
  const r = parseCalls(
    csv(
      "A,Bot,60,yes,ok,no,,,0,0",
      "B,Bot,abc,yes,ok,no,,,0,0",
      "C,Bot,60,quizas,ok,no,,,0,0",
      "A,Bot,60,yes,ok,no,,,0,0",
      ",Bot,60,yes,ok,no,,,0,0",
      "D,Bot,60,no,none,talvez,,,0,0",
    ),
  );
  assert.equal(r.rows.length, 1);
  assert.deepEqual(r.errors.map((e) => e.line), [3, 4, 5, 6, 7]);
});

test("transfer_connected solo cuenta si hubo transferencia", () => {
  const r = parseCalls(csv("A,Bot,60,no,none,no,,no,0,0", "B,Bot,60,no,none,yes,queja,no,0,0"));
  assert.equal(r.rows[0]?.transferConnected, null);
  assert.equal(r.rows[1]?.transferConnected, false);
});

test("detecta citas fantasma: dijo que agendó pero la herramienta no lo confirmó", () => {
  const m = computeMetrics(
    parseCalls(csv("A,Bot,100,yes,ok,no,,,0,0", "B,Bot,100,yes,error,no,,,1,0", "C,Bot,100,yes,none,no,,,0,0", "D,Bot,100,no,none,no,,,0,0")).rows,
  );
  assert.equal(m.booked, 3);
  assert.equal(m.verifiedBooked, 1);
  assert.equal(m.ghostBookings, 2);
  assert.equal(m.bookingRate, 0.75);
  assert.equal(m.verifiedBookingRate, 0.25);
});

test("detecta citas que la herramienta agendó pero la evaluación no marcó", () => {
  const m = computeMetrics(parseCalls(csv("A,Bot,100,no,ok,no,,,0,0", "B,Bot,100,not_asked,ok,no,,,0,0", "C,Bot,100,yes,ok,no,,,0,0")).rows);
  assert.equal(m.unmarkedBookings, 2);
  assert.equal(m.ghostBookings, 0);
});

test("cuenta transferencias, motivos ordenados y transferencias sin respuesta", () => {
  const m = computeMetrics(
    parseCalls(
      csv(
        "A,Bot,100,no,none,yes,queja,yes,0,0",
        "B,Bot,100,no,none,yes,queja,no,0,0",
        "C,Bot,100,no,none,yes,precios,yes,0,0",
        "D,Bot,100,no,none,yes,,yes,0,0",
        "E,Bot,100,yes,ok,no,,,0,0",
      ),
    ).rows,
  );
  assert.equal(m.transfers, 4);
  assert.equal(m.transferRate, 0.8);
  assert.equal(m.failedTransfers, 1);
  assert.deepEqual(m.transferReasons[0], { reason: "queja", count: 2 });
  assert.ok(m.transferReasons.some((r) => r.reason === "(sin motivo)"));
});

test("bucles, errores y llamadas cortas usan los umbrales", () => {
  const m = computeMetrics(parseCalls(csv("A,Bot,10,no,none,no,,,0,3", "B,Bot,100,no,none,no,,,2,2", "C,Bot,100,no,none,no,,,0,0", "D,Bot,14,no,none,no,,,0,0")).rows);
  assert.equal(m.loopCalls, 1);
  assert.equal(m.callsWithToolErrors, 1);
  assert.equal(m.shortCalls, 2);
  assert.equal(computeMetrics(parseCalls(csv("A,Bot,15,no,none,no,,,0,0")).rows).shortCalls, 0);
});

test("duración media y mediana, también con cantidad par", () => {
  const m = computeMetrics(parseCalls(csv("A,Bot,10,no,none,no,,,0,0", "B,Bot,20,no,none,no,,,0,0", "C,Bot,60,no,none,no,,,0,0", "D,Bot,110,no,none,no,,,0,0")).rows);
  assert.equal(m.avgDurationS, 50);
  assert.equal(m.medianDurationS, 40);
});

test("sin llamadas no hay divisiones por cero", () => {
  const m = computeMetrics([]);
  assert.equal(m.calls, 0);
  assert.equal(m.bookingRate, 0);
  assert.deepEqual(evaluate(m), []);
});

test("desglose por asistente ordenado por volumen", () => {
  const m = computeMetrics(parseCalls(csv("A,Uno,60,yes,ok,no,,,0,0", "B,Dos,60,no,none,yes,x,yes,0,0", "C,Dos,60,yes,ok,no,,,0,0")).rows);
  assert.deepEqual(m.byAssistant.map((a) => a.assistant), ["Dos", "Uno"]);
  assert.equal(m.byAssistant[0]?.bookingRate, 0.5);
  assert.equal(m.byAssistant[0]?.transferRate, 0.5);
});

test("los avisos graves van primero y hacen que haya alerta alta", () => {
  const rows = parseCalls(csv("A,Bot,100,yes,error,no,,,1,0", "B,Bot,100,no,none,yes,x,no,0,0")).rows;
  const alerts = evaluate(computeMetrics(rows));
  assert.deepEqual(alerts.slice(0, 2).map((a) => a.severity), ["high", "high"]);
  assert.equal(hasHighAlerts(alerts), true);
  assert.deepEqual(alerts.map((a) => a.severity), [...alerts.map((a) => a.severity)].sort((a, b) => ["high", "medium", "low"].indexOf(a) - ["high", "medium", "low"].indexOf(b)));
});

test("los números sanos no generan avisos", () => {
  const rows = parseCalls(csv(...Array.from({ length: 10 }, (_, i) => `C${i},Bot,120,yes,ok,no,,,0,0`))).rows;
  assert.deepEqual(evaluate(computeMetrics(rows)), []);
});

test("los umbrales se pueden cambiar", () => {
  const rows = parseCalls(csv("A,Bot,100,no,none,yes,x,yes,0,0", "B,Bot,100,yes,ok,no,,,0,0")).rows;
  const m = computeMetrics(rows);
  assert.ok(evaluate(m).some((a) => a.id === "transferencias-altas"));
  assert.ok(!evaluate(m, { ...DEFAULT_THRESHOLDS, transferRate: 0.9 }).some((a) => a.id === "transferencias-altas"));
});

test("el informe sale en español e inglés", () => {
  const m = computeMetrics(parseCalls(csv("A,Bot,100,yes,error,no,,,1,0")).rows);
  assert.match(formatReport(m, "es"), /Citas fantasma/);
  assert.match(formatReport(m, "en"), /Ghost bookings/);
  assert.match(formatReport(m, "en"), /\[HIGH\]/);
});

test("los datos de ejemplo están al día con el generador y son reproducibles", () => {
  const committed = readFileSync(new URL("../examples/calls-demo.csv", import.meta.url), "utf8");
  assert.equal(generateDemoCsv(), committed);
  assert.equal(generateDemoCsv(), generateDemoCsv());
});

test("el ejemplo se analiza completo y muestra los problemas esperados", () => {
  const { rows, errors } = parseCalls(readFileSync(new URL("../examples/calls-demo.csv", import.meta.url), "utf8"));
  assert.equal(errors.length, 0);
  assert.equal(rows.length, 150);
  const m = computeMetrics(rows);
  assert.ok(m.ghostBookings > 0);
  assert.ok(m.failedTransfers > 0);
  assert.ok(hasHighAlerts(evaluate(m)));
});

test("el informe no pasa de 100 columnas (se lee bien en terminal y en capturas)", () => {
  const m = computeMetrics(parseCalls(readFileSync(new URL("../examples/calls-demo.csv", import.meta.url), "utf8")).rows);
  for (const lang of ["es", "en"] as const)
    for (const l of formatReport(m, lang).split("\n")) assert.ok(l.length <= 100, l);
});
