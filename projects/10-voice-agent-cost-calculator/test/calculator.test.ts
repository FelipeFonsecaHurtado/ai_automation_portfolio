import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseScenario } from "../src/scenario.ts";
import { calculate, humanMinuteCost, sensitivity } from "../src/model.ts";
import { formatResult } from "../src/report.ts";
import type { Scenario } from "../src/types.ts";

const load = (f: string): Scenario => {
  const { scenario, issues } = parseScenario(readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"));
  assert.deepEqual(issues, []);
  return scenario as Scenario;
};
const base = (): Scenario => structuredClone(load("escenario-citas.json"));
const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("el costo de un minuto humano reparte la hora completa entre el tiempo que de verdad está en llamada", () => {
  near(humanMinuteCost(base()), 4.5 / 60 / 0.55);
  const s = base();
  s.human.occupancy = 1;
  near(humanMinuteCost(s), 0.075);
});

test("escenario de ejemplo: totales calculados a mano", () => {
  const r = calculate(base());
  near(r.allHuman.monthlyCost, 6000 * 5 * (4.5 / 60 / 0.55));
  near(r.withAgent.breakdown.platformAndTelephony, 6000 * 3 * 0.11);
  near(r.withAgent.breakdown.humanOnTransfers, 6000 * 0.2 * 3.5 * (4.5 / 60 / 0.55));
  near(r.withAgent.breakdown.ghostRecontact, 6000 * 0.02 * 6 * (4.5 / 60 / 0.55));
  near(r.withAgent.monthlyCost, Object.values(r.withAgent.breakdown).reduce((a, b) => a + b, 0));
  near(r.monthlySavings, r.allHuman.monthlyCost - r.withAgent.monthlyCost);
  near(r.withAgent.booked, 6000 * (0.45 + 0.2 * 0.5));
  near(r.allHuman.booked, 6000 * 0.55);
  assert.equal(r.verdict, "conviene");
});

test("el punto de equilibrio es el volumen donde los dos costos se igualan", () => {
  const s = base();
  const r = calculate(s);
  assert.ok(r.breakEvenCalls !== null);
  const at = calculate({ ...s, monthlyCalls: r.breakEvenCalls as number });
  near(at.monthlySavings, 0, 1e-6);
  assert.ok(calculate({ ...s, monthlyCalls: (r.breakEvenCalls as number) * 0.9 }).monthlySavings < 0);
  assert.ok(calculate({ ...s, monthlyCalls: (r.breakEvenCalls as number) * 1.1 }).monthlySavings > 0);
});

test("si cada llamada ya cuesta más con agente, no hay punto de equilibrio", () => {
  const s = base();
  s.agent.platformPerMinute = 1;
  const r = calculate(s);
  assert.equal(r.breakEvenCalls, null);
  assert.equal(r.verdict, "no-conviene");
  assert.equal(r.paybackMonths, null);
});

test("la tasa máxima de transferencias deja el ahorro en cero", () => {
  const s = base();
  const r = calculate(s);
  assert.ok(r.maxTransferRate !== null);
  const at = calculate({ ...s, agent: { ...s.agent, transferRate: r.maxTransferRate as number } });
  near(at.monthlySavings, 0, 1e-6);
  assert.ok(calculate({ ...s, agent: { ...s.agent, transferRate: (r.maxTransferRate as number) + 0.05 } }).monthlySavings < 0);
});

test("si conviene con cualquier tasa de transferencia, no hay tope; si ya no conviene ni sin transferir, el tope es 0", () => {
  const cheap = base();
  cheap.agent.platformPerMinute = 0;
  cheap.agent.telephonyPerMinute = 0;
  cheap.agent.fixedMonthly = 0;
  cheap.agent.humanMinutesPerTransfer = 0.1;
  assert.equal(calculate(cheap).maxTransferRate, null);
  const dear = base();
  dear.agent.platformPerMinute = 1;
  assert.equal(calculate(dear).maxTransferRate, 0);
});

test("recuperación de la inversión: setupCost entre el ahorro mensual, y 0 si no hay inversión", () => {
  const s = base();
  const r = calculate(s);
  near(r.paybackMonths as number, 4000 / r.monthlySavings);
  s.agent.setupCost = 0;
  assert.equal(calculate(s).paybackMonths, 0);
});

test("la sensibilidad baja el ahorro cuando suben las transferencias y coincide con el cálculo principal", () => {
  const s = base();
  const rows = sensitivity(s);
  for (let i = 1; i < rows.length; i++) assert.ok((rows[i] as { monthlySavings: number }).monthlySavings < (rows[i - 1] as { monthlySavings: number }).monthlySavings);
  const at20 = sensitivity(s, [0.2])[0];
  near(at20?.monthlySavings as number, calculate(s).monthlySavings);
});

test("el ejemplo de muchas transferencias da un veredicto de que no conviene", () => {
  const r = calculate(load("escenario-muchas-transferencias.json"));
  assert.equal(r.verdict, "no-conviene");
  assert.ok(r.monthlySavings < 0 && r.paybackMonths === null);
});

test("más citas fantasma encarecen el agente", () => {
  const a = base();
  const b = base();
  b.agent.ghostBookingRate = 0.1;
  assert.ok(calculate(b).withAgent.monthlyCost > calculate(a).withAgent.monthlyCost);
});

test("sin citas el costo por cita no se divide por cero", () => {
  const s = base();
  s.human.bookingRate = 0;
  const r = calculate(s);
  assert.equal(r.allHuman.costPerBooked, Infinity);
  assert.match(formatResult(s, r, sensitivity(s)), /—/);
});

test("parseScenario devuelve todos los problemas de una vez", () => {
  const { scenario, issues } = parseScenario(JSON.stringify({ name: "x", currency: "USD", monthlyCalls: 0, agent: { transferRate: 1.5, bookingRate: 0.6 }, human: { occupancy: 0 } }));
  assert.equal(scenario, undefined);
  const fields = issues.map((i) => i.field);
  for (const f of ["monthlyCalls", "agent.transferRate", "agent.avgCallMinutes", "human.occupancy", "human.hourlyCost", "agent.setupCost"]) assert.ok(fields.includes(f), f);
  assert.ok(issues.length >= 8);
});

test("parseScenario: JSON inválido, no objeto, bloques faltantes, números como texto y tasas que suman más de 1", () => {
  assert.match(parseScenario("nope").issues[0]?.message ?? "", /JSON/);
  assert.match(parseScenario("[]").issues[0]?.message ?? "", /objeto/);
  const fields = parseScenario("{}").issues.map((i) => i.field);
  assert.ok(fields.includes("agent") && fields.includes("human") && fields.includes("name") && fields.includes("currency"));
  const s = base() as unknown as { agent: Record<string, unknown> };
  s.agent.avgCallMinutes = "3";
  assert.ok(parseScenario(JSON.stringify(s)).issues.some((i) => i.field === "agent.avgCallMinutes" && /número/.test(i.message)));
  const t = base();
  t.agent.bookingRate = 0.7;
  t.agent.transferRate = 0.4;
  assert.ok(parseScenario(JSON.stringify(t)).issues.some((i) => /no puede pasar de 1/.test(i.message)));
  const u = base();
  u.agent.fixedMonthly = -1;
  assert.ok(parseScenario(JSON.stringify(u)).issues.some((i) => i.field === "agent.fixedMonthly"));
});

test("el informe sale en español e inglés y no pasa de 100 columnas", () => {
  for (const f of ["escenario-citas.json", "escenario-muchas-transferencias.json"]) {
    const s = load(f);
    for (const lang of ["es", "en"] as const) {
      const text = formatResult(s, calculate(s), sensitivity(s), lang);
      for (const l of text.split("\n")) assert.ok(l.length <= 100, l);
    }
  }
  const s = load("escenario-citas.json");
  assert.match(formatResult(s, calculate(s), sensitivity(s), "es"), /CONVIENE/);
  assert.match(formatResult(s, calculate(s), sensitivity(s), "en"), /PAYS OFF/);
  const bad = load("escenario-muchas-transferencias.json");
  assert.match(formatResult(bad, calculate(bad), sensitivity(bad), "en"), /DOES NOT PAY OFF/);
});
