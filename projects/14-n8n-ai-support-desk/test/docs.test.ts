// La documentación no puede contar algo distinto de lo que hace el flujo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MUTATIONS } from "../src/mutations.ts";
import { codeOf, loadWorkflow } from "../src/workflow.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const DOCS = ["README.md", ...["es", "en"].flatMap((l) => readdirSync(join(ROOT, "docs", l)).map((f) => `docs/${l}/${f}`))];

test("cada fragmento de código de las páginas «3» sale tal cual del flujo", () => {
  const wf = loadWorkflow();
  const todo = wf.nodes.filter((n) => n.type === "n8n-nodes-base.code").map((n) => codeOf(wf, n.name).split("\n").map((l) => l.trim()).join("\n"));
  let bloques = 0;
  for (const page of ["docs/es/03-las-reglas-en-el-codigo.md", "docs/en/03-rules-in-the-code.md"]) {
    for (const m of read(page).matchAll(/```js\n([\s\S]*?)\n```/g)) {
      bloques++;
      const fragmento = m[1]!.split("\n").map((l) => l.trim()).join("\n");
      assert.ok(todo.some((c) => c.includes(fragmento)), `${page}: este fragmento no está en el flujo:\n${fragmento}`);
    }
  }
  assert.equal(bloques, 22);
});

test("todos los enlaces y las imágenes relativas de la documentación existen", () => {
  for (const file of DOCS) {
    for (const m of read(file).matchAll(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g)) {
      const target = join(ROOT, dirname(file), m[1]!.split("#")[0]!);
      assert.ok(existsSync(target), `${file}: no existe ${m[1]}`);
    }
  }
});

test("el README y las páginas dicen cuántas pruebas hay y cuántas roturas se provocan", () => {
  const pruebas = readdirSync(join(ROOT, "test"))
    .filter((f) => f.endsWith(".test.ts"))
    .reduce((n, f) => n + (read(`test/${f}`).match(/^test\(/gm) ?? []).length, 0);
  const readme = read("README.md");
  assert.match(readme, new RegExp(`${pruebas} tests`));
  assert.doesNotMatch(readme.replace(new RegExp(`${pruebas} tests`, "g"), ""), /\d+ tests/);
  assert.match(readme, new RegExp(`de ${MUTATIONS.length} maneras`));
  assert.match(read("docs/es/03-las-reglas-en-el-codigo.md"), new RegExp(`de ${MUTATIONS.length} maneras`));
  assert.match(read("docs/en/03-rules-in-the-code.md"), new RegExp(`in ${MUTATIONS.length} different ways`));
  assert.match(read("docs/es/04-estado-y-limites.md"), new RegExp(`\\(${pruebas} pruebas\\)`));
  assert.match(read("docs/en/04-status-and-limits.md"), new RegExp(`\\(${pruebas} tests\\)`));
});
