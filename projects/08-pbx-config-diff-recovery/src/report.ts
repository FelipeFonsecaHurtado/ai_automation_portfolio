import { hasHighSeverity } from "./diff.ts";
import type { Lang, ObjectDiff, RecoveryStep, Value } from "./types.ts";

const show = (v: Value | undefined): string => (v === undefined || v === null ? "(vacío)" : Array.isArray(v) ? `[${v.join(", ")}]` : String(v));

const T = {
  es: {
    title: "Comparación de inventarios de la central",
    summary: (r: number, c: number, a: number) => `${r} borrado(s) · ${c} cambiado(s) · ${a} agregado(s)`,
    none: "Sin diferencias: los dos inventarios son iguales.",
    removed: "BORRADO",
    changed: "CAMBIÓ",
    added: "AGREGADO",
    secret: "(el valor cambió; no se muestra)",
    plan: "Plan para recuperar lo borrado",
    known: "Se restaura tal cual estaba",
    deduced: "DEDUCIDO de líneas hermanas, verificar",
    deducedNote: (n: number) => `coinciden ${n} hermanas`,
    unknown: "Falta y no se puede deducir, preguntar",
    reasons: { "sin-consenso": "las hermanas no coinciden", "sin-hermanos": "no hay hermanas suficientes" },
    regen: "Secreto: generar uno nuevo, no copiar",
    after: "Después de restaurar: aplicar la configuración, hacer una llamada de prueba\ny revisar el registro de llamadas (CDR).",
    sev: { high: "ALTA", medium: "MEDIA", low: "BAJA" },
  },
  en: {
    title: "PBX inventory comparison",
    summary: (r: number, c: number, a: number) => `${r} removed · ${c} changed · ${a} added`,
    none: "No differences: both inventories are identical.",
    removed: "REMOVED",
    changed: "CHANGED",
    added: "ADDED",
    secret: "(value changed; not shown)",
    plan: "Plan to recover what was removed",
    known: "Restore exactly as it was",
    deduced: "DEDUCED from sibling lines, verify",
    deducedNote: (n: number) => `${n} siblings agree`,
    unknown: "Missing and cannot be deduced, ask",
    reasons: { "sin-consenso": "siblings disagree", "sin-hermanos": "not enough siblings" },
    regen: "Secret: generate a new one, do not copy",
    after: "After restoring: apply the configuration, place a test call\nand check the call log (CDR).",
    sev: { high: "HIGH", medium: "MEDIUM", low: "LOW" },
  },
} as const;

export function formatDiff(diffs: ObjectDiff[], lang: Lang = "es"): string {
  const t = T[lang];
  const out = [t.title, "=".repeat(t.title.length), ""];
  const count = (k: ObjectDiff["kind"]): number => diffs.filter((d) => d.kind === k).length;
  out.push(t.summary(count("removed"), count("changed"), count("added")), "");
  if (diffs.length === 0) out.push(t.none);
  for (const d of diffs) {
    out.push(`[${t.sev[d.severity]}] ${t[d.kind]}  ${d.type} / ${d.id}`);
    for (const f of d.fields) out.push(f.sensitive ? `      ${f.field}: ${t.secret}` : `      ${f.field}: ${show(f.before)} → ${show(f.after)}`);
  }
  return out.join("\n");
}

export function formatRecovery(steps: RecoveryStep[], lang: Lang = "es"): string {
  if (steps.length === 0) return "";
  const t = T[lang];
  const out = ["", t.plan, "-".repeat(t.plan.length)];
  for (const s of steps) {
    out.push("", `${s.type} / ${s.id}`);
    const known = Object.entries(s.known);
    if (known.length > 0) {
      out.push(`  ${t.known}:`);
      for (const [k, v] of known) out.push(`    ${k} = ${show(v)}`);
    }
    if (s.deduced.length > 0) {
      out.push(`  ${t.deduced}:`);
      for (const d of s.deduced) out.push(`    ${d.field} = ${show(d.value)}   (${t.deducedNote(d.siblings)})`);
    }
    if (s.unknown.length > 0) {
      out.push(`  ${t.unknown}:`);
      for (const u of s.unknown) out.push(`    ${u.field}   (${t.reasons[u.reason]})`);
    }
    if (s.regenerate.length > 0) out.push(`  ${t.regen}: ${s.regenerate.join(", ")}`);
  }
  out.push("", t.after);
  return out.join("\n");
}

export const exitCode = (diffs: ObjectDiff[]): number => (hasHighSeverity(diffs) ? 1 : 0);
