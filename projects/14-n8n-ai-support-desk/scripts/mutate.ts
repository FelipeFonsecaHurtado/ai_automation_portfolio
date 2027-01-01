// npm run mutate  ·  rompe el código del flujo de varias maneras, una por una, y comprueba que las pruebas lo notan
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MUTATIONS } from "../src/mutations.ts";
import { getNode, loadWorkflow } from "../src/workflow.ts";

const TESTS = ["test/nodes.test.ts", "test/flow.test.ts", "test/workflow.test.ts"];
const file = join(mkdtempSync(join(tmpdir(), "mutate-")), "mutado.json");

console.log(`Rompiendo el código del flujo de ${MUTATIONS.length} maneras; las pruebas deben notarlo\n`);
let escaped = 0;
for (const m of MUTATIONS) {
  const wf = loadWorkflow();
  const node = getNode(wf, m.node);
  const before = String(node.parameters.jsCode);
  if (!before.includes(m.from)) throw new Error(`«${m.label}»: no encuentro el texto a cambiar en «${m.node}»`);
  node.parameters.jsCode = before.replace(m.from, m.to);
  writeFileSync(file, JSON.stringify(wf));
  const run = spawnSync(process.execPath, ["--test", ...TESTS], { env: { ...process.env, WORKFLOW_FILE: file }, encoding: "utf8" });
  const failed = (run.stdout.match(/^not ok /gm) ?? []).length;
  if (failed === 0) {
    escaped++;
    console.log(`✗ SE ESCAPÓ   ${m.label}  (${m.node})`);
  } else console.log(`✓ detectada   ${m.label}  (${failed} ${failed === 1 ? "prueba" : "pruebas"})`);
}
console.log(escaped ? `\n${escaped} de ${MUTATIONS.length} se escaparon: falta una prueba.` : `\nLas ${MUTATIONS.length} roturas fueron detectadas.`);
process.exitCode = escaped ? 1 : 0;
