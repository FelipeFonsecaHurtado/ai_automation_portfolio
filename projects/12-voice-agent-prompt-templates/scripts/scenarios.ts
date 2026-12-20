// Uso: node scripts/scenarios.ts [carpeta] [es|en]
// Corre las llamadas de prueba de `scenarios/` con el proyecto 09. Cada caso tiene una llamada buena
// (cumple el prompt, debe salir limpia) y una mala (el fallo que el prompt evita, con la violación esperada).
// Código 0 si todas pasan, 1 si alguna falla, 2 si un archivo está mal.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { runAll } from "../../09-voice-agent-scenario-tests/src/runner.ts";
import { formatResults } from "../../09-voice-agent-scenario-tests/src/report.ts";
import { parseTranscript, TranscriptError } from "../../09-voice-agent-scenario-tests/src/transcript.ts";
import { SCENARIO_OPTIONS } from "../src/scenarioOptions.ts";
import type { Lang } from "../src/types.ts";

const args = process.argv.slice(2);
const langArg = args.find((a) => a === "es" || a === "en");
const target = args.find((a) => a !== "es" && a !== "en") ?? new URL("../scenarios", import.meta.url).pathname;
const lang: Lang = langArg === "en" ? "en" : "es";

function jsonFiles(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).sort().flatMap((f) => jsonFiles(join(path, f))).filter((f) => f.endsWith(".json"));
}

try {
  const files = jsonFiles(target);
  if (files.length === 0) throw new TranscriptError(`${target}: no hay archivos .json`);
  const results = runAll(files.map((f) => parseTranscript(readFileSync(f, "utf8"), f)), SCENARIO_OPTIONS);
  console.log(formatResults(results, lang));
  process.exit(results.every((r) => r.passed) ? 0 : 1);
} catch (e) {
  if (e instanceof TranscriptError || (e instanceof Error && e.message.startsWith("id de escenario repetido"))) {
    console.error(e.message);
    process.exit(2);
  }
  throw e;
}
