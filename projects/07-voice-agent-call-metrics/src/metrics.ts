import type { Alert, Breakdown, CallRow, Metrics, Thresholds } from "./types.ts";

export const DEFAULT_THRESHOLDS: Thresholds = {
  toolErrorRate: 0.05,
  loopRate: 0.03,
  transferRate: 0.35,
  shortCallRate: 0.2,
  shortCallSeconds: 15,
  loopTurns: 3,
};

const rate = (n: number, total: number): number => (total === 0 ? 0 : n / total);

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

export function computeMetrics(rows: CallRow[], thresholds: Thresholds = DEFAULT_THRESHOLDS): Metrics {
  const calls = rows.length;
  const booked = rows.filter((r) => r.booked === "yes");
  const verified = booked.filter((r) => r.bookingTool === "ok");
  const transfers = rows.filter((r) => r.transferred);
  const reasons = new Map<string, number>();
  for (const r of transfers) {
    const key = r.transferReason || "(sin motivo)";
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }
  const withErrors = rows.filter((r) => r.toolErrors > 0);
  const loops = rows.filter((r) => r.repeatedTurns >= thresholds.loopTurns);
  const short = rows.filter((r) => r.durationS < thresholds.shortCallSeconds);

  const byName = new Map<string, CallRow[]>();
  for (const r of rows) byName.set(r.assistant, [...(byName.get(r.assistant) ?? []), r]);
  const byAssistant: Breakdown[] = [...byName.entries()]
    .map(([assistant, list]) => ({
      assistant,
      calls: list.length,
      bookingRate: rate(list.filter((r) => r.booked === "yes").length, list.length),
      transferRate: rate(list.filter((r) => r.transferred).length, list.length),
    }))
    .sort((a, b) => b.calls - a.calls || a.assistant.localeCompare(b.assistant));

  return {
    calls,
    avgDurationS: rate(rows.reduce((s, r) => s + r.durationS, 0), calls),
    medianDurationS: median(rows.map((r) => r.durationS)),
    booked: booked.length,
    verifiedBooked: verified.length,
    ghostBookings: booked.length - verified.length,
    unmarkedBookings: rows.filter((r) => r.booked !== "yes" && r.bookingTool === "ok").length,
    bookingRate: rate(booked.length, calls),
    verifiedBookingRate: rate(verified.length, calls),
    transfers: transfers.length,
    transferRate: rate(transfers.length, calls),
    transferReasons: [...reasons.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    failedTransfers: transfers.filter((r) => r.transferConnected === false).length,
    callsWithToolErrors: withErrors.length,
    toolErrorRate: rate(withErrors.length, calls),
    loopCalls: loops.length,
    loopRate: rate(loops.length, calls),
    shortCalls: short.length,
    shortCallRate: rate(short.length, calls),
    byAssistant,
  };
}

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

/** Convierte los números en avisos accionables, de lo más grave a lo menos. */
export function evaluate(m: Metrics, t: Thresholds = DEFAULT_THRESHOLDS): Alert[] {
  const alerts: Alert[] = [];
  if (m.ghostBookings > 0)
    alerts.push({
      id: "citas-fantasma",
      severity: "high",
      message: {
        es: `${m.ghostBookings} llamada(s) donde el agente dijo que agendó pero la herramienta no lo confirmó. Revisa que la regla «no confirmes sin respuesta de la herramienta» esté en el prompt y llama a esas personas.`,
        en: `${m.ghostBookings} call(s) where the agent said it booked but the tool never confirmed. Check that the "never confirm without the tool's answer" rule is in the prompt and call those people back.`,
      },
    });
  if (m.failedTransfers > 0)
    alerts.push({
      id: "transferencias-fallidas",
      severity: "high",
      message: {
        es: `${m.failedTransfers} transferencia(s) sin que nadie contestara. Falta un horario de escalamiento o un plan para cuando no hay agente disponible.`,
        en: `${m.failedTransfers} transfer(s) where nobody picked up. Add business hours to the escalation rule or a plan for when no human is available.`,
      },
    });
  if (m.toolErrorRate > t.toolErrorRate)
    alerts.push({
      id: "errores-de-herramienta",
      severity: "medium",
      message: {
        es: `${pct(m.toolErrorRate)} de las llamadas tuvo errores de herramienta (límite ${pct(t.toolErrorRate)}). Revisa las ejecuciones fallidas: separa errores propios de los del proveedor.`,
        en: `${pct(m.toolErrorRate)} of calls had tool errors (limit ${pct(t.toolErrorRate)}). Review failed runs and separate your own errors from the provider's.`,
      },
    });
  if (m.loopRate > t.loopRate)
    alerts.push({
      id: "bucles",
      severity: "medium",
      message: {
        es: `${pct(m.loopRate)} de las llamadas tiene al agente repitiéndose (límite ${pct(t.loopRate)}). Añade la regla «no repitas en círculo» y una salida: transferir o cerrar.`,
        en: `${pct(m.loopRate)} of calls have the agent repeating itself (limit ${pct(t.loopRate)}). Add a "don't loop" rule with an exit: transfer or close.`,
      },
    });
  if (m.transferRate > t.transferRate)
    alerts.push({
      id: "transferencias-altas",
      severity: "medium",
      message: {
        es: `${pct(m.transferRate)} de las llamadas termina en transferencia (límite ${pct(t.transferRate)}). Mira los motivos más frecuentes: suelen ser casos que el agente podría resolver con una herramienta más.`,
        en: `${pct(m.transferRate)} of calls end in a transfer (limit ${pct(t.transferRate)}). Look at the top reasons: they are often cases a tool could solve.`,
      },
    });
  if (m.unmarkedBookings > 0)
    alerts.push({
      id: "citas-sin-marcar",
      severity: "low",
      message: {
        es: `${m.unmarkedBookings} cita(s) agendadas por la herramienta que la evaluación posterior no marcó: tu porcentaje de citas queda por debajo del real. Ata el campo de la evaluación al resultado de la herramienta.`,
        en: `${m.unmarkedBookings} booking(s) made by the tool that the post-call evaluation did not mark: your booking rate reads lower than reality. Tie the evaluation field to the tool result.`,
      },
    });
  if (m.shortCallRate > t.shortCallRate)
    alerts.push({
      id: "llamadas-cortas",
      severity: "low",
      message: {
        es: `${pct(m.shortCallRate)} de las llamadas dura menos de ${t.shortCallSeconds} s (límite ${pct(t.shortCallRate)}). Suele ser un saludo demasiado largo o un silencio al inicio.`,
        en: `${pct(m.shortCallRate)} of calls last under ${t.shortCallSeconds} s (limit ${pct(t.shortCallRate)}). Usually a greeting that is too long or silence at the start.`,
      },
    });
  const order = { high: 0, medium: 1, low: 2 } as const;
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export const hasHighAlerts = (alerts: Alert[]): boolean => alerts.some((a) => a.severity === "high");
