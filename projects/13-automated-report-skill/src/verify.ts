// Comprueba que cada número de un resumen escrito por una IA (o por una persona) existe en el reporte.
// No entiende el texto ni juzga si la conclusión es buena: solo atrapa lo más caro de una IA, la cifra inventada.

export interface VerifyResult {
  ok: boolean;
  checked: number;
  unmatched: { value: string; line: number }[];
}

const DATE = /\d{4}-\d{2}-\d{2}/g;
const TIME = /\b\d{1,2}:\d{2}\b/g;
const NUMBER = /(?<![A-Za-z\d])\d+(?:[.,]\d+)?/g;

function numbersIn(text: string): string[] {
  return text.replace(DATE, " ").replace(TIME, " ").match(NUMBER) ?? [];
}

/** Todos los números que el reporte contiene: valores numéricos y números escritos en sus textos. */
export function allowedNumbers(report: unknown): number[] {
  const out: number[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "number") out.push(Math.abs(v));
    else if (typeof v === "string") for (const n of numbersIn(v)) out.push(Number(n.replace(",", ".")));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(report);
  return out;
}

/**
 * Se ignoran las fechas, las horas («10:00») y los números de lista («1.»).
 * Todo lo demás debe estar en el reporte, redondeado como lo escriba el texto:
 * «12 %» vale si el reporte dice 12 o 12,4; «12,4 %» solo si dice 12,4.
 */
export function verifyNarrative(text: string, report: unknown): VerifyResult {
  const allowed = allowedNumbers(report);
  const unmatched: VerifyResult["unmatched"] = [];
  let checked = 0;
  text.split("\n").forEach((rawLine, i) => {
    const line = rawLine.replace(/^\s*\d+[.)]\s/, "");
    for (const token of numbersIn(line)) {
      checked += 1;
      const value = Number(token.replace(",", "."));
      const decimals = /[.,](\d+)$/.exec(token)?.[1]?.length ?? 0;
      const tolerance = 0.5 * 10 ** -decimals + 1e-9;
      if (!allowed.some((a) => Math.abs(a - value) <= tolerance)) unmatched.push({ value: token, line: i + 1 });
    }
  });
  return { ok: unmatched.length === 0, checked, unmatched };
}
