import type { Lang, Result, Scenario, SensitivityRow } from "./types.ts";

const money = (x: number, currency: string): string =>
  x === Infinity ? "—" : `${currency} ${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const int = (x: number): string => Math.round(x).toLocaleString("en-US");

const T = {
  es: {
    title: "Costo de un agente de voz frente a un equipo humano",
    inputs: (n: number, a: number, h: number) => `${int(n)} llamadas al mes · agente ${a} min por llamada · persona ${h} min por llamada`,
    allHuman: "Solo personas",
    withAgent: "Con agente de voz",
    monthly: "Costo al mes",
    perCall: "Costo por llamada",
    booked: "Citas al mes",
    perBooked: "Costo por cita",
    breakdown: "Qué hay dentro del costo con agente",
    platform: "Plataforma y telefonía",
    transfers: "Personas atendiendo transferencias",
    ghost: "Volver a llamar por citas fantasma",
    fixed: "Costo fijo (seguimiento, licencias)",
    saves: "Ahorro al mes",
    verdictYes: "Con estos números el agente CONVIENE",
    verdictNo: "Con estos números el agente NO CONVIENE",
    breakEven: (n: number) => `Punto de equilibrio: desde ${int(n)} llamadas al mes`,
    breakEvenNever: "Punto de equilibrio: no existe, cada llamada ya cuesta más con agente",
    payback: (m: number) => `Recuperas lo invertido en ${m.toFixed(1)} meses`,
    paybackNone: "No se recupera la inversión: no hay ahorro",
    paybackZero: "Sin inversión inicial",
    maxTransfer: (p: string) => `Deja de convenir si las transferencias pasan de ${p}`,
    maxTransferAny: "Conviene aunque se transfiera el 100 % de las llamadas",
    sens: "Si cambia la tasa de transferencias",
    rate: "Transfiere",
    save: "Ahorro al mes",
  },
  en: {
    title: "Voice agent cost versus a human team",
    inputs: (n: number, a: number, h: number) => `${int(n)} calls a month · agent ${a} min per call · person ${h} min per call`,
    allHuman: "People only",
    withAgent: "With a voice agent",
    monthly: "Monthly cost",
    perCall: "Cost per call",
    booked: "Bookings per month",
    perBooked: "Cost per booking",
    breakdown: "What is inside the agent cost",
    platform: "Platform and telephony",
    transfers: "People handling transfers",
    ghost: "Calling back for ghost bookings",
    fixed: "Fixed cost (monitoring, licenses)",
    saves: "Monthly savings",
    verdictYes: "With these numbers the agent PAYS OFF",
    verdictNo: "With these numbers the agent DOES NOT PAY OFF",
    breakEven: (n: number) => `Break-even: from ${int(n)} calls a month`,
    breakEvenNever: "Break-even: none, every call already costs more with an agent",
    payback: (m: number) => `You recover the investment in ${m.toFixed(1)} months`,
    paybackNone: "The investment is not recovered: there are no savings",
    paybackZero: "No upfront investment",
    maxTransfer: (p: string) => `Stops paying off if transfers go above ${p}`,
    maxTransferAny: "Pays off even if 100% of calls are transferred",
    sens: "If the transfer rate changes",
    rate: "Transfers",
    save: "Monthly savings",
  },
} as const;

export function formatResult(s: Scenario, r: Result, rows: SensitivityRow[], lang: Lang = "es"): string {
  const t = T[lang];
  const c = s.currency;
  const out: string[] = [s.name, "=".repeat(s.name.length), t.title, t.inputs(s.monthlyCalls, s.agent.avgCallMinutes, s.human.minutesPerCall), ""];
  const row = (label: string, a: string, b: string): void => void out.push(`  ${label.padEnd(20)} ${a.padStart(20)} ${b.padStart(20)}`);
  row("", t.allHuman, t.withAgent);
  row(t.monthly, money(r.allHuman.monthlyCost, c), money(r.withAgent.monthlyCost, c));
  row(t.perCall, money(r.allHuman.costPerCall, c), money(r.withAgent.costPerCall, c));
  row(t.booked, int(r.allHuman.booked), int(r.withAgent.booked));
  row(t.perBooked, money(r.allHuman.costPerBooked, c), money(r.withAgent.costPerBooked, c));

  const b = r.withAgent.breakdown;
  out.push("", `${t.breakdown}:`);
  for (const [label, v] of [[t.platform, b.platformAndTelephony], [t.transfers, b.humanOnTransfers], [t.ghost, b.ghostRecontact], [t.fixed, b.fixed]] as const) {
    out.push(`  ${label.padEnd(40)} ${money(v, c).padStart(18)}`);
  }

  out.push("", `${t.saves}: ${money(r.monthlySavings, c)} (${pct(r.savingsPercent)})`, r.verdict === "conviene" ? t.verdictYes : t.verdictNo);
  out.push(r.breakEvenCalls === null ? t.breakEvenNever : t.breakEven(r.breakEvenCalls));
  out.push(r.paybackMonths === null ? t.paybackNone : r.paybackMonths === 0 ? t.paybackZero : t.payback(r.paybackMonths));
  out.push(r.maxTransferRate === null ? t.maxTransferAny : t.maxTransfer(pct(r.maxTransferRate)));

  out.push("", `${t.sens}:`);
  for (const x of rows) out.push(`  ${t.rate} ${pct(x.transferRate).padStart(6)}   ${t.save}: ${money(x.monthlySavings, c).padStart(18)} (${pct(x.savingsPercent)})`);
  return out.join("\n");
}
