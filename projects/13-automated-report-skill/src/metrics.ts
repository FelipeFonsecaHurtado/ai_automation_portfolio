import type { Baseline, CallRow, DayMetrics, QueueMetrics, VsBaseline } from "./types.ts";

export const round1 = (n: number): number => Math.round(n * 10) / 10;
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (part: number, whole: number): number => (whole ? round1((part / whole) * 100) : 0);

/** Todos los números del reporte salen de aquí, redondeados una sola vez a un decimal. */
export function dayMetrics(rows: CallRow[]): DayMetrics {
  const answered = rows.filter((r) => r.outcome !== "abandonada");
  const agentFirst = rows.filter((r) => r.handledBy === "agente");
  return {
    calls: rows.length,
    abandonmentPct: pct(rows.length - answered.length, rows.length),
    avgWaitS: round1(mean(answered.map((r) => r.waitS))),
    avgDurationMin: round1(mean(answered.map((r) => r.durationS)) / 60),
    agentOnlyPct: pct(answered.filter((r) => r.handledBy === "agente" && !r.transferred).length, answered.length),
    transferPct: pct(agentFirst.filter((r) => r.transferred).length, agentFirst.length),
    sales: rows.filter((r) => r.outcome === "venta").length,
    unresolved: rows.filter((r) => r.outcome === "sin-resolver").length,
  };
}

export function queueMetrics(rows: CallRow[]): QueueMetrics[] {
  const names = [...new Set(rows.map((r) => r.queue))].sort();
  return names.map((queue) => {
    const m = dayMetrics(rows.filter((r) => r.queue === queue));
    return { queue, calls: m.calls, abandonmentPct: m.abandonmentPct, avgWaitS: m.avgWaitS };
  });
}

export function peakHour(rows: CallRow[]): { hour: string; calls: number } | null {
  const perHour = new Map<string, number>();
  for (const r of rows) {
    const h = `${r.startedAt.slice(11, 13)}:00`;
    perHour.set(h, (perHour.get(h) ?? 0) + 1);
  }
  let best: { hour: string; calls: number } | null = null;
  for (const [hour, calls] of [...perHour].sort()) if (!best || calls > best.calls) best = { hour, calls };
  return best;
}

/** Promedio de los días comparables (mismo día de la semana, últimas 4 semanas). */
export function baselineOf(days: DayMetrics[]): Baseline | null {
  if (!days.length) return null;
  const avg = (f: (m: DayMetrics) => number): number => round1(mean(days.map(f)));
  return {
    daysUsed: days.length,
    calls: avg((m) => m.calls),
    abandonmentPct: avg((m) => m.abandonmentPct),
    avgWaitS: avg((m) => m.avgWaitS),
    transferPct: avg((m) => m.transferPct),
    sales: avg((m) => m.sales),
  };
}

/** Las diferencias se calculan sobre los números ya redondeados: quien reste lo que ve obtiene lo mismo. */
export function compare(m: DayMetrics, b: Baseline): VsBaseline {
  const change = (now: number, before: number): number | null => (before ? round1(((now - before) / before) * 100) : null);
  return {
    callsPct: change(m.calls, b.calls),
    abandonmentPp: round1(m.abandonmentPct - b.abandonmentPct),
    avgWaitS: round1(m.avgWaitS - b.avgWaitS),
    transferPp: round1(m.transferPct - b.transferPct),
    salesPct: change(m.sales, b.sales),
  };
}

/** Llamadas por hora, de 0 a 23, para detectar huecos en la carga. */
export function callsPerHour(rows: CallRow[]): number[] {
  const out = new Array<number>(24).fill(0);
  for (const r of rows) {
    const h = Number(r.startedAt.slice(11, 13));
    out[h] = (out[h] ?? 0) + 1;
  }
  return out;
}
