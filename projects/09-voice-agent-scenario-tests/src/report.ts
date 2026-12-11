import type { Lang, ScenarioResult } from "./types.ts";

const T = {
  es: {
    title: "Escenarios de llamadas de agentes de voz",
    summary: (n: number, ok: number, bad: number) => `${n} escenarios · pasan ${ok} · fallan ${bad}`,
    clean: "sin violaciones",
    found: "detectó",
    expectedMark: "(esperado)",
    missing: "faltó detectar",
    unexpected: "no se esperaba",
    turn: "turno",
  },
  en: {
    title: "Voice agent call scenarios",
    summary: (n: number, ok: number, bad: number) => `${n} scenarios · ${ok} pass · ${bad} fail`,
    clean: "no violations",
    found: "found",
    expectedMark: "(expected)",
    missing: "failed to detect",
    unexpected: "not expected",
    turn: "turn",
  },
} as const;

export function formatResults(results: ScenarioResult[], lang: Lang = "es"): string {
  const t = T[lang];
  const ok = results.filter((r) => r.passed).length;
  const out = [t.title, "=".repeat(t.title.length), "", t.summary(results.length, ok, results.length - ok), ""];
  const width = Math.max(...results.map((r) => r.id.length), 10);
  for (const r of results) {
    const ids = [...new Set(r.violations.map((v) => v.ruleId))];
    const mark = r.passed ? "✓" : "✗";
    let what: string;
    if (r.passed) what = ids.length === 0 ? `${t.clean}${r.expected ? ` ${t.expectedMark}` : ""}` : `${t.found}: ${ids.join(", ")}${r.expected ? ` ${t.expectedMark}` : ""}`;
    else if (r.expected) {
      const missing = r.expected.filter((x) => !ids.includes(x));
      const extra = ids.filter((x) => !r.expected?.includes(x));
      what = [missing.length ? `${t.missing}: ${missing.join(", ")}` : "", extra.length ? `${t.unexpected}: ${extra.join(", ")}` : ""].filter(Boolean).join(" · ");
    } else what = `${t.found}: ${ids.join(", ")}`;
    out.push(`${mark} ${r.id.padEnd(width)}  ${what}`);
    if (!r.passed) for (const x of r.violations) out.push(`    ${t.turn} ${x.turn}: ${x.message[lang]}`);
  }
  return out.join("\n");
}
