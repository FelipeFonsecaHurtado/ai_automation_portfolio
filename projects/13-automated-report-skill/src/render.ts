import type { DataStatus, Lang, Report } from "./types.ts";

const T = {
  es: {
    title: "Reporte diario de llamadas",
    data: "Estado de los datos",
    status: { ok: "ok", "with-warnings": "con advertencias", unreliable: "no confiable" } as Record<DataStatus, string>,
    noIssues: "Sin avisos: la base está al día y el volumen es normal.",
    unavailable: "No disponible: los datos no son confiables, así que no se calcula ninguna cifra.",
    summary: "Resumen del día",
    indicator: "Indicador",
    value: "Valor",
    calls: "Llamadas",
    abandonment: "Abandono",
    wait: "Espera media",
    duration: "Duración media",
    agentOnly: "Atendidas solo por el agente",
    transfer: "Transferencias del agente a una persona",
    sales: "Ventas cerradas",
    unresolved: "Sin resolver",
    comparison: "Comparación con los mismos días de la semana",
    usual: (n: number) => `Habitual = promedio de ese día de la semana en las últimas 4 semanas (${n} día(s) con datos).`,
    thisDay: "Este día",
    usualCol: "Habitual",
    difference: "Diferencia",
    byQueue: "Por cola",
    queue: "Cola",
    peak: "Hora pico",
    peakLine: (h: string, n: number) => `${h} con ${n} llamadas`,
    na: "n/d",
  },
  en: {
    title: "Daily call report",
    data: "Data status",
    status: { ok: "ok", "with-warnings": "with warnings", unreliable: "unreliable" } as Record<DataStatus, string>,
    noIssues: "No warnings: the database is up to date and the volume is normal.",
    unavailable: "Not available: the data is unreliable, so no figure is calculated.",
    summary: "Day summary",
    indicator: "Indicator",
    value: "Value",
    calls: "Calls",
    abandonment: "Abandonment",
    wait: "Average wait",
    duration: "Average duration",
    agentOnly: "Handled by the agent alone",
    transfer: "Agent transfers to a person",
    sales: "Sales closed",
    unresolved: "Unresolved",
    comparison: "Comparison with the same weekdays",
    usual: (n: number) => `Usual = average of that weekday over the last 4 weeks (${n} day(s) with data).`,
    thisDay: "This day",
    usualCol: "Usual",
    difference: "Difference",
    byQueue: "By queue",
    queue: "Queue",
    peak: "Peak hour",
    peakLine: (h: string, n: number) => `${h} with ${n} calls`,
    na: "n/a",
  },
};

export function renderReport(r: Report, lang: Lang = "es"): string {
  const t = T[lang];
  const num = (x: number): string => (lang === "es" ? String(x).replace(".", ",") : String(x));
  const signed = (x: number): string => (x > 0 ? `+${num(x)}` : num(x));
  const p = (x: number): string => (lang === "es" ? `${num(x)} %` : `${num(x)}%`);
  const sp = (x: number | null): string => (x === null ? t.na : lang === "es" ? `${signed(x)} %` : `${signed(x)}%`);
  const pp = (x: number): string => `${signed(x)} pp`;
  const row = (...cells: string[]): string => `| ${cells.join(" | ")} |`;
  const head = (...cells: string[]): string => `${row(...cells)}\n${row(...cells.map(() => "---"))}`;

  const out: string[] = [`# ${t.title} · ${r.weekday} ${r.date}`, "", `## ${t.data}`, "", `**${t.data}:** ${t.status[r.dataStatus]}`, ""];
  if (r.issues.length) for (const i of r.issues) out.push(`- ${i.severity === "error" ? "ERROR" : lang === "es" ? "Aviso" : "Warning"}: ${i.message}`);
  else out.push(t.noIssues);

  const m = r.metrics;
  out.push("", `## ${t.summary}`, "");
  if (!m) out.push(t.unavailable);
  else {
    out.push(
      head(t.indicator, t.value),
      row(t.calls, String(m.calls)),
      row(t.abandonment, p(m.abandonmentPct)),
      row(t.wait, `${num(m.avgWaitS)} s`),
      row(t.duration, `${num(m.avgDurationMin)} min`),
      row(t.agentOnly, p(m.agentOnlyPct)),
      row(t.transfer, p(m.transferPct)),
      row(t.sales, String(m.sales)),
      row(t.unresolved, String(m.unresolved)),
    );
  }

  out.push("", `## ${t.comparison}`, "");
  const b = r.baseline;
  const v = r.vsBaseline;
  if (!m || !b || !v) out.push(t.unavailable);
  else {
    out.push(
      t.usual(b.daysUsed),
      "",
      head(t.indicator, t.thisDay, t.usualCol, t.difference),
      row(t.calls, String(m.calls), num(b.calls), sp(v.callsPct)),
      row(t.abandonment, p(m.abandonmentPct), p(b.abandonmentPct), pp(v.abandonmentPp)),
      row(t.wait, `${num(m.avgWaitS)} s`, `${num(b.avgWaitS)} s`, `${signed(v.avgWaitS).replace(".", lang === "es" ? "," : ".")} s`),
      row(t.transfer, p(m.transferPct), p(b.transferPct), pp(v.transferPp)),
      row(t.sales, String(m.sales), num(b.sales), sp(v.salesPct)),
    );
  }

  out.push("", `## ${t.byQueue}`, "");
  if (!r.byQueue.length) out.push(t.unavailable);
  else {
    out.push(head(t.queue, t.calls, t.abandonment, t.wait));
    for (const q of r.byQueue) out.push(row(q.queue, String(q.calls), p(q.abandonmentPct), `${num(q.avgWaitS)} s`));
  }

  out.push("", `## ${t.peak}`, "");
  out.push(r.peakHour ? `- ${t.peakLine(r.peakHour.hour, r.peakHour.calls)}` : t.unavailable);
  return `${out.join("\n")}\n`;
}
