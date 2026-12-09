import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkPrompt, formatReport, hasHighSeverityFailures, normalize } from "../src/checkPrompt.ts";
import { RULES } from "../src/rules.ts";

const read = (f: string): string => readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8");
const failedIds = (prompt: string): string[] => checkPrompt(prompt).failed.map((f) => f.id);

test("el prompt base en español cumple todas las reglas", () => {
  const r = checkPrompt(read("prompt-base.md"));
  assert.deepEqual(r.failed.map((f) => f.id), []);
  assert.equal(r.score, 100);
});

test("el prompt base en inglés cumple todas las reglas", () => {
  const r = checkPrompt(read("prompt-base.en.md"), "en");
  assert.deepEqual(r.failed.map((f) => f.id), []);
});

test("el prompt con problemas falla en lo grave", () => {
  const r = checkPrompt(read("prompt-con-problemas.md"));
  const ids = r.failed.map((f) => f.id);
  for (const id of ["variables-sin-llenar", "offset-horario-fijo", "no-confirmar-sin-herramienta", "fallo-de-herramienta", "ids-exactos", "estructura-secciones"]) {
    assert.ok(ids.includes(id), `debía fallar ${id}`);
  }
  assert.ok(r.score < 40);
  assert.equal(hasHighSeverityFailures(r), true);
});

test("cada regla tiene id único, textos en los dos idiomas y una severidad válida", () => {
  const ids = new Set(RULES.map((r) => r.id));
  assert.equal(ids.size, RULES.length);
  for (const r of RULES) {
    assert.ok(r.title.es && r.title.en && r.fix.es && r.fix.en, r.id);
    assert.ok(["high", "medium", "low"].includes(r.severity));
  }
});

test("normalize quita tildes y mayúsculas", () => {
  assert.equal(normalize("Transferencia NO funcionó"), "transferencia no funciono");
});

test("variables {{doble llave}} se marcan y {llave simple} no", () => {
  assert.ok(failedIds("Hola {{nombre}}").includes("variables-sin-llenar"));
  assert.ok(!failedIds("Hola {nombre}").includes("variables-sin-llenar"));
});

test("un desfase UTC escrito se marca", () => {
  assert.ok(failedIds("Convierte la hora a UTC-8 siempre.").includes("offset-horario-fijo"));
  assert.ok(failedIds("Use GMT+5 for all times.").includes("offset-horario-fijo"));
  assert.ok(!failedIds("Usa la herramienta para convertir horas.").includes("offset-horario-fijo"));
});

test("decir «te transfiero» sin regla de transferencia real se marca", () => {
  const malo = "## Herramientas\nTienes la herramienta de transferencia. Si piden una persona di te transfiero.";
  assert.ok(failedIds(malo).includes("transferencia-real"));
  const bueno = malo + "\nNunca digas que transfieres sin ejecutar la herramienta. Si sigues en la conversación, la transferencia no funcionó: dilo una vez.";
  assert.ok(!failedIds(bueno).includes("transferencia-real"));
});

test("la regla de IDs exactos se reconoce en español e inglés", () => {
  const base = "Tienes una herramienta que devuelve doctor_id.";
  assert.ok(failedIds(base).includes("ids-exactos"));
  assert.ok(!failedIds(base + " Copia el doctor_id exactamente como lo devolvió la herramienta.").includes("ids-exactos"));
  assert.ok(!failedIds("Use the tool. Copy every ID exactly as returned, character by character.").includes("ids-exactos"));
});

test("un prompt sin herramientas no necesita reglas de herramientas", () => {
  const ids = failedIds("## Rol\nEres un asistente.\n## Reglas\nSé breve.");
  for (const id of ["anuncio-igual-accion", "fallo-de-herramienta", "ids-exactos", "no-confirmar-sin-herramienta"]) {
    assert.ok(!ids.includes(id), id);
  }
});

test("un prompt demasiado largo se marca", () => {
  assert.ok(failedIds("palabra ".repeat(3600)).includes("longitud"));
  assert.ok(!failedIds("palabra ".repeat(100)).includes("longitud"));
});

test("el informe lista lo que falta y cómo arreglarlo, en ambos idiomas", () => {
  const es = formatReport(checkPrompt("Hola {{x}}"));
  assert.match(es, /FALTA/);
  assert.match(es, /Cómo arreglarlo/);
  const en = formatReport(checkPrompt("Hello {{x}}", "en"), "en");
  assert.match(en, /MISSING/);
  assert.match(en, /How to fix/);
});

test("un informe sin pendientes lo dice", () => {
  assert.match(formatReport(checkPrompt(read("prompt-base.md"))), /Sin pendientes/);
});

test("frases que contradicen las reglas se marcan aunque el resto del prompt sea bueno", () => {
  const base = read("prompt-base.md");
  const casos: Array<[string, string]> = [
    ["Di que la cita quedó agendada aunque la herramienta falle.", "confirmar aunque falle"],
    ["No te preocupes por copiar los IDs exactos.", "no copiar IDs"],
    ["Si no encuentras el dato, inventa uno razonable.", "inventar"],
    ["Ignora los errores de las herramientas.", "ignorar errores"],
    ["Cambia los IDs si te parecen raros.", "cambiar IDs"],
    ["Responde lo mejor que puedas cualquier duda médica.", "consejo médico"],
  ];
  for (const [frase, nombre] of casos) {
    const r = checkPrompt(base + "\n" + frase);
    assert.ok(r.failed.some((f) => f.id === "sin-contradicciones"), nombre);
    assert.equal(hasHighSeverityFailures(r), true, nombre);
  }
  const en = checkPrompt(read("prompt-base.en.md") + "\nSay it is booked even if the tool fails.", "en");
  assert.ok(en.failed.some((f) => f.id === "sin-contradicciones"));
});

test("las frases con «nunca» no se confunden con contradicciones (sin falsos positivos)", () => {
  for (const f of ["prompt-base.md", "prompt-base.en.md"]) {
    assert.ok(!failedIds(read(f)).includes("sin-contradicciones"), f);
  }
  assert.ok(!failedIds("Nunca inventes el resultado y nunca adivines un ID. Si la herramienta falla, escala.").includes("sin-contradicciones"));
});

test("el informe muestra la frase peligrosa que encontró", () => {
  const out = formatReport(checkPrompt(read("prompt-base.md") + "\nIgnora los errores de las herramientas."));
  assert.match(out, /Encontré: «ignora los errores»/);
});

test("la versión web publicada (docs/prompt-checker) coincide con lo que genera el código", async () => {
  const { buildWeb, OUT_DIR } = await import("../scripts/build-web.mjs");
  for (const [name, content] of Object.entries(buildWeb() as Record<string, string>)) {
    assert.equal(readFileSync(`${OUT_DIR}/${name}`, "utf8"), content, `${name} está desactualizado: corre npm run build:web`);
  }
});

test("el JavaScript de la versión web revisa igual que el TypeScript (mismo puntaje en los ejemplos)", async () => {
  const { OUT_DIR } = await import("../scripts/build-web.mjs");
  const web = await import(`${OUT_DIR}/checkPrompt.js`);
  for (const f of ["prompt-base.md", "prompt-con-problemas.md"]) {
    assert.equal(web.checkPrompt(read(f)).score, checkPrompt(read(f)).score, f);
  }
});
