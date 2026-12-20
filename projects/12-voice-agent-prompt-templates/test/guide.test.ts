import { test } from "node:test";
import assert from "node:assert/strict";
import { SECTIONS, checkStructure, formatStructure, sectionBody, sectionHeadings } from "../src/guide.ts";

const es = SECTIONS.map((s) => `## ${s.title.es}\ncontenido de ${s.id}`).join("\n\n");
const en = SECTIONS.map((s) => `## ${s.title.en}\ncontent of ${s.id}`).join("\n\n");

test("la guía tiene 13 secciones con título y motivo en los dos idiomas", () => {
  assert.equal(SECTIONS.length, 13);
  for (const s of SECTIONS) {
    assert.ok(s.title.es && s.title.en && s.why.es.length > 20 && s.why.en.length > 20, s.id);
  }
  assert.equal(new Set(SECTIONS.map((s) => s.id)).size, 13);
});

test("un prompt con las 13 secciones en orden pasa, en español y en inglés", () => {
  for (const text of [es, en]) {
    const r = checkStructure(text);
    assert.equal(r.found, 13);
    assert.deepEqual([r.missing.length, r.outOfOrder.length], [0, 0]);
  }
});

test("detecta una sección que falta y dice cuál", () => {
  const sin = es.replace(/## Seguridad y escalamiento\ncontenido de [a-z-]+/, "");
  const r = checkStructure(sin);
  assert.equal(r.found, 12);
  assert.deepEqual(r.missing.map((s) => s.title.es), ["Seguridad y escalamiento"]);
  assert.match(formatStructure(r, "es"), /FALTA · Seguridad y escalamiento/);
  assert.match(formatStructure(r, "en"), /MISSING · Safety & Escalation/);
});

test("detecta una sección fuera de orden", () => {
  const parts = es.split("\n\n");
  [parts[0], parts[1]] = [parts[1] as string, parts[0] as string];
  const r = checkStructure(parts.join("\n\n"));
  assert.ok(r.outOfOrder.length >= 1);
  assert.match(formatStructure(r, "es"), /FUERA DE ORDEN/);
});

test("solo cuentan los títulos de nivel 2, no los de nivel 3 ni el texto", () => {
  const text = "### Rol y objetivo\nRol y objetivo en el texto\n";
  assert.equal(sectionHeadings(text).length, 0);
  assert.equal(checkStructure(text).found, 0);
});

test("sectionBody devuelve el contenido de una sección", () => {
  assert.match(sectionBody(es, "herramientas"), /contenido de herramientas/);
  assert.throws(() => sectionBody(es, "no-existe"), /desconocida/);
});
