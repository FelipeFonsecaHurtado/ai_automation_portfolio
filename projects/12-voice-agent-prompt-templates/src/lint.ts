import { sectionBody } from "./guide.ts";
import { markerLabel } from "./render.ts";
import type { Lang, LintIssue } from "./types.ts";

const DOC_IPS = [/^192\.0\.2\./, /^198\.51\.100\./, /^203\.0\.113\./];
const isExampleHost = (host: string): boolean => /(^|\.)example\.(com|org|net)$/i.test(host) || /\.invalid$/i.test(host);

/**
 * Busca datos que parecen reales. Todo lo que se publica debe ser inventado:
 * correos y direcciones solo de example.com, IPs solo de rangos de documentación,
 * teléfonos solo con el patrón ficticio (…0000… o …555 01…).
 */
export function findRealLookingData(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})/gi)) {
    if (!isExampleHost(m[1] as string)) found.push(`correo o dirección: ${m[0]}`);
  }
  for (const m of text.matchAll(/https?:\/\/([^\s/)`»"']+)/gi)) {
    if (!isExampleHost(m[1] as string)) found.push(`enlace: ${m[0]}`);
  }
  for (const m of text.matchAll(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g)) {
    if (!DOC_IPS.some((re) => re.test(m[0]))) found.push(`dirección IP: ${m[0]}`);
  }
  for (const m of text.matchAll(/(?<![\w.$])\+?\d[\d ()-]{6,}\d(?![\w.])/g)) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length < 7 || /^\d{4}-\d{2}-\d{2}$/.test(m[0])) continue;
    if (!/0000|5550/.test(digits)) found.push(`teléfono: ${m[0].trim()}`);
  }
  return found;
}

const VAR = /\{([a-z_][a-z0-9_]*)\}/gi;
export const variablesIn = (text: string): string[] => [...new Set([...text.matchAll(VAR)].map((m) => m[1] as string))];

/** Toda variable `{así}` que se usa tiene que estar nombrada en la sección Contexto. */
export function undeclaredVariables(prompt: string): string[] {
  const declared = new Set(variablesIn(sectionBody(prompt, "contexto")));
  return variablesIn(prompt).filter((v) => !declared.has(v));
}

const stray = (lang: Lang): RegExp => new RegExp(`(${markerLabel(lang)}|CAMBIA AQUÍ|CHANGE HERE|<!--EDIT|\\[\\[EDIT|✏️)`);

/** Un ejemplo ya lleno no puede tener marcas, ni variables sin declarar, ni datos que parezcan reales. */
export function lintExample(prompt: string, lang: Lang): LintIssue[] {
  const issues: LintIssue[] = [];
  const body = prompt.replace(/^<!--[\s\S]*?-->\n/, "");
  const left = stray(lang).exec(body);
  if (left) issues.push({ kind: "marcador-sin-reemplazar", message: `queda una marca sin reemplazar: «${left[0]}»` });
  for (const v of undeclaredVariables(prompt)) issues.push({ kind: "variable-sin-declarar", message: `la variable {${v}} se usa pero no está declarada en Contexto` });
  for (const d of findRealLookingData(prompt)) issues.push({ kind: "dato-real", message: `parece un dato real: ${d}` });
  return issues;
}

/** Una plantilla tiene marcas bien formadas y tampoco trae datos que parezcan reales. */
export function lintTemplate(prompt: string, lang: Lang, minMarks = 6): LintIssue[] {
  const issues: LintIssue[] = [];
  const label = markerLabel(lang);
  const lines = prompt.split("\n");
  const blockLines = lines.filter((l) => l.includes("✏️") && !l.startsWith("<!--"));
  for (const l of blockLines) {
    if (!new RegExp(`^> ${label} — [^:]+: .+`).test(l)) issues.push({ kind: "marcador-mal-formado", message: `marca mal formada: «${l.slice(0, 60)}»` });
  }
  const inline = (prompt.match(/\[(CAMBIA AQUÍ|CHANGE HERE): [^\]]+\]/g) ?? []).length;
  if (blockLines.length + inline < minMarks) issues.push({ kind: "pocas-marcas", message: `solo ${blockLines.length + inline} marcas: una plantilla útil necesita al menos ${minMarks}` });
  for (const d of findRealLookingData(prompt)) issues.push({ kind: "dato-real", message: `parece un dato real: ${d}` });
  return issues;
}
