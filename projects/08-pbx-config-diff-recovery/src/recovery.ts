import { isSensitiveField, sameValue } from "./diff.ts";
import type { DeducedField, Item, ObjectDiff, RecoveryStep, Snapshot, UnknownField, Value } from "./types.ts";

const hasValue = (v: Value | undefined): v is Value => v !== undefined && v !== null;

/**
 * Para cada objeto borrado arma qué restaurar.
 * - known: lo que el inventario anterior sí tenía.
 * - deduced: lo que faltaba y TODOS los objetos hermanos tienen igual (mínimo 2): hay que verificarlo, no es el dato original.
 * - unknown: lo que faltaba y los hermanos no coinciden (o no hay hermanos suficientes): no se adivina.
 * - regenerate: secretos; no se copian ni se deducen.
 */
export function planRecovery(before: Snapshot, after: Snapshot, diffs: ObjectDiff[]): RecoveryStep[] {
  const steps: RecoveryStep[] = [];
  for (const d of diffs.filter((x) => x.kind === "removed")) {
    const original = (before.objects[d.type] ?? []).find((i) => i.id === d.id) as Item;
    const siblings = (after.objects[d.type] ?? []).filter((i) => i.id !== d.id);
    const schema = new Set<string>();
    for (const i of [original, ...siblings]) for (const k of Object.keys(i)) schema.add(k);
    schema.delete("id");

    const known: Record<string, Value> = {};
    const deduced: DeducedField[] = [];
    const unknown: UnknownField[] = [];
    const regenerate: string[] = [];

    for (const field of [...schema].sort()) {
      if (isSensitiveField(field)) {
        regenerate.push(field);
        continue;
      }
      const value = original[field];
      if (hasValue(value)) {
        known[field] = value;
        continue;
      }
      const values = siblings.map((s) => s[field]).filter(hasValue);
      const first = values[0];
      if (values.length < 2 || first === undefined) unknown.push({ field, reason: "sin-hermanos" });
      else if (values.every((v) => sameValue(v, first))) deduced.push({ field, value: first, siblings: values.length });
      else unknown.push({ field, reason: "sin-consenso" });
    }
    steps.push({ type: d.type, id: d.id, known, deduced, unknown, regenerate });
  }
  return steps;
}
