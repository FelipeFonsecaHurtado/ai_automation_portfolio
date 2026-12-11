export type Lang = "es" | "en";

/** Lo que dijo la evaluación posterior a la llamada sobre la cita. */
export type BookedFlag = "yes" | "no" | "not_asked";
/** Lo que respondió la herramienta de agendar durante la llamada. */
export type BookingToolStatus = "ok" | "error" | "none";

export interface CallRow {
  callId: string;
  startedAt: string;
  durationS: number;
  assistant: string;
  booked: BookedFlag;
  bookingTool: BookingToolStatus;
  transferred: boolean;
  transferReason: string;
  /** null = no aplica (no hubo transferencia) o no se sabe. */
  transferConnected: boolean | null;
  toolErrors: number;
  /** Veces que el agente repitió casi la misma frase seguida. */
  repeatedTurns: number;
}

export interface ParseError {
  line: number;
  message: string;
}

export interface ParseResult {
  rows: CallRow[];
  errors: ParseError[];
}

export interface Breakdown {
  assistant: string;
  calls: number;
  bookingRate: number;
  transferRate: number;
}

export interface Metrics {
  calls: number;
  avgDurationS: number;
  medianDurationS: number;
  /** El agente dijo "agendé" según la evaluación. */
  booked: number;
  /** Agendó y además la herramienta lo confirmó. */
  verifiedBooked: number;
  /** Dijo que agendó pero la herramienta no lo confirmó: citas fantasma. */
  ghostBookings: number;
  /** La herramienta agendó pero la evaluación no lo marcó: la métrica de negocio queda corta. */
  unmarkedBookings: number;
  bookingRate: number;
  verifiedBookingRate: number;
  transfers: number;
  transferRate: number;
  transferReasons: { reason: string; count: number }[];
  /** Se transfirió pero nadie contestó al otro lado. */
  failedTransfers: number;
  callsWithToolErrors: number;
  toolErrorRate: number;
  loopCalls: number;
  loopRate: number;
  /** Llamadas más cortas que el umbral: casi siempre cuelgan antes de hablar. */
  shortCalls: number;
  shortCallRate: number;
  byAssistant: Breakdown[];
}

export type Severity = "high" | "medium" | "low";

export interface Alert {
  id: string;
  severity: Severity;
  message: { es: string; en: string };
}

export interface Thresholds {
  toolErrorRate: number;
  loopRate: number;
  transferRate: number;
  shortCallRate: number;
  shortCallSeconds: number;
  loopTurns: number;
}
