// Uso: node scripts/run.ts <transcripcion.json | carpeta> [es|en]
// Revisa transcripciones de llamadas. Con "expect" cada una es una prueba; sin "expect" solo se reportan las violaciones.
// Código 0 si todo pasa, 1 si algo falla o hay una violación grave sin esperar, 2 si un archivo está mal.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { runAll } from "../src/runner.ts";
import { formatResults } from "../src/report.ts";
import { parseTranscript, TranscriptError } from "../src/transcript.ts";
import type { Lang } from "../src/types.ts";

const [target, langArg] = process.argv.slice(2);
if (!target) {
  console.error("Uso: node scripts/run.ts <transcripcion.json | carpeta> [es|en]");
  process.exit(2);
}
const lang: Lang = langArg === "en" ? "en" : "es";
const files = statSync(target).isDirectory()
  ? readdirSync(target).filter((f) => f.endsWith(".json")).sort().map((f) => join(target, f))
  : [target];
try {
  const transcripts = files.map((f) => parseTranscript(readFileSync(f, "utf8"), f));
  if (transcripts.length === 0) throw new TranscriptError(`${target}: no hay archivos .json`);
  const results = runAll(transcripts);
  console.log(formatResults(results, lang));
  process.exit(results.every((r) => r.passed) ? 0 : 1);
} catch (e) {
  if (e instanceof TranscriptError || (e instanceof Error && e.message.startsWith("id de escenario repetido"))) {
    console.error(e.message);
    process.exit(2);
  }
  throw e;
}
