import { DatabaseSync } from "node:sqlite";

// Todas las columnas menos el id y la fecha admiten NULL a propósito: así se pueden
// probar los datos sucios que llegan de verdad desde una carga que falló a medias.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS calls (
  id          INTEGER PRIMARY KEY,
  started_at  TEXT NOT NULL,
  queue       TEXT,
  handled_by  TEXT,
  transferred INTEGER,
  outcome     TEXT,
  duration_s  INTEGER,
  wait_s      INTEGER
);
CREATE INDEX IF NOT EXISTS idx_calls_started ON calls (started_at);
`;

export function createDb(path = ":memory:"): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  return db;
}

/** El reporte solo lee: abrirla en modo lectura evita escribir en la base por error. */
export function openReadOnly(path: string): DatabaseSync {
  return new DatabaseSync(path, { readOnly: true });
}
