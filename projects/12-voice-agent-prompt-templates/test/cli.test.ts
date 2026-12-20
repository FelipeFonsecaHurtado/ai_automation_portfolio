import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const run = (...args: string[]) => spawnSync("node", ["scripts/check.ts", ...args], { cwd: root, encoding: "utf8" });
const example = readFileSync(join(root, "prompts/ventas/es/ejemplo.md"), "utf8");

test("el CLI sale con 0 sobre la carpeta de prompts (modo estricto)", () => {
  const r = run("prompts", "--strict");
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /20\/20 archivos sin problemas/);
});

test("el CLI sale con 1 si a tu prompt le falta una sección y dice cuál", () => {
  const dir = mkdtempSync(join(tmpdir(), "pt-"));
  const f = join(dir, "mi.md");
  writeFileSync(f, example.replace(/## Audio poco claro e interrupciones[\s\S]*?(?=## Reglas\n)/, ""));
  const r = run(f, "es");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FALTA · Audio poco claro e interrupciones/);
});

test("el CLI sale con 1 si queda una marca CAMBIA AQUÍ sin reemplazar", () => {
  const dir = mkdtempSync(join(tmpdir(), "pt-"));
  const f = join(dir, "mi.md");
  writeFileSync(f, example.replace("Laura", "[CAMBIA AQUÍ: nombre del agente]"));
  const r = run(f, "es");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /marca sin reemplazar/);
});

test("sin --strict, un dato que parece real solo avisa; con --strict falla", () => {
  const dir = mkdtempSync(join(tmpdir(), "pt-"));
  const f = join(dir, "mi.md");
  writeFileSync(f, example.replace("sip:asesores@example.com", "sip:asesores@miempresa.com"));
  assert.equal(run(f, "es").status, 0);
  assert.equal(run(f, "es", "--strict").status, 1);
});

test("el CLI sale con 2 si el archivo no existe", () => {
  assert.equal(run("no-existe.md").status, 2);
});
