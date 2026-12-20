// Uso: node scripts/build.ts [--check]
// Genera, desde `sources/`, las dos versiones de cada prompt en `prompts/<caso>/<idioma>/`:
//   es: plantilla.md y ejemplo.md      en: template.md y example.md
// Con --check no escribe nada: falla (código 1) si algún archivo generado no coincide con su fuente.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { render } from "../src/render.ts";
import type { Lang } from "../src/types.ts";

const root = new URL("..", import.meta.url).pathname;
const sources = join(root, "sources");
const check = process.argv.includes("--check");

const shared = (lang: Lang) => (name: string): string => {
  const file = join(sources, "_shared", `${name}.${lang}.md`);
  if (!existsSync(file)) throw new Error(`falta el trozo compartido ${name}.${lang}.md`);
  return readFileSync(file, "utf8");
};

const names: Record<Lang, { template: string; example: string }> = {
  es: { template: "plantilla.md", example: "ejemplo.md" },
  en: { template: "template.md", example: "example.md" },
};

let stale = 0;
let written = 0;
for (const f of readdirSync(sources).filter((x) => /\.(es|en)\.md$/.test(x)).sort()) {
  const m = /^(.+)\.(es|en)\.md$/.exec(f) as RegExpExecArray;
  const caseId = m[1] as string;
  const lang = m[2] as Lang;
  let out;
  try {
    out = render(readFileSync(join(sources, f), "utf8"), lang, shared(lang));
  } catch (e) {
    console.error(`${f}: ${(e as Error).message}`);
    process.exit(2);
  }
  for (const [kind, text] of [["template", out.template], ["example", out.example]] as const) {
    const target = join(root, "prompts", caseId, lang, names[lang][kind]);
    const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
    if (current === text) continue;
    if (check) {
      console.error(`desactualizado: prompts/${caseId}/${lang}/${names[lang][kind]}`);
      stale++;
    } else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, text);
      written++;
    }
  }
}
if (check) {
  if (stale > 0) {
    console.error(`${stale} archivo(s) desactualizado(s): corre «npm run build».`);
    process.exit(1);
  }
  console.log("Los prompts generados están al día con sus fuentes.");
} else {
  console.log(`Generados ${written} archivo(s).`);
}
