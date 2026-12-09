// Cruce de "citas que el agente dijo que agendó" contra "citas que existen en el calendario".
// Lección: una ejecución fallida no siempre significa una cita perdida (el agente puede reintentar y
// lograrlo), y una ejecución exitosa tampoco garantiza que la cita exista. La fuente confiable es el calendario.

export interface PromisedAppointment {
  name?: string;
  phone?: string;
  email?: string;
  scheduledAt: string; // ISO 8601 con zona horaria
}

export interface CalendarEvent {
  phone?: string;
  email?: string;
  start: string; // ISO 8601 con zona horaria
}

export interface ReconcileOptions {
  /** Diferencia máxima, en minutos, entre la hora prometida y la del calendario. */
  toleranceMinutes?: number;
  now?: Date;
}

export type Priority = "hoy" | "próxima" | "pasada";

export interface MissingAppointment extends PromisedAppointment {
  priority: Priority;
}

export interface ReconcileResult {
  matched: PromisedAppointment[];
  /** El contacto sí tiene cita en el calendario, pero a otra hora: hay que confirmar con la persona. */
  toVerify: (PromisedAppointment & { calendarStart: string })[];
  /** Prometidas que no aparecen en el calendario: a estas hay que llamar. */
  missing: MissingAppointment[];
  duplicatesRemoved: number;
}

/** Deja solo los últimos 10 dígitos: +57 300 123 4567, (300) 123-4567 y 3001234567 quedan iguales. */
export function normalizePhone(value: string | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : "";
}

export function normalizeEmail(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

const sameContact = (a: { phone?: string; email?: string }, b: { phone?: string; email?: string }): boolean => {
  const pa = normalizePhone(a.phone);
  const pb = normalizePhone(b.phone);
  const ea = normalizeEmail(a.email);
  const eb = normalizeEmail(b.email);
  return (pa !== "" && pa === pb) || (ea !== "" && ea === eb);
};

function dayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function reconcile(
  promised: PromisedAppointment[],
  calendar: CalendarEvent[],
  options: ReconcileOptions & { timeZone?: string } = {},
): ReconcileResult {
  const { toleranceMinutes = 120, now = new Date(), timeZone = "UTC" } = options;
  const toleranceMs = toleranceMinutes * 60_000;

  // 1. Quitar duplicados: la misma persona prometida dos veces para la misma hora cuenta una sola vez.
  const seen = new Set<string>();
  const unique: PromisedAppointment[] = [];
  for (const p of promised) {
    const contact = normalizePhone(p.phone) || normalizeEmail(p.email);
    const key = `${contact}|${new Date(p.scheduledAt).getTime()}`;
    if (contact && seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }

  const matched: PromisedAppointment[] = [];
  const toVerify: ReconcileResult["toVerify"] = [];
  const missing: MissingAppointment[] = [];

  for (const p of unique) {
    const when = new Date(p.scheduledAt).getTime();
    const events = calendar.filter((e) => sameContact(p, e));
    const exact = events.find((e) => Math.abs(new Date(e.start).getTime() - when) <= toleranceMs);
    if (exact) {
      matched.push(p);
    } else if (events.length > 0 && events[0]) {
      toVerify.push({ ...p, calendarStart: events[0].start });
    } else {
      const sameDay = dayKey(new Date(p.scheduledAt), timeZone) === dayKey(now, timeZone);
      const priority: Priority = sameDay ? "hoy" : when < now.getTime() ? "pasada" : "próxima";
      missing.push({ ...p, priority });
    }
  }

  const rank: Record<Priority, number> = { hoy: 0, próxima: 1, pasada: 2 };
  missing.sort((a, b) => rank[a.priority] - rank[b.priority] || Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
  return { matched, toVerify, missing, duplicatesRemoved: promised.length - unique.length };
}
