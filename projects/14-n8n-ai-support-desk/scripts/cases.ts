// npm run cases [N]  ·  corre los 8 casos de prueba del flujo (lo que hace «Probar sin Bitrix») con respuestas de la IA simuladas
// y muestra qué haría el flujo con cada uno. Con un número, imprime el comentario completo que quedaría en ese caso.
import { simulatedAi } from "../src/scenarios.ts";
import { runManual, Sim, type CaseResult } from "../src/sim.ts";
import { loadTables } from "../src/tables.ts";
import { loadWorkflow } from "../src/workflow.ts";

const OUTCOME: Record<string, string> = {
  estado: "estado al cliente",
  problema: "diagnóstico y solución",
  tarea: "tarea realizada",
  administrativo: "aviso administrativo",
  persona: "pasa a una persona",
  bloqueado: "respuesta bloqueada",
};
const STAGE: Record<string, string> = { "C1:SOLUCIONADO": "«Solucionado»", "C1:INFO_REQUERIDA": "«Información requerida»" };

const plan = (r: CaseResult) => (!r.plan.responder ? "no responde" : (r.plan.etapa ? `responde → ${STAGE[r.plan.etapa]}` : "responde, sin mover"));
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s).padEnd(n);

const wf = loadWorkflow();
const results = runManual(new Sim(wf), loadTables(), simulatedAi);

console.log("Soporte con IA (demo): 8 casos de prueba, con la respuesta de la IA simulada a mano\n");
console.log(` # ${clip("Caso", 27)} ${clip("Cliente", 9)} ${clip("Qué pasa", 27)} Plan en modo enviar`);
results.forEach((r, i) => {
  const outcome = `${OUTCOME[r.outcome] ?? r.outcome}${r.urgent ? " · urgente" : ""}`;
  console.log(` ${i + 1} ${clip(r.title, 27)} ${clip(r.client || "—", 9)} ${clip(outcome, 27)} ${plan(r)}`);
});

const pick = Number(process.argv[2] ?? 6);
const chosen = results[pick - 1];
if (!chosen) {
  console.error(`\nNo hay caso ${process.argv[2]}: elige de 1 a ${results.length}.`);
  process.exitCode = 2;
} else {
  console.log(`\nComentario que queda en el caso ${pick} (modo borrador: no se escribe a nadie ni se mueve el caso):\n`);
  console.log(chosen.comment);
}
