export type Lang = "es" | "en";

/** Una fila ya validada de la tabla `calls`. */
export interface CallRow {
  id: number;
  startedAt: string; // "AAAA-MM-DD HH:MM:SS", hora local
  queue: string;
  handledBy: "agente" | "persona"; // quién contestó primero
  transferred: boolean; // el agente la pasó a una persona
  outcome: "resuelta" | "venta" | "sin-resolver" | "abandonada";
  durationS: number;
  waitS: number;
}

export interface DayMetrics {
  calls: number;
  abandonmentPct: number;
  avgWaitS: number;
  avgDurationMin: number;
  agentOnlyPct: number;
  transferPct: number;
  sales: number;
  unresolved: number;
}

export interface Baseline {
  daysUsed: number;
  calls: number;
  abandonmentPct: number;
  avgWaitS: number;
  transferPct: number;
  sales: number;
}

export interface VsBaseline {
  callsPct: number | null;
  abandonmentPp: number;
  avgWaitS: number;
  transferPp: number;
  salesPct: number | null;
}

export interface QueueMetrics {
  queue: string;
  calls: number;
  abandonmentPct: number;
  avgWaitS: number;
}

export type DataStatus = "ok" | "with-warnings" | "unreliable";

export interface Issue {
  code: "stale" | "no-data" | "low-volume" | "no-baseline" | "invalid-rows" | "hour-gap";
  severity: "warning" | "error";
  message: string;
  detail: Record<string, number | string>;
}

export interface Report {
  date: string;
  weekday: string;
  dataStatus: DataStatus;
  issues: Issue[];
  metrics: DayMetrics | null;
  baseline: Baseline | null;
  vsBaseline: VsBaseline | null;
  byQueue: QueueMetrics[];
  peakHour: { hour: string; calls: number } | null;
}
