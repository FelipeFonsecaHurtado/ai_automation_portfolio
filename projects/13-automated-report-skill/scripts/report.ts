// Uso: node scripts/report.ts <base.db> <AAAA-MM-DD|ayer> [es|en] [--json] [--hoy AAAA-MM-DD]
// Lee la base (solo lectura), valida los datos y escribe el reporte del día.
// Código de salida: 0 reporte generado (con o sin advertencias), 1 datos no confiables, 2 error de uso.
// Así una tarea programada falla en voz alta cuando falta la carga, en vez de entregar un reporte falso.
import { existsSync } from "node:fs";
import { localToday, resolveDate } from "../src/dates.ts";
import { openReadOnly } from "../src/db.ts";
import { renderReport } from "../src/render.ts";
import { buildReport } from "../src/report.ts";
import type { Lang } from "../src/types.ts";

const args = process.argv.slice(2);
const json = args.includes("--json");
let today = localToday();
const t = args.findIndex((a) => a === "--hoy" || a === "--today");
if (t !== -1) {
  const v = args[t + 1];
  if (!v) {
    console.error("Falta la fecha después de --hoy");
    process.exit(2);
  }
  today = v;
  args.splice(t, 2);
}
const [file, dateArg, langArg] = args.filter((a) => !a.startsWith("--"));
if (!file || !dateArg) {
  console.error("Uso: node scripts/report.ts <base.db> <AAAA-MM-DD|ayer> [es|en] [--json] [--hoy AAAA-MM-DD]");
  process.exit(2);
}
const date = resolveDate(dateArg, today);
if (!date) {
  console.error(`Fecha no válida: «${dateArg}». Usa AAAA-MM-DD o «ayer».`);
  process.exit(2);
}
if (!existsSync(file)) {
  console.error(`No existe la base ${file}. Para la de ejemplo: npm run seed`);
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const db = openReadOnly(file);
const report = buildReport(db, date, lang);
db.close();
console.log(json ? JSON.stringify(report, null, 2) : renderReport(report, lang).trimEnd());
process.exit(report.dataStatus === "unreliable" ? 1 : 0);
