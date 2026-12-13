export type Lang = "es" | "en";

/** Todos los precios y tiempos son ficticios en los ejemplos: cámbialos por los tuyos. */
export interface Scenario {
  name: string;
  /** Texto libre, solo para mostrar (USD, COP...). El programa no convierte monedas. */
  currency: string;
  monthlyCalls: number;
  agent: {
    /** Minutos que dura en promedio una llamada atendida por el agente. */
    avgCallMinutes: number;
    platformPerMinute: number;
    telephonyPerMinute: number;
    /** Citas que el agente cierra solo, confirmadas por la herramienta (0 a 1). */
    bookingRate: number;
    /** Llamadas que pasan a una persona (0 a 1). */
    transferRate: number;
    /** Minutos que dedica una persona a una llamada transferida. */
    humanMinutesPerTransfer: number;
    /** De las llamadas transferidas, cuántas termina agendando la persona (0 a 1). */
    transferBookingRate: number;
    /** Llamadas donde el agente dijo "agendé" sin que la herramienta lo confirmara (0 a 1). */
    ghostBookingRate: number;
    /** Minutos de una persona para volver a contactar y arreglar una cita fantasma. */
    recontactMinutes: number;
    /** Costo fijo mensual: seguimiento, mantenimiento, licencias. */
    fixedMonthly: number;
    /** Costo único de montarlo. */
    setupCost: number;
  };
  human: {
    /** Costo por hora de una persona, con prestaciones y herramientas. */
    hourlyCost: number;
    /** Parte del tiempo pagado que de verdad está en llamada (0 a 1, mayor que 0). */
    occupancy: number;
    /** Minutos que toma una llamada atendida solo por personas. */
    minutesPerCall: number;
    /** Citas que cierra una persona por llamada (0 a 1). */
    bookingRate: number;
  };
}

export interface ScenarioIssue {
  field: string;
  message: string;
}

export interface Breakdown {
  platformAndTelephony: number;
  humanOnTransfers: number;
  ghostRecontact: number;
  fixed: number;
}

export interface Result {
  humanMinuteCost: number;
  allHuman: { monthlyCost: number; costPerCall: number; booked: number; costPerBooked: number };
  withAgent: {
    monthlyCost: number;
    costPerCall: number;
    booked: number;
    costPerBooked: number;
    breakdown: Breakdown;
  };
  monthlySavings: number;
  savingsPercent: number;
  /** Llamadas por mes desde las que el agente cuesta menos. null si nunca (cada llamada ya cuesta más con agente). 0 si ya cuesta menos sin volumen. */
  breakEvenCalls: number | null;
  /** Meses para recuperar el costo de montarlo. null si no hay ahorro. 0 si no hay inversión. */
  paybackMonths: number | null;
  /** Tasa de transferencias por encima de la cual el agente deja de convenir. null si conviene con cualquiera (hasta 100 %). */
  maxTransferRate: number | null;
  verdict: "conviene" | "no-conviene";
}

export interface SensitivityRow {
  transferRate: number;
  monthlySavings: number;
  savingsPercent: number;
}

/** Tasas medidas sobre un CSV de llamadas (el mismo que exporta el proyecto 07). */
export interface Measured {
  calls: number;
  avgCallMinutes: number;
  /** Citas cerradas por el agente solo, confirmadas por la herramienta, sobre el total de llamadas. */
  bookingRate: number;
  transferRate: number;
  ghostBookingRate: number;
}

export interface MeasureIssue {
  line: number;
  message: string;
}
