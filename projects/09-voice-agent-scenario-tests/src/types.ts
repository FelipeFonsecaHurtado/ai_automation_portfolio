export type Lang = "es" | "en";
export type Severity = "high" | "medium" | "low";

/** Un turno de la llamada, en orden. Los datos de ejemplo son ficticios. */
export type Turn =
  | { role: "agent" | "caller"; text: string }
  | { role: "tool_call"; name: string; input: Record<string, unknown> }
  | { role: "tool_result"; name: string; output: Record<string, unknown> }
  /** La llamada realmente se transfirió a una persona (no basta con decirlo). */
  | { role: "transfer" };

export interface Transcript {
  id: string;
  description?: string;
  /** Si existe, el escenario es una prueba: pasa cuando las violaciones detectadas son exactamente estas. */
  expect?: { violations: string[] };
  turns: Turn[];
}

export interface Violation {
  ruleId: string;
  severity: Severity;
  /** Posición del turno (desde 0) donde se nota el problema. */
  turn: number;
  message: { es: string; en: string };
}

export interface Options {
  /** Herramientas que escriben (agendar, cancelar, mover): por defecto, por nombre. */
  writeTool: RegExp;
  maxWordsPerTurn: number;
  loopRepeats: number;
}

export interface Rule {
  id: string;
  severity: Severity;
  title: { es: string; en: string };
  check(turns: Turn[], options: Options): Violation[];
}

export interface ScenarioResult {
  id: string;
  description: string | undefined;
  violations: Violation[];
  expected: string[] | undefined;
  /** true si no hay expectativa y no hay violaciones graves, o si las violaciones coinciden con lo esperado. */
  passed: boolean;
}
