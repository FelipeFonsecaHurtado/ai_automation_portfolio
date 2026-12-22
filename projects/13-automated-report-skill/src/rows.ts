import type { CallRow } from "./types.ts";
import type { RawRow } from "./queries.ts";

const OUTCOMES = new Set(["resuelta", "venta", "sin-resolver", "abandonada"]);
const QUEUES = new Set(["ventas", "soporte"]);
const isNonNegInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

/**
 * Convierte filas crudas en filas válidas. Las que no cumplen las reglas se cuentan aparte
 * y no entran en ningún número: mejor decir «hay 3 filas malas» que promediarlas sin avisar.
 */
export function parseRows(raw: RawRow[]): { rows: CallRow[]; invalid: number } {
  const rows: CallRow[] = [];
  let invalid = 0;
  for (const r of raw) {
    const { id, started_at, queue, handled_by, transferred, outcome, duration_s, wait_s } = r;
    const ok =
      typeof id === "number" &&
      typeof started_at === "string" &&
      /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(started_at) &&
      typeof queue === "string" &&
      QUEUES.has(queue) &&
      (handled_by === "agente" || handled_by === "persona") &&
      (transferred === 0 || transferred === 1) &&
      !(transferred === 1 && handled_by !== "agente") &&
      typeof outcome === "string" &&
      OUTCOMES.has(outcome) &&
      isNonNegInt(duration_s) &&
      isNonNegInt(wait_s);
    if (!ok) {
      invalid += 1;
      continue;
    }
    rows.push({
      id: id as number,
      startedAt: (started_at as string).replace("T", " "),
      queue: queue as string,
      handledBy: handled_by as "agente" | "persona",
      transferred: transferred === 1,
      outcome: outcome as CallRow["outcome"],
      durationS: duration_s as number,
      waitS: wait_s as number,
    });
  }
  return { rows, invalid };
}
