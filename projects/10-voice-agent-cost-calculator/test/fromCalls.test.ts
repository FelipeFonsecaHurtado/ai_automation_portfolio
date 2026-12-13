import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { applyMeasured, measureCalls } from "../src/fromCalls.ts";
import { calculate } from "../src/model.ts";
import { formatMeasured } from "../src/report.ts";
import { parseScenario } from "../src/scenario.ts";
import type { Scenario } from "../src/types.ts";

const near = (a: number, b: number, eps = 1e-9): void => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const scenario = (): Scenario => {
  const { scenario: s, issues } = parseScenario(readFileSync(new URL("../examples/escenario-citas.json", import.meta.url), "utf8"));
  assert.deepEqual(issues, []);
  return s as Scenario;
};

const HEADER = "call_id,duration_s,appointment_booked,booking_tool_status,transferred";
// 10 llamadas hechas a mano: 2 cierran solas, 2 se transfieren (una de ellas con cita confirmada), 2 citas fantasma.
const TEN = [
  HEADER,
  "a1,120,yes,ok,no",
  "a2,120,yes,ok,no",
  "a3,60,yes,error,no",
  "a4,180,no,none,yes",
  "a5,180,yes,ok,yes",
  "a6,60,not_asked,none,no",
  "a7,120,no,none,no",
  "a8,120,yes,none,no",
  "a9,180,no,none,no",
  "a10,60,not_asked,none,no",
].join("\n");

test("mide las cuatro tasas sobre 10 llamadas hechas a mano", () => {
  const { measured, issues } = measureCalls(TEN);
  assert.deepEqual(issues, []);
  assert.ok(measured);
  assert.equal(measured.calls, 10);
  near(measured.avgCallMinutes, 2); // 1200 s en 10 llamadas = 120 s = 2 min
  near(measured.bookingRate, 0.2); // a1 y a2: la que se transfirió con cita (a5) no cuenta como cierre del agente solo
  near(measured.transferRate, 0.2); // a4 y a5
  near(measured.ghostBookingRate, 0.2); // a3 (herramienta con error) y a8 (sin herramienta)
});

test("citas cerradas solas y transferidas nunca se cuentan juntas: la suma no pasa de 1", () => {
  const { measured } = measureCalls(readFileSync(new URL("../examples/llamadas-demo.csv", import.meta.url), "utf8"));
  assert.ok(measured);
  assert.equal(measured.calls, 150);
  assert.ok(measured.bookingRate + measured.transferRate <= 1);
  // El escenario resultante pasa la misma validación que un escenario escrito a mano.
  const { issues } = parseScenario(JSON.stringify(applyMeasured(scenario(), measured)));
  assert.deepEqual(issues, []);
});

test("las filas malas se ignoran y se reportan con su línea; las buenas se usan", () => {
  const csv = [HEADER, "b1,100,yes,ok,no", ",100,yes,ok,no", "b1,100,no,none,no", "b3,abc,no,none,no", "b4,100,tal vez,none,no", "b5,100,no,none,quizas", "b6,200,no,none,yes"].join("\n");
  const { measured, issues } = measureCalls(csv);
  assert.deepEqual(issues.map((i) => i.line), [3, 4, 5, 6, 7]);
  assert.match(issues[0]?.message ?? "", /call_id vacío/);
  assert.match(issues[1]?.message ?? "", /repetido/);
  assert.ok(measured);
  assert.equal(measured.calls, 2);
  near(measured.transferRate, 0.5);
});

test("sin columnas obligatorias, vacío o sin llamadas válidas: no hay medición y se explica por qué", () => {
  assert.match(measureCalls("call_id,duration_s\nx,10").issues[0]?.message ?? "", /faltan columnas: appointment_booked, booking_tool_status, transferred/);
  assert.match(measureCalls("").issues[0]?.message ?? "", /vacío/);
  const none = measureCalls(HEADER + "\n,1,yes,ok,no");
  assert.equal(none.measured, undefined);
  assert.match(none.issues.at(-1)?.message ?? "", /ninguna llamada válida/);
  assert.match(measureCalls(HEADER + "\nz1,0,no,none,no").issues.at(-1)?.message ?? "", /0 segundos/);
});

test("aplicar lo medido cambia solo las tasas del agente, no precios, volumen ni equipo humano", () => {
  const s = scenario();
  const { measured } = measureCalls(TEN);
  const used = applyMeasured(s, measured as NonNullable<typeof measured>);
  assert.equal(used.monthlyCalls, s.monthlyCalls);
  assert.deepEqual(used.human, s.human);
  assert.equal(used.agent.platformPerMinute, s.agent.platformPerMinute);
  assert.equal(used.agent.fixedMonthly, s.agent.fixedMonthly);
  assert.equal(used.agent.transferBookingRate, s.agent.transferBookingRate);
  near(used.agent.avgCallMinutes, 2);
  near(used.agent.transferRate, 0.2);
  assert.equal(s.agent.avgCallMinutes, 3); // no muta el original
});

test("con las tasas medidas, el costo de las transferencias sale de la tasa medida", () => {
  const s = scenario();
  const { measured } = measureCalls(TEN);
  const used = applyMeasured(s, measured as NonNullable<typeof measured>);
  const minute = 4.5 / 60 / 0.55;
  near(calculate(used).withAgent.breakdown.humanOnTransfers, 6000 * 0.2 * 3.5 * minute);
  near(calculate(used).withAgent.breakdown.platformAndTelephony, 6000 * 2 * 0.11);
});

test("el informe de tasas medidas avisa cuando la muestra es pequeña y cuando hubo líneas ignoradas", () => {
  const { measured } = measureCalls(TEN);
  const text = formatMeasured(scenario(), measured as NonNullable<typeof measured>, "mis-llamadas.csv", 2, "es");
  assert.match(text, /Tasas medidas en 10 llamadas \(mis-llamadas\.csv\)/);
  assert.match(text, /Muestra pequeña/);
  assert.match(text, /2 línea\(s\) del CSV se ignoraron/);
  const big = measureCalls(readFileSync(new URL("../examples/llamadas-demo.csv", import.meta.url), "utf8")).measured;
  assert.doesNotMatch(formatMeasured(scenario(), big as NonNullable<typeof big>, "x.csv", 0, "en"), /Small sample/);
});

test("la línea de comandos acepta --llamadas, y falla con código 2 si el CSV no sirve", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [new URL("../scripts/calc.ts", import.meta.url).pathname, ...args], { encoding: "utf8" });
  const ok = run(new URL("../examples/escenario-citas.json", import.meta.url).pathname, "--llamadas", new URL("../examples/llamadas-demo.csv", import.meta.url).pathname);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Tasas medidas en 150 llamadas/);
  assert.match(ok.stdout, /Ahorro al mes/);
  const bad = run(new URL("../examples/escenario-citas.json", import.meta.url).pathname, "--llamadas", new URL("../package.json", import.meta.url).pathname);
  assert.equal(bad.status, 2);
  const noFile = run(new URL("../examples/escenario-citas.json", import.meta.url).pathname, "--llamadas");
  assert.equal(noFile.status, 2);
});
