import type { Transcript, Turn } from "./types.ts";

export class TranscriptError extends Error {}

const ROLES = ["agent", "caller", "tool_call", "tool_result", "transfer"];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Valida una transcripción en JSON. Lanza TranscriptError diciendo el turno exacto que está mal. */
export function parseTranscript(text: string, label = "transcripción"): Transcript {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new TranscriptError(`${label}: no es un JSON válido`);
  }
  if (!isObject(raw)) throw new TranscriptError(`${label}: debe ser un objeto`);
  if (typeof raw.id !== "string" || raw.id === "") throw new TranscriptError(`${label}: falta "id" de texto`);
  if (!Array.isArray(raw.turns) || raw.turns.length === 0) throw new TranscriptError(`${label}: falta "turns" (un arreglo con al menos un turno)`);

  const turns: Turn[] = raw.turns.map((t: unknown, i: number) => {
    const at = `${label}: turno ${i}`;
    if (!isObject(t) || typeof t.role !== "string" || !ROLES.includes(t.role)) {
      throw new TranscriptError(`${at}: "role" debe ser ${ROLES.join(", ")}`);
    }
    if (t.role === "agent" || t.role === "caller") {
      if (typeof t.text !== "string") throw new TranscriptError(`${at}: falta "text"`);
      return { role: t.role, text: t.text };
    }
    if (t.role === "tool_call") {
      if (typeof t.name !== "string" || !isObject(t.input)) throw new TranscriptError(`${at}: tool_call necesita "name" e "input"`);
      return { role: "tool_call", name: t.name, input: t.input };
    }
    if (t.role === "tool_result") {
      if (typeof t.name !== "string" || !isObject(t.output)) throw new TranscriptError(`${at}: tool_result necesita "name" y "output"`);
      return { role: "tool_result", name: t.name, output: t.output };
    }
    return { role: "transfer" };
  });

  const result: Transcript = { id: raw.id, turns };
  if (typeof raw.description === "string") result.description = raw.description;
  if (raw.expect !== undefined) {
    const e = raw.expect;
    if (!isObject(e) || !Array.isArray(e.violations) || !e.violations.every((v) => typeof v === "string")) {
      throw new TranscriptError(`${label}: "expect" debe ser { "violations": ["id-de-regla", ...] }`);
    }
    result.expect = { violations: e.violations as string[] };
  }
  return result;
}
