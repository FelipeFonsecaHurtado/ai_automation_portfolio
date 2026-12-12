// Uso: node scripts/calc.ts <escenario.json> [es|en]
// Calcula el costo de un agente de voz frente a un equipo humano. Código 2 si el escenario tiene errores.
import { readFileSync } from "node:fs";
import { calculate, sensitivity } from "../src/model.ts";
import { formatResult } from "../src/report.ts";
import { parseScenario } from "../src/scenario.ts";
import type { Lang } from "../src/types.ts";

const [file, langArg] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/calc.ts <escenario.json> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const { scenario, issues } = parseScenario(readFileSync(file, "utf8"));
if (!scenario) {
  for (const i of issues) console.error(`${i.field}: ${i.message}`);
  process.exit(2);
}
console.log(formatResult(scenario, calculate(scenario), sensitivity(scenario), lang));
