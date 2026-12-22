import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allowedNumbers, verifyNarrative } from "../src/verify.ts";

const read = (f: string): string => readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8");
const report = JSON.parse(read("informe-2026-12-18.json")) as unknown;

test("los resúmenes buenos del ejemplo pasan, en español y en inglés", () => {
  for (const f of ["resumen-bueno.es.md", "resumen-bueno.en.md"]) {
    const r = verifyNarrative(read(f), report);
    assert.equal(r.ok, true, `${f}: ${JSON.stringify(r.unmatched)}`);
    assert.equal(r.checked, 15);
  }
});

test("los resúmenes con cifra inventada fallan y señalan la cifra y la línea", () => {
  const es = verifyNarrative(read("resumen-cifra-inventada.es.md"), report);
  assert.equal(es.ok, false);
  assert.deepEqual(es.unmatched, [
    { value: "31,5", line: 4 },
    { value: "12", line: 5 },
  ]);
  const en = verifyNarrative(read("resumen-cifra-inventada.en.md"), report);
  assert.deepEqual(en.unmatched.map((u) => u.value), ["31.5", "12"]);
});

test("el redondeo se acepta si coincide con el reporte, no si se aleja", () => {
  const r = { x: 12.4, y: 187 };
  assert.equal(verifyNarrative("12,4 %", r).ok, true);
  assert.equal(verifyNarrative("12 %", r).ok, true); // 12,4 redondeado a entero
  assert.equal(verifyNarrative("12,5 %", r).ok, false); // más precisión de la que tiene el reporte
  assert.equal(verifyNarrative("13 %", r).ok, false);
  assert.equal(verifyNarrative("187", r).ok, true);
  assert.equal(verifyNarrative("188", r).ok, false);
});

test("las diferencias negativas se comparan sin el signo", () => {
  assert.equal(verifyNarrative("bajó un 6,8 %", { d: -6.8 }).ok, true);
  assert.equal(verifyNarrative("-6,8 %", { d: -6.8 }).ok, true);
});

test("se ignoran las fechas, las horas y los números de lista", () => {
  const r = verifyNarrative("1. El 2026-12-18 a las 11:00 hubo 164 llamadas.\n2) Y a las 9:30 también.", { calls: 164 });
  assert.equal(r.ok, true);
  assert.equal(r.checked, 1);
});

test("también valen los números escritos en los textos del reporte (los avisos)", () => {
  const rep = { issues: [{ message: "Hubo 39 llamadas y lo habitual es 185,5", detail: {} }] };
  assert.equal(verifyNarrative("Hubo 39 llamadas frente a 185,5", rep).ok, true);
  assert.ok(allowedNumbers(rep).includes(185.5));
});

test("las fechas y horas del reporte no autorizan números sueltos", () => {
  const rep = { date: "2026-12-18", peakHour: { hour: "11:00" }, calls: 164 };
  const allowed = allowedNumbers(rep);
  assert.ok(!allowed.includes(2026));
  assert.ok(!allowed.includes(12));
  assert.ok(!allowed.includes(11));
  assert.equal(verifyNarrative("hubo 12 llamadas", rep).ok, false);
});

test("un texto sin números pasa con cero comprobados", () => {
  const r = verifyNarrative("Todo normal.", report);
  assert.deepEqual({ ok: r.ok, checked: r.checked }, { ok: true, checked: 0 });
});

test("límite conocido: una causa inventada sin números no se detecta", () => {
  const r = verifyNarrative("Las ventas cayeron por la promoción de esa mañana.", report);
  assert.equal(r.ok, true);
});

test("límite conocido: un número inventado que casualmente coincide con otro del reporte pasa", () => {
  // 21 es la cifra de ventas, pero aquí se usa para hablar de otra cosa
  assert.equal(verifyNarrative("Hubo 21 reclamos por la lentitud.", report).ok, true);
});
