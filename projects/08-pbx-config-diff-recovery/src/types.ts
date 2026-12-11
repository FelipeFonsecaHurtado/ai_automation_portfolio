export type Lang = "es" | "en";
export type Value = string | number | boolean | null | string[];
export type Item = { id: string } & { [field: string]: Value | undefined };

/** Foto de la central en un momento: objetos agrupados por tipo (extensions, trunks, ...). */
export interface Snapshot {
  takenAt?: string;
  objects: Record<string, Item[]>;
}

export interface FieldChange {
  field: string;
  before: Value | undefined;
  after: Value | undefined;
  sensitive: boolean;
}

export type Severity = "high" | "medium" | "low";

export interface ObjectDiff {
  kind: "removed" | "added" | "changed";
  type: string;
  id: string;
  severity: Severity;
  /** Solo en "changed". */
  fields: FieldChange[];
}

export interface DeducedField {
  field: string;
  value: Value;
  /** Cuántos objetos hermanos coinciden en ese valor. */
  siblings: number;
}

export interface UnknownField {
  field: string;
  reason: "sin-consenso" | "sin-hermanos";
}

export interface RecoveryStep {
  type: string;
  id: string;
  /** Datos que sí estaban en el inventario anterior. */
  known: Record<string, Value>;
  /** Datos que faltaban y se dedujeron de objetos hermanos: hay que verificarlos. */
  deduced: DeducedField[];
  /** Datos que faltan y no se pueden deducir sin adivinar: preguntar. */
  unknown: UnknownField[];
  /** Secretos: nunca se copian ni se deducen, se generan de nuevo. */
  regenerate: string[];
}
