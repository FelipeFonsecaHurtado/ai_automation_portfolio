// Uso: node scripts/plan.ts <escenario.json> [es|en]
// Calcula cuántas personas hacen falta por franja horaria (Erlang C). Código 2 si el escenario tiene errores.
import { readFileSync } from "node:fs";
import { parseScenario } from "../src/scenario.ts";
import { formatPlan } from "../src/report.ts";
import { plan } from "../src/staffing.ts";
import type { Lang } from "../src/types.ts";

const [file, langArg] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/plan.ts <escenario.json> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const { scenario, issues } = parseScenario(readFileSync(file, "utf8"));
if (!scenario) {
  for (const i of issues) console.error(`${i.field}: ${i.message}`);
  process.exit(2);
}
console.log(formatPlan(scenario, plan(scenario), lang));
