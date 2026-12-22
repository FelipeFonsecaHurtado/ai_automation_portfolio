// Uso: node scripts/verify.ts <reporte.json> <resumen.md> [es|en]
// Comprueba que cada número del resumen exista en el reporte. Código 1 si hay cifras que no están.
import { readFileSync } from "node:fs";
import { verifyNarrative } from "../src/verify.ts";

const [reportFile, textFile, langArg] = process.argv.slice(2);
const en = langArg === "en";
if (!reportFile || !textFile) {
  console.error("Uso: node scripts/verify.ts <reporte.json> <resumen.md> [es|en]");
  process.exit(2);
}
let report: unknown;
try {
  report = JSON.parse(readFileSync(reportFile, "utf8"));
} catch (e) {
  console.error(`No pude leer ${reportFile} como JSON: ${(e as Error).message}`);
  process.exit(2);
}
const text = readFileSync(textFile, "utf8");
const result = verifyNarrative(text, report);
if (result.ok) {
  console.log(en ? `OK: all ${result.checked} figures in ${textFile} are in the report.` : `OK: las ${result.checked} cifras de ${textFile} están en el reporte.`);
} else {
  console.log(
    en
      ? `FAILED: ${result.unmatched.length} of ${result.checked} figures in ${textFile} are not in the report:`
      : `FALLA: ${result.unmatched.length} de ${result.checked} cifras de ${textFile} no están en el reporte:`,
  );
  const lines = text.split("\n");
  for (const u of result.unmatched) {
    console.log(`  ${en ? "line" : "línea"} ${u.line}: «${u.value}»  →  ${(lines[u.line - 1] ?? "").trim()}`);
  }
  console.log(en ? "Fix the summary or ask again using only the report's figures." : "Corrige el resumen o vuelve a pedirlo usando solo las cifras del reporte.");
}
process.exit(result.ok ? 0 : 1);
