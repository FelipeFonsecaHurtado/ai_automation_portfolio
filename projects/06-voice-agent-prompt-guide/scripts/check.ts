// Uso: node scripts/check.ts <prompt.md> [es|en]
// Revisa un prompt de agente de voz y lista lo que le falta. Código 1 si falta algo grave.
import { readFileSync } from "node:fs";
import { checkPrompt, formatReport, hasHighSeverityFailures } from "../src/checkPrompt.ts";
import type { Lang } from "../src/types.ts";

const [file, langArg] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/check.ts <prompt.md> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const report = checkPrompt(readFileSync(file, "utf8"), lang);
console.log(formatReport(report, lang));
process.exit(hasHighSeverityFailures(report) ? 1 : 0);
