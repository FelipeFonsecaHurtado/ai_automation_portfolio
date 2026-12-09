// Genera la versión web del revisor (docs/prompt-checker/ en la raíz del repo) a partir del mismo código TypeScript.
// Uso: npm run build:web   ·   Un test comprueba que lo publicado coincide con lo que genera este script.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT_DIR = join(root, "..", "..", "docs", "prompt-checker");

function toJs(file) {
  const source = readFileSync(join(root, "src", file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  });
  return outputText.replace(/from "\.\/([A-Za-z]+)\.ts"/g, 'from "./$1.js"');
}

/** Devuelve { "archivo.js": contenido } sin escribir nada. */
export function buildWeb() {
  const example = (f) => readFileSync(join(root, "examples", f), "utf8");
  const banner = "// Archivo generado por scripts/build-web.mjs a partir de src/. No editar a mano.\n";
  return {
    "rules.js": banner + toJs("rules.ts"),
    "checkPrompt.js": banner + toJs("checkPrompt.ts"),
    "examples.js":
      banner +
      "export const EXAMPLES = " +
      JSON.stringify(
        {
          "con-problemas": example("prompt-con-problemas.md"),
          "base-es": example("prompt-base.md"),
          "base-en": example("prompt-base.en.md"),
        },
        null,
        2,
      ) +
      ";\n",
  };
}

if (import.meta.main) {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, content] of Object.entries(buildWeb())) writeFileSync(join(OUT_DIR, name), content);
  console.log("Web generada en docs/prompt-checker/");
}
