import type { Result, Scenario, SensitivityRow } from "./types.ts";

/** Costo de un minuto de una persona: se paga la hora completa, pero solo una parte está en llamada. */
export const humanMinuteCost = (s: Scenario): number => s.human.hourlyCost / 60 / s.human.occupancy;

/** Costo variable por llamada con agente (sin el costo fijo), según la tasa de transferencia que se le pase. */
function agentVariablePerCall(s: Scenario, transferRate: number): { total: number; telephony: number; transfers: number; ghost: number } {
  const hm = humanMinuteCost(s);
  const telephony = s.agent.avgCallMinutes * (s.agent.platformPerMinute + s.agent.telephonyPerMinute);
  const transfers = transferRate * s.agent.humanMinutesPerTransfer * hm;
  const ghost = s.agent.ghostBookingRate * s.agent.recontactMinutes * hm;
  return { total: telephony + transfers + ghost, telephony, transfers, ghost };
}

const bookedPerCall = (s: Scenario, transferRate: number): number => s.agent.bookingRate + transferRate * s.agent.transferBookingRate;

export function calculate(s: Scenario): Result {
  const n = s.monthlyCalls;
  const hm = humanMinuteCost(s);
  const humanPerCall = s.human.minutesPerCall * hm;
  const allHumanCost = n * humanPerCall;
  const allHumanBooked = n * s.human.bookingRate;

  const v = agentVariablePerCall(s, s.agent.transferRate);
  const agentCost = n * v.total + s.agent.fixedMonthly;
  const agentBooked = n * bookedPerCall(s, s.agent.transferRate);
  const savings = allHumanCost - agentCost;

  // Punto de equilibrio en volumen: fijo / (ahorro por llamada).
  const perCallGain = humanPerCall - v.total;
  const breakEvenCalls = perCallGain <= 0 ? (s.agent.fixedMonthly === 0 && perCallGain === 0 ? 0 : null) : s.agent.fixedMonthly / perCallGain;

  // Tasa de transferencia máxima para no perder dinero con este volumen.
  const hmTransfer = s.agent.humanMinutesPerTransfer * hm;
  const withoutTransfers = v.telephony + v.ghost + s.agent.fixedMonthly / n;
  let maxTransferRate: number | null;
  if (hmTransfer === 0) maxTransferRate = humanPerCall >= withoutTransfers ? null : 0;
  else {
    const r = (humanPerCall - withoutTransfers) / hmTransfer;
    maxTransferRate = r >= 1 ? null : Math.max(0, r);
  }

  return {
    humanMinuteCost: hm,
    allHuman: { monthlyCost: allHumanCost, costPerCall: humanPerCall, booked: allHumanBooked, costPerBooked: allHumanBooked === 0 ? Infinity : allHumanCost / allHumanBooked },
    withAgent: {
      monthlyCost: agentCost,
      costPerCall: agentCost / n,
      booked: agentBooked,
      costPerBooked: agentBooked === 0 ? Infinity : agentCost / agentBooked,
      breakdown: { platformAndTelephony: n * v.telephony, humanOnTransfers: n * v.transfers, ghostRecontact: n * v.ghost, fixed: s.agent.fixedMonthly },
    },
    monthlySavings: savings,
    savingsPercent: allHumanCost === 0 ? 0 : savings / allHumanCost,
    breakEvenCalls,
    paybackMonths: savings <= 0 ? null : s.agent.setupCost === 0 ? 0 : s.agent.setupCost / savings,
    maxTransferRate,
    verdict: savings > 0 ? "conviene" : "no-conviene",
  };
}

/** Cómo cambia el ahorro si la tasa de transferencias sube o baja; es lo que más mueve el resultado. */
export function sensitivity(s: Scenario, rates: number[] = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]): SensitivityRow[] {
  const n = s.monthlyCalls;
  const humanCost = n * s.human.minutesPerCall * humanMinuteCost(s);
  return rates.map((transferRate) => {
    const cost = n * agentVariablePerCall(s, transferRate).total + s.agent.fixedMonthly;
    return { transferRate, monthlySavings: humanCost - cost, savingsPercent: humanCost === 0 ? 0 : (humanCost - cost) / humanCost };
  });
}
