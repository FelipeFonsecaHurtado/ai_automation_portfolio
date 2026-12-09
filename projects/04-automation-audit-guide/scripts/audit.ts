// Uso: node scripts/audit.ts flujo.json [--json]
import { readFileSync } from "node:fs";
import { auditWorkflow, formatReport, type N8nWorkflow } from "../src/auditWorkflow.ts";

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/audit.ts flujo.json [--json]");
  process.exit(2);
}
const workflow = JSON.parse(readFileSync(file, "utf8")) as N8nWorkflow;
const findings = auditWorkflow(workflow);
console.log(flag === "--json" ? JSON.stringify(findings, null, 2) : formatReport(workflow.name ?? file, findings));
// Código de salida 1 si hay hallazgos de severidad alta: sirve para bloquear en CI.
process.exit(findings.some((f) => f.severity === "alta") ? 1 : 0);
