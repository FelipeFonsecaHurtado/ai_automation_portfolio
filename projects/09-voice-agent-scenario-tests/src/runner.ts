import { DEFAULT_OPTIONS, RULES } from "./rules.ts";
import type { Options, ScenarioResult, Transcript, Violation } from "./types.ts";

export function checkTranscript(t: Transcript, options: Options = DEFAULT_OPTIONS): Violation[] {
  return RULES.flatMap((r) => r.check(t.turns, options)).sort((a, b) => a.turn - b.turn || a.ruleId.localeCompare(b.ruleId));
}

const sameSet = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/** Con "expect": pasa si las reglas detectadas son exactamente las esperadas. Sin "expect": pasa si no hay nada grave. */
export function runScenario(t: Transcript, options: Options = DEFAULT_OPTIONS): ScenarioResult {
  const violations = checkTranscript(t, options);
  const found = [...new Set(violations.map((x) => x.ruleId))];
  const expected = t.expect?.violations;
  const passed = expected ? sameSet(found, [...new Set(expected)]) : !violations.some((x) => x.severity === "high");
  return { id: t.id, description: t.description, violations, expected, passed };
}

export function runAll(transcripts: Transcript[], options: Options = DEFAULT_OPTIONS): ScenarioResult[] {
  const ids = transcripts.map((t) => t.id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`id de escenario repetido: ${dup}`);
  return transcripts.map((t) => runScenario(t, options));
}
