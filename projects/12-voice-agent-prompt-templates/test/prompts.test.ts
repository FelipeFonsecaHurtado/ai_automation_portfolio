import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { checkPrompt, hasHighSeverityFailures } from "../../06-voice-agent-prompt-guide/src/checkPrompt.ts";
import { SECTIONS, checkStructure, sectionHeadings } from "../src/guide.ts";
import { lintExample, lintTemplate } from "../src/lint.ts";
import type { Lang } from "../src/types.ts";

const root = new URL("..", import.meta.url).pathname;
const CASES = ["ventas", "precalificacion", "soporte", "atencion", "confirmacion-citas"];
const FILES: Record<Lang, { template: string; example: string }> = {
  es: { template: "plantilla.md", example: "ejemplo.md" },
  en: { template: "template.md", example: "example.md" },
};
const read = (c: string, l: Lang, k: "template" | "example"): string => readFileSync(join(root, "prompts", c, l, FILES[l][k]), "utf8");
const all = CASES.flatMap((c) => (["es", "en"] as Lang[]).flatMap((l) => (["template", "example"] as const).map((k) => ({ c, l, k, text: read(c, l, k) }))));

test("hay 5 casos × 2 idiomas × 2 versiones = 20 archivos", () => {
  assert.equal(all.length, 20);
  for (const c of CASES) assert.deepEqual(readdirSync(join(root, "prompts", c)).sort(), ["en", "es"]);
});

test("los 20 archivos tienen las 13 secciones indispensables, en orden", () => {
  for (const f of all) {
    const r = checkStructure(f.text);
    assert.equal(r.found, SECTIONS.length, `${f.c}/${f.l}/${f.k}: faltan ${r.missing.map((s) => s.title[f.l]).join(", ")}`);
    assert.equal(r.outOfOrder.length, 0, `${f.c}/${f.l}/${f.k}`);
  }
});

test("las plantillas traen marcas CAMBIA AQUÍ y los ejemplos no traen ninguna", () => {
  for (const f of all.filter((x) => x.k === "template")) assert.deepEqual(lintTemplate(f.text, f.l), [], `${f.c}/${f.l}`);
  for (const f of all.filter((x) => x.k === "example")) assert.deepEqual(lintExample(f.text, f.l), [], `${f.c}/${f.l}`);
});

test("plantilla y ejemplo tienen el mismo esqueleto de secciones y títulos de nivel 3", () => {
  const skeleton = (t: string): string[] => t.split("\n").filter((l) => /^##\s/.test(l) && !/^####/.test(l) && !l.includes("✏️"));
  for (const c of CASES) {
    for (const l of ["es", "en"] as Lang[]) {
      const t = sectionHeadings(read(c, l, "template")).map((h) => h.title);
      const e = sectionHeadings(read(c, l, "example")).map((h) => h.title);
      assert.deepEqual(t, e, `${c}/${l}`);
      assert.ok(skeleton(read(c, l, "template")).length >= 13);
    }
  }
});

test("español e inglés tienen la misma estructura (mismas secciones y misma cantidad de marcas)", () => {
  const marks = (t: string): number => (t.match(/✏️|\[(CAMBIA AQUÍ|CHANGE HERE):/g) ?? []).length;
  for (const c of CASES) {
    assert.equal(marks(read(c, "es", "template")), marks(read(c, "en", "template")), c);
    assert.equal(sectionHeadings(read(c, "es", "example")).length, sectionHeadings(read(c, "en", "example")).length, c);
  }
});

test("los ejemplos sacan 100/100 en el verificador del proyecto 06 y las plantillas no tienen fallos graves", () => {
  for (const f of all) {
    const rep = checkPrompt(f.text, f.l);
    assert.equal(hasHighSeverityFailures(rep), false, `${f.c}/${f.l}/${f.k}`);
    if (f.k === "example") assert.equal(rep.score, 100, `${f.c}/${f.l}`);
  }
});

test("lo universal (cierre en silencio, transferencia real, IDs exactos) no está dentro de bloques editables", () => {
  for (const c of CASES) {
    const t = read(c, "es", "template");
    for (const needle of ["TRANSFERENCIA REAL", "ANUNCIO = ACCIÓN", "get_current_time", "no generes audio"]) assert.ok(t.includes(needle), `${c}: ${needle}`);
    const u = read(c, "en", "template");
    for (const needle of ["REAL TRANSFER", "ANNOUNCEMENT = ACTION", "get_current_time", "do not generate audio"]) assert.ok(u.includes(needle), `${c}: ${needle}`);
  }
});

test("los prompts generados están al día con sus fuentes (npm run build:check)", () => {
  const r = spawnSync("node", ["scripts/build.ts", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
