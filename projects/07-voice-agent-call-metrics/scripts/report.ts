// Uso: node scripts/report.ts <llamadas.csv> [es|en]
// Lee un CSV de llamadas y muestra las métricas. Código 1 si hay un aviso grave (sirve en CI o en un cron).
import { readFileSync } from "node:fs";
import { parseCalls } from "../src/csv.ts";
import { computeMetrics, evaluate, hasHighAlerts } from "../src/metrics.ts";
import { formatReport } from "../src/report.ts";
import type { Lang } from "../src/types.ts";

const [file, langArg] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/report.ts <llamadas.csv> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const { rows, errors } = parseCalls(readFileSync(file, "utf8"));
for (const e of errors) console.error(`Línea ${e.line}: ${e.message}`);
if (rows.length === 0) {
  console.error("No hay llamadas válidas para analizar.");
  process.exit(2);
}
const metrics = computeMetrics(rows);
console.log(formatReport(metrics, lang));
process.exit(hasHighAlerts(evaluate(metrics)) ? 1 : 0);
