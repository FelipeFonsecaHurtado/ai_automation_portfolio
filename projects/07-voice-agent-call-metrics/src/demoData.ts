// Genera llamadas ficticias y reproducibles (semilla fija) para probar el análisis sin datos reales.

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ASSISTANTS = ["Asistente Clinica Demo", "Asistente Taller Demo", "Asistente Academia Demo"];
const REASONS = ["pide hablar con una persona", "consulta de precios fuera del guion", "queja o reclamo", "no encontró horario disponible", "paciente no encontrado"];

export const DEMO_HEADER =
  "call_id,started_at,assistant,duration_s,appointment_booked,booking_tool_status,transferred,transfer_reason,transfer_connected,tool_errors,repeated_agent_turns";

export function generateDemoCsv(count = 150, seed = 2026): string {
  const rnd = mulberry32(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)] as T;
  const lines = [DEMO_HEADER];
  for (let i = 1; i <= count; i++) {
    const day = 1 + Math.floor(rnd() * 7);
    const hour = 8 + Math.floor(rnd() * 10);
    const minute = Math.floor(rnd() * 60);
    const startedAt = `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-05:00`;
    const assistant = pick(ASSISTANTS);
    const roll = rnd();
    let duration = 60 + Math.floor(rnd() * 240);
    let booked = "no";
    let tool = "none";
    let transferred = "no";
    let reason = "";
    let connected = "";
    let toolErrors = 0;
    let repeated = 0;

    if (roll < 0.4) {
      booked = "yes";
      tool = "ok";
    } else if (roll < 0.5) {
      booked = "not_asked"; // solo consultó información
    } else if (roll < 0.72) {
      transferred = "yes";
      reason = pick(REASONS);
      connected = rnd() < 0.88 ? "yes" : "no";
    } else if (roll < 0.8) {
      duration = 4 + Math.floor(rnd() * 10); // colgaron al inicio
    } else if (roll < 0.86) {
      toolErrors = 1 + Math.floor(rnd() * 2);
      tool = "error";
      transferred = "yes";
      reason = "no encontró horario disponible";
      connected = "yes";
    }
    if (booked === "yes" && rnd() < 0.05) tool = "error"; // dijo que agendó, la herramienta falló
    if (booked === "no" && tool === "none" && rnd() < 0.02) {
      tool = "ok"; // la herramienta agendó pero la evaluación no lo marcó
    }
    if (rnd() < 0.04) repeated = 3 + Math.floor(rnd() * 3);
    if (tool === "error" && toolErrors === 0) toolErrors = 1;

    lines.push(
      [`demo-${String(i).padStart(4, "0")}`, startedAt, assistant, duration, booked, tool, transferred, reason, connected, toolErrors, repeated].join(","),
    );
  }
  return lines.join("\n") + "\n";
}
