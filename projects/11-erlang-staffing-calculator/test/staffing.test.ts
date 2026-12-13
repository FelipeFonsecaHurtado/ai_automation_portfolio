import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { formatPlan } from "../src/report.ts";
import { parseScenario } from "../src/scenario.ts";
import { callsPerInterval, plan, totalAht } from "../src/staffing.ts";
import type { Scenario } from "../src/types.ts";

const near = (a: number, b: number, eps = 1e-9): void => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const path = (f: string): string => new URL(`../examples/${f}`, import.meta.url).pathname;
const load = (f: string): Scenario => {
  const { scenario, issues } = parseScenario(readFileSync(path(f), "utf8"));
  assert.deepEqual(issues, []);
  return scenario as Scenario;
};
const base = (): Scenario => structuredClone(load("escenario-linea.json"));

test("el TMO suma conversación, espera y trabajo posterior", () => {
  assert.equal(totalAht(base()), 300);
});

test("las llamadas del día se reparten por hora según el peso y suman el total", () => {
  const calls = callsPerInterval(base());
  assert.equal(calls.length, 24);
  near(calls.reduce((a, b) => a + b, 0), 600, 1e-9);
  near((calls[0] as number) * 2, 600 * (6 / 91)); // 6 de 91 puntos de peso, dos franjas por hora
  const uniform = base();
  delete uniform.hourlyWeights;
  near(callsPerInterval(uniform)[0] as number, 600 / 24);
});

test("plan de ejemplo: pico, horas y costo", () => {
  const p = plan(base()).onlyPeople;
  assert.equal(p.intervals.length, 24);
  assert.equal(p.peakScheduled, 13);
  assert.equal(p.peakRequired, 9);
  assert.equal(p.peakAt, "10:00");
  near(p.scheduledHours, p.intervals.reduce((a, x) => a + x.scheduled * 0.5, 0));
  near(p.scheduledHours, 125);
  near(p.dailyCost as number, 125 * 4.5);
  assert.equal(p.callsToPeople, 600);
  assert.equal(p.ahtSeconds, 300);
});

test("cada franja cumple el objetivo y el shrinkage se redondea hacia arriba sin sumar de más", () => {
  const s = base();
  for (const x of plan(s).onlyPeople.intervals) {
    assert.ok(x.serviceLevel >= s.serviceLevel.target, x.start);
    assert.ok(x.occupancy <= s.maxOccupancy + 1e-12, x.start);
    assert.ok(x.scheduled * (1 - s.shrinkage) >= x.required - 1e-9, x.start);
    assert.ok((x.scheduled - 1) * (1 - s.shrinkage) < x.required - 1e-9, x.start);
  }
  // 21 / 0,7 vale 30.000000000000004 en coma flotante: tiene que seguir siendo 30 personas, no 31.
  const oneHour = base();
  oneHour.openHour = 8;
  oneHour.closeHour = 9;
  oneHour.intervalMinutes = 60;
  oneHour.callsPerDay = 200;
  delete oneHour.hourlyWeights;
  const only = plan(oneHour).onlyPeople.intervals[0];
  assert.equal(only?.required, 21);
  assert.equal(only?.scheduled, 30);
});

test("una franja sin llamadas no necesita a nadie", () => {
  const s = base();
  s.hourlyWeights = [0, 9, 11, 10, 7, 6, 7, 9, 10, 8, 5, 3];
  const first = plan(s).onlyPeople.intervals[0];
  assert.equal(first?.calls, 0);
  assert.equal(first?.required, 0);
  assert.equal(first?.scheduled, 0);
  assert.equal(first?.serviceLevel, 1);
  assert.equal(first?.averageWaitSeconds, 0);
});

test("con agente de voz: llegan menos llamadas, con TMO mezclado, y se programa menos gente", () => {
  const c = plan(load("escenario-con-agente.json"));
  const a = c.withAgent;
  assert.ok(a);
  near(a.callsToPeople, 600 * (0.3 + 0.7 * 0.2));
  near(a.ahtSeconds, (0.3 * 300 + 0.14 * 360) / 0.44, 1e-9);
  assert.ok(a.scheduledHours < c.onlyPeople.scheduledHours);
  assert.ok(a.peakScheduled < c.onlyPeople.peakScheduled);
  // Lo que ve «solo personas» no cambia por agregar el agente.
  assert.deepEqual(c.onlyPeople, plan(base()).onlyPeople);
});

test("agente que no contesta nada, o que transfiere todo, se comporta como cuenta el modelo", () => {
  const none = load("escenario-con-agente.json");
  (none.voiceAgent as NonNullable<Scenario["voiceAgent"]>).share = 0;
  assert.deepEqual(plan(none).withAgent?.intervals, plan(none).onlyPeople.intervals);

  const all = load("escenario-con-agente.json");
  all.voiceAgent = { share: 1, transferRate: 1, transferAhtSeconds: 360 };
  const a = plan(all).withAgent;
  assert.equal(a?.callsToPeople, 600);
  assert.equal(a?.ahtSeconds, 360);
  assert.ok((a?.scheduledHours ?? 0) > plan(all).onlyPeople.scheduledHours); // más TMO por llamada: más gente
});

test("la validación lista todos los problemas a la vez", () => {
  const { scenario, issues } = parseScenario(
    JSON.stringify({ name: "", currency: "USD", intervalMinutes: 25, callsPerDay: -5, openHour: 20, closeHour: 8, aht: { talkSeconds: 0, holdSeconds: 0, wrapSeconds: 0 }, serviceLevel: { target: 1, seconds: 20 }, maxOccupancy: 0, shrinkage: 1 }),
  );
  assert.equal(scenario, undefined);
  const fields = issues.map((i) => i.field);
  for (const f of ["name", "intervalMinutes", "callsPerDay", "closeHour", "aht", "serviceLevel.target", "maxOccupancy", "shrinkage"]) assert.ok(fields.includes(f), `falta aviso de ${f}: ${fields.join(", ")}`);
});

test("validación: pesos por hora, agente de voz, JSON roto y archivo que no es un objeto", () => {
  const s = base() as unknown as Record<string, unknown>;
  assert.equal(parseScenario(JSON.stringify({ ...s, hourlyWeights: [1, 2] })).issues[0]?.field, "hourlyWeights");
  assert.match(parseScenario(JSON.stringify({ ...s, hourlyWeights: [1, 2] })).issues[0]?.message ?? "", /12 valores/);
  assert.equal(parseScenario(JSON.stringify({ ...s, hourlyWeights: Array(12).fill(0) })).issues[0]?.message, "no pueden ser todos 0");
  assert.equal(parseScenario(JSON.stringify({ ...s, voiceAgent: { share: 1.5, transferRate: 0.2, transferAhtSeconds: 0 } })).issues.length, 2);
  assert.equal(parseScenario("{no es json").issues[0]?.field, "(archivo)");
  assert.equal(parseScenario("[]").issues[0]?.message, "debe ser un objeto");
});

test("el informe sale en español e inglés, con costo solo si hay costo por hora, y remite al proyecto 10", () => {
  const withAgent = load("escenario-con-agente.json");
  const es = formatPlan(withAgent, plan(withAgent), "es");
  assert.match(es, /Cuántas personas hacen falta por franja/);
  assert.match(es, /Pico: 13 personas a programar \(9 en línea\) a las 10:00/);
  assert.match(es, /el proyecto 10/);
  assert.match(es, /Diferencia: −47\.0 horas de persona al día/);
  const en = formatPlan(withAgent, plan(withAgent), "en");
  assert.match(en, /How many people are needed per time slot/);
  assert.match(en, /Peak: 13 people to schedule/);
  const noCost = base();
  delete noCost.hourlyCost;
  assert.doesNotMatch(formatPlan(noCost, plan(noCost), "es"), /Costo de personas/);
});

test("la línea de comandos: 0 con los ejemplos, 2 con un escenario roto o sin archivo", () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [new URL("../scripts/plan.ts", import.meta.url).pathname, ...args], { encoding: "utf8" });
  const ok = run(path("escenario-linea.json"));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Pico: 13 personas/);
  assert.equal(run(path("escenario-con-agente.json"), "en").status, 0);
  const bad = run(new URL("../package.json", import.meta.url).pathname);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /intervalMinutes: falta/);
  assert.equal(run().status, 2);
});
