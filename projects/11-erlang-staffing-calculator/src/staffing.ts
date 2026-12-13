import { averageWait, occupancy, requiredAgents, serviceLevel } from "./erlang.ts";
import type { Comparison, IntervalPlan, Plan, Scenario } from "./types.ts";

const pad = (n: number): string => String(n).padStart(2, "0");
const clock = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Redondea hacia arriba sin que un error de coma flotante (21 / 0.7 = 30.000000000000004) sume una persona de más. */
const ceil = (x: number): number => Math.max(0, Math.ceil(x - 1e-9));

export const totalAht = (s: Scenario): number => s.aht.talkSeconds + s.aht.holdSeconds + s.aht.wrapSeconds;

/** Llamadas que caen en cada franja, repartiendo `callsPerDay` según el peso de cada hora. */
export function callsPerInterval(s: Scenario): number[] {
  const hours = s.closeHour - s.openHour;
  const weights = s.hourlyWeights ?? Array.from({ length: hours }, () => 1);
  const sum = weights.reduce((a, b) => a + b, 0);
  const perHour = 60 / s.intervalMinutes;
  const out: number[] = [];
  for (const w of weights) for (let i = 0; i < perHour; i++) out.push((s.callsPerDay * (w / sum)) / perHour);
  return out;
}

function buildPlan(s: Scenario, calls: number[], ahtSeconds: number, callsToPeople: number): Plan {
  const seconds = s.intervalMinutes * 60;
  const intervals: IntervalPlan[] = calls.map((c, i) => {
    const erlangs = (c * ahtSeconds) / seconds;
    const required = requiredAgents(erlangs, ahtSeconds, s.serviceLevel, s.maxOccupancy);
    return {
      start: clock(s.openHour * 60 + i * s.intervalMinutes),
      calls: c,
      erlangs,
      required,
      scheduled: ceil(required / (1 - s.shrinkage)),
      serviceLevel: serviceLevel(erlangs, required, ahtSeconds, s.serviceLevel.seconds),
      occupancy: occupancy(erlangs, required),
      averageWaitSeconds: averageWait(erlangs, required, ahtSeconds),
    };
  });
  const peak = intervals.reduce((best, x) => (x.scheduled > best.scheduled ? x : best), intervals[0] as IntervalPlan);
  const scheduledHours = intervals.reduce((a, x) => a + (x.scheduled * s.intervalMinutes) / 60, 0);
  return {
    intervals,
    callsToPeople,
    ahtSeconds,
    peakRequired: Math.max(...intervals.map((x) => x.required)),
    peakScheduled: peak.scheduled,
    peakAt: peak.start,
    scheduledHours,
    ...(s.hourlyCost === undefined ? {} : { dailyCost: scheduledHours * s.hourlyCost }),
  };
}

/** Plan de personal por franja: solo personas y, si el escenario lo trae, con un agente de voz que contesta primero. */
export function plan(s: Scenario): Comparison {
  const base = callsPerInterval(s);
  const aht = totalAht(s);
  const onlyPeople = buildPlan(s, base, aht, s.callsPerDay);
  if (!s.voiceAgent) return { onlyPeople };

  const { share, transferRate, transferAhtSeconds } = s.voiceAgent;
  const direct = 1 - share; // nunca pasó por el agente
  const transferred = share * transferRate; // el agente la pasó a una persona
  const toPeople = direct + transferred;
  const mixedAht = toPeople === 0 ? aht : (direct * aht + transferred * transferAhtSeconds) / toPeople;
  const withAgent = buildPlan(
    s,
    base.map((c) => c * toPeople),
    mixedAht,
    s.callsPerDay * toPeople,
  );
  return { onlyPeople, withAgent };
}
