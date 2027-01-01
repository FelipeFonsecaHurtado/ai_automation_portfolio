// npm run check  ·  revisa que el flujo y las tablas sigan alineados (útil después de adaptarlos)
import { checkWorkflow, RULES } from "../src/check.ts";
import { loadTables } from "../src/tables.ts";
import { loadWorkflow } from "../src/workflow.ts";

const path = process.argv[2];
const wf = loadWorkflow(path ? new URL(path, `file://${process.cwd()}/`) : undefined);
const problems = checkWorkflow(wf, loadTables());

console.log(`${wf.name}: ${wf.nodes.length} nodos\n`);
for (const rule of RULES) {
  const mine = problems.filter((p) => p.rule === rule.id);
  console.log(`${mine.length ? "✗" : "✓"} ${rule.title}`);
  for (const p of mine) console.log(`    ${p.message}`);
}
console.log(problems.length ? `\n${problems.length} problema(s): corrígelos antes de importar el flujo.` : "\nTodo alineado.");
process.exitCode = problems.length ? 1 : 0;
