import { totalAht } from "./staffing.ts";
import type { Comparison, Lang, Plan, Scenario } from "./types.ts";

const pct = (x: number, d = 0): string => `${(x * 100).toFixed(d)}%`;
const int = (x: number): string => Math.round(x).toLocaleString("en-US");
const one = (x: number): string => x.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money = (x: number, c: string): string => `${c} ${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const wait = (s: number): string => (Number.isFinite(s) ? `${one(s)} s` : "—");

const T = {
  es: {
    title: "Cuántas personas hacen falta por franja (Erlang C)",
    inputs: (s: Scenario) =>
      `${int(s.callsPerDay)} llamadas al día · TMO ${int(totalAht(s))} s · objetivo ${pct(s.serviceLevel.target)} en ${s.serviceLevel.seconds} s · ocupación máxima ${pct(s.maxOccupancy)} · shrinkage ${pct(s.shrinkage)}`,
    cols: ["Franja", "Llamadas", "Erlangs", "En línea", "Programar", "Nivel serv.", "Ocupación", "Espera media"],
    peak: (p: Plan) => `Pico: ${p.peakScheduled} personas a programar (${p.peakRequired} en línea) a las ${p.peakAt}`,
    hours: (p: Plan) => `Horas de persona al día: ${one(p.scheduledHours)}`,
    cost: (p: Plan, c: string) => `Costo de personas al día: ${money(p.dailyCost ?? 0, c)}`,
    agentTitle: (s: Scenario) => {
      const v = s.voiceAgent as NonNullable<Scenario["voiceAgent"]>;
      return `Con un agente de voz que contesta primero (${pct(v.share)} de las llamadas, ${pct(v.transferRate)} de ellas transferidas):`;
    },
    reach: (p: Plan, total: number) => `Llegan a una persona: ${int(p.callsToPeople)} de ${int(total)} llamadas al día · TMO medio ${int(p.ahtSeconds)} s`,
    diff: (h: number, p: number) => `Diferencia: ${h <= 0 ? "−" : "+"}${one(Math.abs(h))} horas de persona al día (${h <= 0 ? "−" : "+"}${(Math.abs(p) * 100).toFixed(1)}%)`,
    diffCost: (d: number, c: string) => `Diferencia de costo de personas: ${d <= 0 ? "−" : "+"}${money(Math.abs(d), c)} al día`,
    notAgent: "No incluye lo que cuesta el agente de voz: para eso, el proyecto 10.",
    limit: "Erlang C supone que nadie cuelga mientras espera: tiende a pedir algo más de gente de la necesaria.",
  },
  en: {
    title: "How many people are needed per time slot (Erlang C)",
    inputs: (s: Scenario) =>
      `${int(s.callsPerDay)} calls a day · AHT ${int(totalAht(s))} s · target ${pct(s.serviceLevel.target)} in ${s.serviceLevel.seconds} s · max occupancy ${pct(s.maxOccupancy)} · shrinkage ${pct(s.shrinkage)}`,
    cols: ["Slot", "Calls", "Erlangs", "On the line", "Schedule", "Service lvl", "Occupancy", "Avg wait"],
    peak: (p: Plan) => `Peak: ${p.peakScheduled} people to schedule (${p.peakRequired} on the line) at ${p.peakAt}`,
    hours: (p: Plan) => `Person-hours per day: ${one(p.scheduledHours)}`,
    cost: (p: Plan, c: string) => `People cost per day: ${money(p.dailyCost ?? 0, c)}`,
    agentTitle: (s: Scenario) => {
      const v = s.voiceAgent as NonNullable<Scenario["voiceAgent"]>;
      return `With a voice agent answering first (${pct(v.share)} of calls, ${pct(v.transferRate)} of them transferred):`;
    },
    reach: (p: Plan, total: number) => `Reach a person: ${int(p.callsToPeople)} of ${int(total)} calls a day · average AHT ${int(p.ahtSeconds)} s`,
    diff: (h: number, p: number) => `Difference: ${h <= 0 ? "−" : "+"}${one(Math.abs(h))} person-hours a day (${h <= 0 ? "−" : "+"}${(Math.abs(p) * 100).toFixed(1)}%)`,
    diffCost: (d: number, c: string) => `People cost difference: ${d <= 0 ? "−" : "+"}${money(Math.abs(d), c)} a day`,
    notAgent: "It does not include the cost of the voice agent: use project 10 for that.",
    limit: "Erlang C assumes nobody hangs up while waiting: it tends to ask for a bit more people than needed.",
  },
} as const;

export function formatPlan(s: Scenario, result: Comparison, lang: Lang = "es"): string {
  const t = T[lang];
  const p = result.onlyPeople;
  const out: string[] = [s.name, "=".repeat(s.name.length), t.title, t.inputs(s), ""];
  const widths = [7, 9, 8, 9, 10, 12, 10, 13];
  const line = (cells: string[]): string => "  " + cells.map((c, i) => c.padStart(widths[i] as number)).join(" ");
  out.push(line([...t.cols]));
  for (const x of p.intervals) {
    out.push(line([x.start, one(x.calls), one(x.erlangs), String(x.required), String(x.scheduled), pct(x.serviceLevel, 1), pct(x.occupancy), wait(x.averageWaitSeconds)]));
  }
  out.push("", t.peak(p), t.hours(p));
  if (p.dailyCost !== undefined) out.push(t.cost(p, s.currency));

  if (result.withAgent) {
    const a = result.withAgent;
    out.push("", t.agentTitle(s), `  ${t.reach(a, s.callsPerDay)}`, `  ${t.peak(a)}`, `  ${t.hours(a)}`);
    const dh = a.scheduledHours - p.scheduledHours;
    out.push(`  ${t.diff(dh, p.scheduledHours === 0 ? 0 : dh / p.scheduledHours)}`);
    if (a.dailyCost !== undefined && p.dailyCost !== undefined) out.push(`  ${t.diffCost(a.dailyCost - p.dailyCost, s.currency)}`);
    out.push(`  ${t.notAgent}`);
  }
  out.push("", t.limit);
  return out.join("\n");
}
