import { evaluate } from "./metrics.ts";
import type { Lang, Metrics, Thresholds } from "./types.ts";
import { DEFAULT_THRESHOLDS } from "./metrics.ts";

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const dur = (s: number): string => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`;

const T = {
  es: {
    title: "Métricas de llamadas del agente de voz",
    calls: "Llamadas analizadas",
    duration: "Duración media / mediana",
    booking: "Citas según la evaluación",
    verified: "Citas confirmadas por la herramienta",
    ghost: "Citas fantasma (dijo que agendó, la herramienta no)",
    transfers: "Transferencias",
    failed: "Transferencias sin respuesta",
    errors: "Llamadas con errores de herramienta",
    loops: "Llamadas con el agente repitiéndose",
    reasons: "Motivos de transferencia",
    byAssistant: "Por asistente",
    alerts: "Qué mirar primero",
    none: "Sin avisos: los números están dentro de los límites.",
    sev: { high: "ALTA", medium: "MEDIA", low: "BAJA" },
  },
  en: {
    title: "Voice agent call metrics",
    calls: "Calls analysed",
    duration: "Average / median duration",
    booking: "Bookings per the evaluation",
    verified: "Bookings confirmed by the tool",
    ghost: "Ghost bookings (said it booked, the tool did not)",
    transfers: "Transfers",
    failed: "Transfers nobody answered",
    errors: "Calls with tool errors",
    loops: "Calls with the agent repeating itself",
    reasons: "Transfer reasons",
    byAssistant: "By assistant",
    alerts: "Look at these first",
    none: "No alerts: numbers are within the limits.",
    sev: { high: "HIGH", medium: "MEDIUM", low: "LOW" },
  },
} as const;

/** Parte un texto largo en líneas de ancho fijo; las siguientes llevan sangría. */
function wrap(text: string, first: string, width = 96): string[] {
  const indent = " ".repeat(first.length);
  const lines: string[] = [];
  let cur = first;
  for (const word of text.split(" ")) {
    if (cur.trim() !== "" && cur.length + word.length + 1 > width && cur !== first && cur.trim() !== first.trim()) {
      lines.push(cur);
      cur = indent;
    }
    cur += (cur === first || cur === indent ? "" : " ") + word;
  }
  lines.push(cur);
  return lines;
}

export function formatReport(m: Metrics, lang: Lang = "es", thresholds: Thresholds = DEFAULT_THRESHOLDS): string {
  const t = T[lang];
  const out: string[] = [];
  const line = (label: string, value: string): void => void out.push(`  ${label.padEnd(54)} ${value}`);

  out.push(t.title, "=".repeat(t.title.length), "");
  line(t.calls, String(m.calls));
  line(t.duration, `${dur(m.avgDurationS)} / ${dur(m.medianDurationS)}`);
  line(t.booking, `${m.booked} (${pct(m.bookingRate)})`);
  line(t.verified, `${m.verifiedBooked} (${pct(m.verifiedBookingRate)})`);
  line(t.ghost, String(m.ghostBookings));
  line(t.transfers, `${m.transfers} (${pct(m.transferRate)})`);
  line(t.failed, String(m.failedTransfers));
  line(t.errors, `${m.callsWithToolErrors} (${pct(m.toolErrorRate)})`);
  line(t.loops, `${m.loopCalls} (${pct(m.loopRate)})`);

  if (m.transferReasons.length > 0) {
    out.push("", `${t.reasons}:`);
    for (const r of m.transferReasons.slice(0, 5)) out.push(`  ${String(r.count).padStart(3)}  ${r.reason}`);
  }
  if (m.byAssistant.length > 1) {
    out.push("", `${t.byAssistant}:`);
    for (const a of m.byAssistant)
      out.push(`  ${a.assistant.padEnd(28)} ${String(a.calls).padStart(4)}   ${pct(a.bookingRate).padStart(6)}   ${pct(a.transferRate).padStart(6)}`);
  }
  const alerts = evaluate(m, thresholds);
  out.push("", `${t.alerts}:`);
  if (alerts.length === 0) out.push(`  ${t.none}`);
  for (const a of alerts) out.push(...wrap(a.message[lang], `  [${t.sev[a.severity]}] `));
  return out.join("\n");
}
