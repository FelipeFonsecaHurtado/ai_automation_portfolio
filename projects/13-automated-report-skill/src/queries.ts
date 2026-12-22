import type { DatabaseSync } from "node:sqlite";

// ─────────────────────────────────────────────────────────────────────────────
// ÚNICO LUGAR QUE CONOCE TU BASE DE DATOS.
// Para usar el reporte con tu propia base, cambia estas dos consultas (y las
// columnas que devuelven) y nada más. Guía: docs/es/02-adaptar-a-tu-base.md
// ─────────────────────────────────────────────────────────────────────────────

/** Llamadas entre dos fechas: desde `?` (incluida) hasta `?` (excluida). */
export const ROWS_SQL = `
SELECT id, started_at, queue, handled_by, transferred, outcome, duration_s, wait_s
FROM calls
WHERE started_at >= ? AND started_at < ?
ORDER BY started_at, id`;

/** Primera y última llamada guardadas: sirve para saber si la base está al día. */
export const BOUNDS_SQL = `SELECT MIN(started_at) AS first, MAX(started_at) AS last FROM calls`;

export type RawRow = Record<string, unknown>;

export function fetchRaw(db: DatabaseSync, fromDate: string, toDateExclusive: string): RawRow[] {
  return db.prepare(ROWS_SQL).all(fromDate, toDateExclusive) as RawRow[];
}

export function fetchBounds(db: DatabaseSync): { first: string | null; last: string | null } {
  const row = db.prepare(BOUNDS_SQL).get() as { first?: unknown; last?: unknown } | undefined;
  return {
    first: typeof row?.first === "string" ? row.first : null,
    last: typeof row?.last === "string" ? row.last : null,
  };
}
