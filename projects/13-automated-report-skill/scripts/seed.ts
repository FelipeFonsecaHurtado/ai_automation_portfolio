// Uso: node scripts/seed.ts <base.db> [--force]
// Crea una base SQLite con 30 días de llamadas INVENTADAS de una tienda en línea ficticia.
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { createDb } from "../src/db.ts";
import { seedDemo } from "../src/seed.ts";

const args = process.argv.slice(2);
const force = args.includes("--force");
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.error("Uso: node scripts/seed.ts <base.db> [--force]");
  process.exit(2);
}
if (existsSync(file)) {
  if (!force) {
    console.error(`${file} ya existe; usa --force para reemplazarla.`);
    process.exit(2);
  }
  rmSync(file);
}
mkdirSync(dirname(file), { recursive: true });
const db = createDb(file);
const n = seedDemo(db);
db.close();
console.log(`Base creada en ${file}: ${n} llamadas inventadas del 2026-11-19 al 2026-12-18.`);
