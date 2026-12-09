// Uso: node scripts/reconcile.ts prometidas.csv calendario.csv [zona-horaria]
// prometidas.csv:  nombre,telefono,correo,hora_prometida   (hora en ISO 8601 con zona)
// calendario.csv:  telefono,correo,inicio                  (hora en ISO 8601 con zona)
import { readFileSync } from "node:fs";
import { parseCsv } from "../src/csv.ts";
import { reconcile } from "../src/reconcile.ts";

const [promisedFile, calendarFile, timeZone = "America/Bogota"] = process.argv.slice(2);
if (!promisedFile || !calendarFile) {
  console.error("Uso: node scripts/reconcile.ts prometidas.csv calendario.csv [zona-horaria]");
  process.exit(2);
}
const promised = parseCsv(readFileSync(promisedFile, "utf8")).map((r) => ({
  name: r.nombre, phone: r.telefono, email: r.correo, scheduledAt: r.hora_prometida ?? "",
}));
const calendar = parseCsv(readFileSync(calendarFile, "utf8")).map((r) => ({
  phone: r.telefono, email: r.correo, start: r.inicio ?? "",
}));
const now = process.env.REFERENCE_NOW ? new Date(process.env.REFERENCE_NOW) : new Date();
const result = reconcile(promised, calendar, { timeZone, now });

console.log(`Prometidas: ${promised.length} (duplicadas quitadas: ${result.duplicatesRemoved})`);
console.log(`Confirmadas en el calendario: ${result.matched.length}`);
console.log(`Por verificar (hay cita, pero a otra hora): ${result.toVerify.length}`);
console.log(`A LLAMAR (no aparecen en el calendario): ${result.missing.length}\n`);
for (const m of result.missing) console.log(`[${m.priority}] ${m.scheduledAt}  ${m.name ?? ""}  ${m.phone ?? ""}  ${m.email ?? ""}`);
for (const v of result.toVerify) console.log(`[verificar] prometida ${v.scheduledAt}, calendario ${v.calendarStart}  ${v.name ?? ""}`);
