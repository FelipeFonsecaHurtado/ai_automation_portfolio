import type { DatabaseSync } from "node:sqlite";
import { addDays } from "./dates.ts";
import { fetchRaw } from "./queries.ts";
import { buildReport } from "./report.ts";

/** Estimación gruesa: unos 4 caracteres por token. No es el conteo de ningún modelo en particular. */
export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

export interface TokenComparison {
  rawRows: number;
  rawTokens: number;
  reportTokens: number;
  ratio: number;
}

/**
 * Compara dos formas de darle a una IA lo mismo para que redacte el reporte:
 * pegarle las llamadas en bruto (las del día y las de los 4 días comparables) o darle el reporte ya calculado.
 */
export function compareTokens(db: DatabaseSync, date: string): TokenComparison {
  const dates = [date, ...[1, 2, 3, 4].map((k) => addDays(date, -7 * k))];
  const lines: string[] = [];
  for (const d of dates) {
    for (const row of fetchRaw(db, d, addDays(d, 1))) lines.push(Object.values(row).join(","));
  }
  const raw = lines.join("\n");
  const report = JSON.stringify(buildReport(db, date, "es"), null, 2);
  const rawTokens = estimateTokens(raw);
  const reportTokens = estimateTokens(report);
  return { rawRows: lines.length, rawTokens, reportTokens, ratio: Math.round((rawTokens / reportTokens) * 10) / 10 };
}
