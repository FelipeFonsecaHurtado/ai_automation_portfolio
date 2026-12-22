import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport } from "../src/report.ts";
import { renderReport } from "../src/render.ts";
import { demoDb } from "./helpers.ts";

const headings = (md: string): string[] => md.split("\n").filter((l) => l.startsWith("## "));

test("el reporte tiene siempre las mismas secciones, con datos buenos, con avisos o sin datos", () => {
  const db = demoDb();
  for (const date of ["2026-12-18", "2026-12-17", "2026-12-19"]) {
    assert.equal(headings(renderReport(buildReport(db, date, "es"), "es")).length, 5, date);
    assert.equal(headings(renderReport(buildReport(db, date, "en"), "en")).length, 5, date);
  }
  assert.deepEqual(headings(renderReport(buildReport(db, "2026-12-18", "es"), "es")), [
    "## Estado de los datos",
    "## Resumen del día",
    "## Comparación con los mismos días de la semana",
    "## Por cola",
    "## Hora pico",
  ]);
});

test("el formato no cambia de un día a otro: mismos títulos y mismas filas de tabla", () => {
  const db = demoDb();
  const rows = (date: string): string[] =>
    renderReport(buildReport(db, date, "es"), "es")
      .split("\n")
      .filter((l) => l.startsWith("| ") && !/^\| \d/.test(l))
      .map((l) => l.split("|")[1]?.trim() ?? "")
      .filter((c) => !/^(soporte|ventas)$/.test(c));
  assert.deepEqual(rows("2026-12-18"), rows("2026-12-11"));
});

test("español con coma decimal y «%» separado; inglés con punto y «%» pegado", () => {
  const db = demoDb();
  const es = renderReport(buildReport(db, "2026-12-18", "es"), "es");
  const en = renderReport(buildReport(db, "2026-12-18", "en"), "en");
  assert.match(es, /\| Abandono \| 3,7 % \|/);
  assert.match(en, /\| Abandonment \| 3\.7% \|/);
  assert.match(es, /\+2,4 pp/);
  assert.match(en, /\+2\.4 pp/);
});

test("sin datos confiables no aparece ninguna tabla ni cifra del día", () => {
  const md = renderReport(buildReport(demoDb(), "2026-12-19", "es"), "es");
  assert.match(md, /no confiable/);
  assert.match(md, /ERROR/);
  assert.equal(md.includes("| Llamadas"), false);
  assert.equal((md.match(/No disponible/g) ?? []).length, 4);
});

test("con avisos, los avisos van primero y las cifras se siguen mostrando", () => {
  const md = renderReport(buildReport(demoDb(), "2026-12-17", "es"), "es");
  assert.ok(md.indexOf("Aviso:") < md.indexOf("## Resumen del día"));
  assert.match(md, /con advertencias/);
  assert.match(md, /\| Llamadas \| 39 \|/);
});

test("el reporte de un día sin diferencia porcentual posible muestra n/d", () => {
  const r = buildReport(demoDb(), "2026-12-18", "es");
  if (r.vsBaseline) r.vsBaseline.salesPct = null;
  assert.match(renderReport(r, "es"), /n\/d/);
});
