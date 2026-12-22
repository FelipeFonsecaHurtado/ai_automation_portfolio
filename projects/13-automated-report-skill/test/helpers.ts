import type { DatabaseSync } from "node:sqlite";
import { createDb } from "../src/db.ts";
import { seedDemo } from "../src/seed.ts";

export type Row = [id: number, startedAt: string, queue: string | null, handledBy: string | null, transferred: number | null, outcome: string | null, durationS: number | null, waitS: number | null];

export function insertRows(db: DatabaseSync, rows: Row[]): void {
  const st = db.prepare(
    "INSERT INTO calls (id, started_at, queue, handled_by, transferred, outcome, duration_s, wait_s) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const r of rows) st.run(...r);
}

export function demoDb(): DatabaseSync {
  const db = createDb();
  seedDemo(db);
  return db;
}

/** Diez llamadas hechas a mano, con resultados que se pueden comprobar con calculadora. */
export function handMade(date: string, firstId = 1): Row[] {
  const spec: [string, string, number, string, number, number, string][] = [
    ["ventas", "agente", 0, "venta", 120, 3, "08:10:00"],
    ["ventas", "agente", 1, "venta", 300, 5, "08:40:00"],
    ["soporte", "agente", 0, "resuelta", 100, 2, "08:50:00"],
    ["soporte", "agente", 1, "sin-resolver", 400, 4, "09:05:00"],
    ["soporte", "persona", 0, "resuelta", 200, 30, "09:20:00"],
    ["soporte", "persona", 0, "abandonada", 0, 90, "09:30:00"],
    ["ventas", "persona", 0, "resuelta", 240, 20, "09:45:00"],
    ["soporte", "agente", 0, "resuelta", 80, 1, "10:00:00"],
    ["ventas", "agente", 0, "sin-resolver", 60, 2, "10:15:00"],
    ["soporte", "persona", 0, "abandonada", 0, 60, "10:30:00"],
  ];
  return spec.map(([q, h, t, o, d, w, time], i) => [firstId + i, `${date} ${time}`, q, h, t, o, d, w]);
}
