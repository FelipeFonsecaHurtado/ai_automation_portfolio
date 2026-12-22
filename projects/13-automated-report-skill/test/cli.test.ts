import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compareTokens } from "../src/tokens.ts";
import { demoDb } from "./helpers.ts";

const run = (script: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", new URL(`../scripts/${script}`, import.meta.url).pathname, ...args], {
    encoding: "utf8",
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

const dir = mkdtempSync(join(tmpdir(), "reporte-cli-"));
const db = join(dir, "llamadas.db");

test("seed crea la base y se niega a pisarla sin --force", () => {
  const a = run("seed.ts", db);
  assert.equal(a.code, 0);
  assert.match(a.out, /4495 llamadas inventadas/);
  const b = run("seed.ts", db);
  assert.equal(b.code, 2);
  assert.match(b.err, /--force/);
  assert.equal(run("seed.ts", db, "--force").code, 0);
  assert.equal(run("seed.ts").code, 2);
});

test("report: código 0 con datos ok y con avisos, código 1 con datos no confiables, 2 si el uso es incorrecto", () => {
  assert.equal(run("report.ts", db, "2026-12-18").code, 0);
  assert.equal(run("report.ts", db, "2026-12-17").code, 0);
  const bad = run("report.ts", db, "2026-12-19");
  assert.equal(bad.code, 1);
  assert.match(bad.out, /no confiable/);
  assert.equal(run("report.ts", db, "no-es-fecha").code, 2);
  assert.equal(run("report.ts", join(dir, "no-existe.db"), "2026-12-18").code, 2);
  assert.equal(run("report.ts").code, 2);
});

test("report acepta «ayer» con --hoy, y escribe JSON válido con --json", () => {
  const r = run("report.ts", db, "ayer", "es", "--json", "--hoy", "2026-12-19");
  assert.equal(r.code, 0);
  const json = JSON.parse(r.out);
  assert.equal(json.date, "2026-12-18");
  assert.equal(json.dataStatus, "ok");
  assert.equal(run("report.ts", db, "yesterday", "en", "--hoy", "2026-12-20").code, 1);
});

test("report en inglés usa los títulos en inglés", () => {
  assert.match(run("report.ts", db, "2026-12-18", "en").out, /# Daily call report · Friday 2026-12-18/);
});

test("verify: 0 con el resumen bueno, 1 con cifras inventadas, 2 si falta algo", () => {
  const ex = (f: string): string => new URL(`../examples/${f}`, import.meta.url).pathname;
  assert.equal(run("verify.ts", ex("informe-2026-12-18.json"), ex("resumen-bueno.es.md")).code, 0);
  const bad = run("verify.ts", ex("informe-2026-12-18.json"), ex("resumen-cifra-inventada.es.md"));
  assert.equal(bad.code, 1);
  assert.match(bad.out, /línea 4: «31,5»/);
  assert.match(run("verify.ts", ex("informe-2026-12-18.json"), ex("resumen-cifra-inventada.en.md"), "en").out, /FAILED/);
  assert.equal(run("verify.ts").code, 2);
  const notJson = join(dir, "x.json");
  writeFileSync(notJson, "no es json");
  assert.equal(run("verify.ts", notJson, ex("resumen-bueno.es.md")).code, 2);
});

test("los ejemplos de examples/ están al día con el código", () => {
  const r = run("examples.ts", "--check");
  assert.equal(r.code, 0, r.err);
});

test("tokens: el reporte ocupa mucho menos que las llamadas en bruto", () => {
  const c = compareTokens(demoDb(), "2026-12-18");
  assert.equal(c.rawRows, 868);
  assert.ok(c.ratio > 20, String(c.ratio));
  assert.ok(c.reportTokens < 400);
  assert.match(run("tokens.ts", db, "2026-12-18").out, /Estimación gruesa/);
});
