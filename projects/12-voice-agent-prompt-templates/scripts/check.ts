// Uso: node scripts/check.ts <archivo.md | carpeta> [es|en] [--strict]
// Revisa un prompt de agente de voz contra tres cosas:
//   1. la guía de las 13 secciones indispensables (faltan / fuera de orden),
//   2. marcas «CAMBIA AQUÍ» sin reemplazar y variables {x} sin declarar (si es un ejemplo o tu prompt ya lleno),
//   3. las 20 reglas del verificador del proyecto 06.
// Código 1 si falta una sección, queda una marca, o hay un fallo grave. Con --strict, un dato
// que parezca real (correo, teléfono, URL) también falla; sin --strict solo avisa, porque en
// TU prompt los datos reales son lo normal.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkPrompt, formatReport, hasHighSeverityFailures } from "../../06-voice-agent-prompt-guide/src/checkPrompt.ts";
import { checkStructure, formatStructure } from "../src/guide.ts";
import { lintExample, lintTemplate } from "../src/lint.ts";
import type { Lang } from "../src/types.ts";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const rest = args.filter((a) => !a.startsWith("--"));
const target = rest[0];
const forced = rest[1] === "en" || rest[1] === "es" ? (rest[1] as Lang) : undefined;
if (!target || !existsSync(target)) {
  console.error("Uso: node scripts/check.ts <archivo.md | carpeta> [es|en] [--strict]");
  process.exit(2);
}

function files(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((f) => files(join(path, f)))
    .filter((f) => f.endsWith(".md"));
}

const langOf = (file: string, text: string): Lang =>
  forced ?? (/[\\/]en[\\/]/.test(file) ? "en" : /[\\/]es[\\/]/.test(file) ? "es" : /^## (Role|Critical Rules)/m.test(text) ? "en" : "es");

let failed = 0;
const list = files(target);
for (const file of list) {
  const text = readFileSync(file, "utf8");
  const lang = langOf(file, text);
  const isTemplate = /✏️/.test(text);
  const structure = checkStructure(text);
  const issues = isTemplate ? lintTemplate(text, lang) : lintExample(text, lang);
  const blocking = issues.filter((i) => strict || i.kind !== "dato-real");
  const report = checkPrompt(text, lang);
  const bad = structure.missing.length > 0 || structure.outOfOrder.length > 0 || blocking.length > 0 || hasHighSeverityFailures(report);
  if (bad) failed++;
  const kind = isTemplate ? (lang === "es" ? "plantilla" : "template") : lang === "es" ? "ejemplo/prompt lleno" : "example/filled prompt";
  console.log(`\n=== ${file} · ${kind} · ${bad ? "REVISAR" : "OK"} ===`);
  console.log(formatStructure(structure, lang));
  for (const i of issues) console.log(`${blocking.includes(i) ? "✗" : "!"} ${i.message}`);
  if (list.length === 1 || bad) console.log("\n" + formatReport(report, lang));
  else console.log(lang === "en" ? `Project 06 checker: ${report.score}/100, no serious failures.` : `Verificador del proyecto 06: ${report.score}/100 sin fallos graves.`);
}
if (list.length > 1) console.log(`\n${list.length - failed}/${list.length} archivos sin problemas.`);
process.exit(failed > 0 ? 1 : 0);
