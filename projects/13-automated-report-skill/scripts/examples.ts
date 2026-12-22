// Uso: node scripts/examples.ts [--check]
// Genera los reportes de ejemplo de examples/ a partir de la base ficticia (en memoria).
// Con --check no escribe nada: falla si algún archivo de examples/ no coincide con lo que sale hoy del código.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createDb } from "../src/db.ts";
import { renderReport } from "../src/render.ts";
import { buildReport } from "../src/report.ts";
import { seedDemo } from "../src/seed.ts";

const db = createDb();
seedDemo(db);

const files: Record<string, string> = {
  "informe-2026-12-18.es.md": renderReport(buildReport(db, "2026-12-18", "es"), "es"),
  "informe-2026-12-18.en.md": renderReport(buildReport(db, "2026-12-18", "en"), "en"),
  "informe-2026-12-18.json": `${JSON.stringify(buildReport(db, "2026-12-18", "es"), null, 2)}\n`,
  "informe-2026-12-17-carga-incompleta.es.md": renderReport(buildReport(db, "2026-12-17", "es"), "es"),
  "informe-2026-12-19-sin-datos.es.md": renderReport(buildReport(db, "2026-12-19", "es"), "es"),
};

const check = process.argv.includes("--check");
let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const path = new URL(`../examples/${name}`, import.meta.url);
  if (check) {
    if (!existsSync(path) || readFileSync(path, "utf8") !== content) {
      console.error(`Desactualizado: examples/${name}`);
      stale += 1;
    }
  } else {
    writeFileSync(path, content);
    console.log(`Escrito examples/${name}`);
  }
}
if (check) {
  if (stale) {
    console.error("Corre «npm run examples» y revisa el cambio antes de subirlo.");
    process.exit(1);
  }
  console.log(`OK: ${Object.keys(files).length} ejemplos al día.`);
}
