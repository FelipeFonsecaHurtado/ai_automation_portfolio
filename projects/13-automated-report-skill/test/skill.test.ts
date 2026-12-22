import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string): string => readFileSync(new URL(`../skill/${p}/SKILL.md`, import.meta.url), "utf8");
const skills = [
  { dir: "reporte-diario", fixed: ["**Titular:**", "**Lo importante:**", "**Para vigilar:**", "**Estado de los datos:**"], lang: "es" },
  { dir: "daily-report", fixed: ["**Headline:**", "**What matters:**", "**To watch:**", "**Data status:**"], lang: "en" },
];

for (const s of skills) {
  const md = read(s.dir);

  test(`${s.dir}: tiene nombre y descripción en el encabezado, y el nombre coincide con la carpeta`, () => {
    const m = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(md);
    assert.ok(m, "falta el encabezado");
    assert.equal(m[1], s.dir);
    assert.ok((m[2] ?? "").length > 40 && (m[2] ?? "").length <= 1024);
  });

  test(`${s.dir}: define el formato fijo completo`, () => {
    for (const piece of s.fixed) assert.ok(md.includes(piece), `falta ${piece}`);
  });

  test(`${s.dir}: obliga a revisar el estado de los datos antes de escribir y a verificar las cifras después`, () => {
    for (const piece of ["dataStatus", "unreliable", "with-warnings", "verify.ts", "informe.json", "vsBaseline"]) {
      assert.ok(md.includes(piece), `falta ${piece}`);
    }
  });

  test(`${s.dir}: los comandos que menciona existen en el proyecto`, () => {
    for (const script of ["scripts/report.ts", "scripts/verify.ts"]) {
      assert.ok(md.includes(script));
      readFileSync(new URL(`../${script}`, import.meta.url)); // lanza si no existe
    }
    for (const ex of md.match(/examples\/[\w.-]+/g) ?? []) readFileSync(new URL(`../${ex}`, import.meta.url));
  });
}

test("las dos skills tienen la misma estructura", () => {
  const sections = (md: string): number => md.split("\n").filter((l) => l.startsWith("## ")).length;
  assert.equal(sections(read("reporte-diario")), sections(read("daily-report")));
});

test("las skills prohíben calcular e inventar causas", () => {
  assert.match(read("reporte-diario"), /No inventes causas/);
  assert.match(read("reporte-diario"), /No sumes, restas ni calcules/);
  assert.match(read("daily-report"), /Do not invent causes/);
  assert.match(read("daily-report"), /Do not add, subtract/);
});
