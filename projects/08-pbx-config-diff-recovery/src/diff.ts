import type { FieldChange, Item, ObjectDiff, Severity, Snapshot, Value } from "./types.ts";

/** Campos con nombre de secreto: se detecta que cambiaron, pero nunca se muestra su valor. */
export const isSensitiveField = (field: string): boolean => /secret|pass(word|wd)?|token|key/i.test(field);

/** Campos que cambian a dónde va una llamada: cambiarlos pesa más. */
export const ROUTING_FIELDS: readonly string[] = ["destination", "prefix", "trunk", "outbound_route", "did", "enabled", "members"];

const norm = (v: Value | undefined): string => (v === undefined || v === null ? "null" : Array.isArray(v) ? JSON.stringify([...v].sort()) : JSON.stringify(v));
export const sameValue = (a: Value | undefined, b: Value | undefined): boolean => norm(a) === norm(b);

function diffItem(before: Item, after: Item): FieldChange[] {
  const fields = new Set([...Object.keys(before), ...Object.keys(after)]);
  fields.delete("id");
  const out: FieldChange[] = [];
  for (const field of [...fields].sort()) {
    if (!sameValue(before[field], after[field])) out.push({ field, before: before[field], after: after[field], sensitive: isSensitiveField(field) });
  }
  return out;
}

const changedSeverity = (fields: FieldChange[]): Severity => (fields.some((f) => ROUTING_FIELDS.includes(f.field)) ? "medium" : "low");

/** Qué se borró, qué se agregó y qué cambió entre dos inventarios, ordenado de lo más grave a lo menos. */
export function diffSnapshots(before: Snapshot, after: Snapshot): ObjectDiff[] {
  const diffs: ObjectDiff[] = [];
  const types = [...new Set([...Object.keys(before.objects), ...Object.keys(after.objects)])].sort();
  for (const type of types) {
    const b = new Map((before.objects[type] ?? []).map((i) => [i.id, i]));
    const a = new Map((after.objects[type] ?? []).map((i) => [i.id, i]));
    for (const [id, item] of b) {
      const now = a.get(id);
      if (!now) diffs.push({ kind: "removed", type, id, severity: "high", fields: [] });
      else {
        const fields = diffItem(item, now);
        if (fields.length > 0) diffs.push({ kind: "changed", type, id, severity: changedSeverity(fields), fields });
      }
    }
    for (const id of a.keys()) if (!b.has(id)) diffs.push({ kind: "added", type, id, severity: "low", fields: [] });
  }
  const order = { high: 0, medium: 1, low: 2 } as const;
  return diffs.sort((x, y) => order[x.severity] - order[y.severity] || x.type.localeCompare(y.type) || x.id.localeCompare(y.id));
}

export const hasHighSeverity = (diffs: ObjectDiff[]): boolean => diffs.some((d) => d.severity === "high");
