// Uso: node scripts/diff.ts <inventario-antes.json> <inventario-despues.json> [es|en]
// Muestra qué se borró, agregó o cambió y cómo recuperar lo borrado. Código 1 si algo se borró.
import { readFileSync } from "node:fs";
import { diffSnapshots } from "../src/diff.ts";
import { planRecovery } from "../src/recovery.ts";
import { formatDiff, formatRecovery, exitCode } from "../src/report.ts";
import { parseSnapshot, SnapshotError } from "../src/snapshot.ts";
import type { Lang } from "../src/types.ts";

const [beforeFile, afterFile, langArg] = process.argv.slice(2);
if (!beforeFile || !afterFile) {
  console.error("Uso: node scripts/diff.ts <inventario-antes.json> <inventario-despues.json> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
try {
  const before = parseSnapshot(readFileSync(beforeFile, "utf8"), "antes");
  const after = parseSnapshot(readFileSync(afterFile, "utf8"), "después");
  const diffs = diffSnapshots(before, after);
  console.log(formatDiff(diffs, lang) + "\n" + formatRecovery(planRecovery(before, after, diffs), lang));
  process.exit(exitCode(diffs));
} catch (e) {
  if (e instanceof SnapshotError) {
    console.error(e.message);
    process.exit(2);
  }
  throw e;
}
