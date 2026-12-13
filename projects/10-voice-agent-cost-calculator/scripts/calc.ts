// Uso: node scripts/calc.ts <escenario.json> [es|en] [--llamadas <llamadas.csv>]
// Calcula el costo de un agente de voz frente a un equipo humano.
// Con --llamadas (o --calls) reemplaza las tasas del escenario por las medidas en un CSV de llamadas
// (el mismo formato que usa el proyecto 07). Código 2 si el escenario o el CSV tienen errores.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { applyMeasured, measureCalls } from "../src/fromCalls.ts";
import { calculate, sensitivity } from "../src/model.ts";
import { formatMeasured, formatResult } from "../src/report.ts";
import { parseScenario } from "../src/scenario.ts";
import type { Lang } from "../src/types.ts";

const args = process.argv.slice(2);
let callsFile: string | undefined;
const flag = args.findIndex((a) => a === "--llamadas" || a === "--calls");
if (flag !== -1) {
  callsFile = args[flag + 1];
  args.splice(flag, callsFile === undefined ? 1 : 2);
  if (!callsFile) {
    console.error("Falta el archivo después de --llamadas");
    process.exit(2);
  }
}
const [file, langArg] = args;
if (!file) {
  console.error("Uso: node scripts/calc.ts <escenario.json> [es|en] [--llamadas <llamadas.csv>]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const { scenario, issues } = parseScenario(readFileSync(file, "utf8"));
if (!scenario) {
  for (const i of issues) console.error(`${i.field}: ${i.message}`);
  process.exit(2);
}

let used = scenario;
const parts: string[] = [];
if (callsFile) {
  const { measured, issues: callIssues } = measureCalls(readFileSync(callsFile, "utf8"));
  if (!measured) {
    for (const i of callIssues) console.error(`${callsFile}, línea ${i.line}: ${i.message}`);
    process.exit(2);
  }
  parts.push(formatMeasured(scenario, measured, basename(callsFile), callIssues.length, lang));
  used = applyMeasured(scenario, measured);
}
parts.push(formatResult(used, calculate(used), sensitivity(used), lang));
console.log(parts.join("\n\n"));
