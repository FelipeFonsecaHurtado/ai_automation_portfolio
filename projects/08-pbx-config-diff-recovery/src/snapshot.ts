import type { Item, Snapshot, Value } from "./types.ts";

export class SnapshotError extends Error {}

const isScalar = (v: unknown): v is string | number | boolean | null =>
  v === null || ["string", "number", "boolean"].includes(typeof v);

/** Valida el JSON de un inventario. Lanza SnapshotError con el motivo exacto. */
export function parseSnapshot(text: string, label = "inventario"): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError(`${label}: no es un JSON válido`);
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new SnapshotError(`${label}: debe ser un objeto`);
  const root = raw as { takenAt?: unknown; objects?: unknown };
  if (typeof root.objects !== "object" || root.objects === null || Array.isArray(root.objects))
    throw new SnapshotError(`${label}: falta "objects" (un objeto con un arreglo por tipo)`);

  const objects: Record<string, Item[]> = {};
  for (const [type, list] of Object.entries(root.objects as Record<string, unknown>)) {
    if (!Array.isArray(list)) throw new SnapshotError(`${label}: "${type}" debe ser un arreglo`);
    const seen = new Set<string>();
    objects[type] = list.map((entry, i) => {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) throw new SnapshotError(`${label}: ${type}[${i}] debe ser un objeto`);
      const rec = entry as Record<string, unknown>;
      if (typeof rec.id !== "string" || rec.id === "") throw new SnapshotError(`${label}: ${type}[${i}] no tiene "id" de texto`);
      if (seen.has(rec.id)) throw new SnapshotError(`${label}: ${type} tiene el id repetido "${rec.id}"`);
      seen.add(rec.id);
      const item: Item = { id: rec.id };
      for (const [k, v] of Object.entries(rec)) {
        if (k === "id") continue;
        if (isScalar(v) || (Array.isArray(v) && v.every((x) => typeof x === "string"))) item[k] = v as Value;
        else throw new SnapshotError(`${label}: ${type}[${rec.id}].${k} solo admite texto, número, sí/no, vacío o lista de textos`);
      }
      return item;
    });
  }
  return typeof root.takenAt === "string" ? { takenAt: root.takenAt, objects } : { objects };
}
