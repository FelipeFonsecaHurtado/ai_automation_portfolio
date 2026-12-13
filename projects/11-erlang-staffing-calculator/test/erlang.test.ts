import { test } from "node:test";
import assert from "node:assert/strict";
import { averageWait, erlangB, occupancy, requiredAgents, serviceLevel, waitProbability } from "../src/erlang.ts";

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

// Los valores de referencia salen de una implementación independiente en Python, con la fórmula directa
// (potencias y factoriales, sin la recurrencia de Erlang B). Objetivo 80 % en 20 s, ocupación máxima 85 %.
const REFERENCE = [
  { a: 3.3, aht: 300, n: 6, sl: 0.880766, pw: 0.142749, asa: 15.8611 },
  { a: 10, aht: 240, n: 14, sl: 0.875229, pw: 0.174132, asa: 10.4479 },
  { a: 6, aht: 300, n: 9, sl: 0.839544, pw: 0.195981, asa: 19.5981 },
  { a: 25, aht: 200, n: 30, sl: 0.848432, pw: 0.249893, asa: 9.9957 },
  { a: 1.65, aht: 300, n: 4, sl: 0.914968, pw: 0.099454, asa: 12.6962 },
];

test("Erlang B por recurrencia coincide con la fórmula directa", () => {
  const a = 10;
  const n = 12;
  const direct = (a ** n / fact(n)) / Array.from({ length: n + 1 }, (_, k) => a ** k / fact(k)).reduce((x, y) => x + y, 0);
  near(erlangB(a, n), direct, 1e-12);
});

test("probabilidad de espera: 10 erlangs con 12 y con 11 personas", () => {
  near(waitProbability(10, 12), 0.449388);
  near(waitProbability(10, 11), 0.682118);
  near(serviceLevel(10, 12, 240, 20), 0.619601);
});

for (const r of REFERENCE) {
  test(`${r.a} erlangs, TMO ${r.aht} s: ${r.n} personas, nivel de servicio, probabilidad y espera media`, () => {
    const n = requiredAgents(r.a, r.aht, { target: 0.8, seconds: 20 }, 0.85);
    assert.equal(n, r.n);
    near(serviceLevel(r.a, n, r.aht, 20), r.sl);
    near(waitProbability(r.a, n), r.pw);
    near(averageWait(r.a, n, r.aht), r.asa, 1e-3);
  });
}

test("con una persona menos no se cumple el objetivo; con la calculada sí", () => {
  for (const r of REFERENCE) {
    assert.ok(serviceLevel(r.a, r.n, r.aht, 20) >= 0.8);
    const fewer = r.n - 1;
    const meets = serviceLevel(r.a, fewer, r.aht, 20) >= 0.8 && occupancy(r.a, fewer) <= 0.85;
    assert.equal(meets, false, `${r.a} erlangs con ${fewer} personas no debería cumplir`);
  }
});

test("casos límite: sin carga, carga que no cabe y tope de ocupación", () => {
  assert.equal(waitProbability(0, 5), 0);
  assert.equal(requiredAgents(0, 300, { target: 0.8, seconds: 20 }, 0.85), 0);
  assert.equal(waitProbability(10, 10), 1); // la carga no cabe
  assert.equal(serviceLevel(10, 9, 300, 20), 0);
  assert.equal(averageWait(10, 10, 300), Infinity);
  assert.equal(serviceLevel(0, 3, 300, 20), 1);
  // Un objetivo muy flojo se cumple con pocas personas, pero la ocupación manda: 10 / 0,85 = 11,76 → 12.
  assert.equal(requiredAgents(10, 300, { target: 0.1, seconds: 300 }, 0.85), 12);
});

test("más personas nunca empeoran el servicio", () => {
  let lastSl = -1;
  let lastPw = 2;
  for (let n = 21; n <= 40; n++) {
    const sl = serviceLevel(20, n, 300, 20);
    const pw = waitProbability(20, n);
    assert.ok(sl >= lastSl && pw <= lastPw, `no mejora en ${n}`);
    lastSl = sl;
    lastPw = pw;
  }
});

test("con cargas grandes no se desborda", () => {
  const pw = waitProbability(500, 520);
  assert.ok(Number.isFinite(pw) && pw > 0 && pw < 1);
  const n = requiredAgents(500, 300, { target: 0.8, seconds: 20 }, 0.9);
  assert.ok(n > 500 && n < 600, String(n));
});

test("el caso del documento «cómo contrastar»: 75 llamadas en 30 minutos, TMO 240 s, 12 personas", () => {
  const erlangs = (75 * 240) / (30 * 60);
  near(erlangs, 10);
  near(waitProbability(erlangs, 12), 0.449388);
  near(serviceLevel(erlangs, 12, 240, 20), 0.619601);
  near(waitProbability(erlangs, 11), 0.682118);
});
