// Uso: node scripts/plan.ts agenda.ics [zona-del-candidato] [zona-del-calendario] [ahora-ISO]
import { readFileSync } from "node:fs";
import { parseIcs } from "../src/ics.ts";
import { planCalls } from "../src/planCalls.ts";

const [file, candidateTimeZone = "America/Los_Angeles", calendarTimeZone = "America/Bogota", nowArg] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/plan.ts agenda.ics [zona-del-candidato] [zona-del-calendario] [ahora-ISO]");
  process.exit(2);
}
// El cuarto argumento fija "ahora" (útil para repetir un caso); sin él se usa la hora real.
const now = nowArg ? new Date(nowArg) : new Date();
const events = parseIcs(readFileSync(file, "utf8"), { defaultTimeZone: calendarTimeZone });
const { calls, skipped } = planCalls(events, { now, candidateTimeZone });

console.log(`Citas leídas: ${events.length} · llamadas programadas: ${calls.length} · omitidas: ${skipped.length}\n`);
for (const c of calls) console.log(`${c.callAtUtc}  (${c.callAtLocal})  ${c.name ?? "(sin nombre)"}  ${c.phone}`);
if (skipped.length) console.log("\nOmitidas:");
for (const s of skipped) console.log(`  ${s.id}: ${s.reason}${s.detail ? ` (${s.detail})` : ""}`);
