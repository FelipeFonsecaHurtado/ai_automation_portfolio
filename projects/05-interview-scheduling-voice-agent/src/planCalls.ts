import type { CalendarEvent } from "./ics.ts";
import { toE164 } from "./phone.ts";
import { toIsoWithOffset } from "./timezone.ts";

// Convierte la agenda en un plan de llamadas: a quién llamar y a qué hora EXACTA.
// El marcador de una campaña solo recorre listas; aquí cada llamada se programa para el instante de la cita.

export interface ScheduledCall {
  /** Id estable (el UID de la cita): sirve para cancelar o mover la llamada si la cita cambia. */
  id: string;
  sequence: number;
  callAtUtc: string;
  /** La misma hora vista en la zona del candidato: la que se le dice en la llamada. */
  callAtLocal: string;
  name?: string;
  email?: string;
  phone: string;
}

export type SkipReason =
  | "sin-telefono"
  | "telefono-invalido"
  | "sin-hora"
  | "cancelada"
  | "ya-paso"
  | "recurrente"
  | "sin-id"
  | "duplicada";

export interface Skipped {
  id: string;
  reason: SkipReason;
  detail?: string;
}

export interface PlanOptions {
  now?: Date;
  /** Zona del candidato: en ella se escribe la hora que escuchará. CAMBIAR AQUÍ. */
  candidateTimeZone: string;
  defaultCountry?: "US" | "CO";
  /** Minutos de gracia: una cita que empezó hace menos de esto todavía se llama. */
  graceMinutes?: number;
  /** Segundos que se adelanta la llamada respecto a la hora de la cita (0 = justo a la hora). */
  leadSeconds?: number;
}

export interface Plan {
  calls: ScheduledCall[];
  skipped: Skipped[];
}

export function planCalls(events: CalendarEvent[], options: PlanOptions): Plan {
  const { now = new Date(), candidateTimeZone, defaultCountry = "US", graceMinutes = 5, leadSeconds = 0 } = options;
  const calls = new Map<string, ScheduledCall>();
  const skipped: Skipped[] = [];

  for (const e of events) {
    const id = e.uid || "(sin id)";
    const skip = (reason: SkipReason, detail?: string) => skipped.push({ id, reason, detail });

    if (!e.uid) { skip("sin-id"); continue; }
    if (e.status === "CANCELLED") { skip("cancelada"); continue; }
    if (e.recurring) { skip("recurrente", "Los eventos recurrentes no se expanden: crea las citas una por una"); continue; }
    if (!e.start) { skip("sin-hora"); continue; }
    if (!e.phone) { skip("sin-telefono"); continue; }
    const phone = toE164(e.phone, defaultCountry);
    if (!phone) { skip("telefono-invalido", e.phone); continue; }

    const callAt = new Date(e.start.getTime() - leadSeconds * 1000);
    if (callAt.getTime() < now.getTime() - graceMinutes * 60_000) { skip("ya-paso"); continue; }

    // Misma cita exportada dos veces (por ejemplo dos versiones): gana la de mayor SEQUENCE.
    const previous = calls.get(e.uid);
    if (previous && previous.sequence >= e.sequence) { skip("duplicada"); continue; }

    calls.set(e.uid, {
      id: e.uid,
      sequence: e.sequence,
      callAtUtc: callAt.toISOString(),
      callAtLocal: toIsoWithOffset(callAt, candidateTimeZone),
      name: e.attendeeName,
      email: e.attendeeEmail,
      phone,
    });
  }

  const sorted = [...calls.values()].sort((a, b) => a.callAtUtc.localeCompare(b.callAtUtc));
  return { calls: sorted, skipped };
}

export interface PlanDiff {
  create: ScheduledCall[];
  /** Llamadas que ya estaban programadas y ya no deben hacerse (cita cancelada o borrada). */
  cancel: ScheduledCall[];
  /** Citas que cambiaron de hora o de teléfono: hay que cancelar la llamada vieja y crear la nueva. */
  move: { from: ScheduledCall; to: ScheduledCall }[];
}

/** Compara el plan que ya está en marcha con el nuevo, para cancelar y reagendar sin duplicar llamadas. */
export function diffPlans(previous: ScheduledCall[], next: ScheduledCall[]): PlanDiff {
  const before = new Map(previous.map((c) => [c.id, c]));
  const after = new Map(next.map((c) => [c.id, c]));
  const diff: PlanDiff = { create: [], cancel: [], move: [] };

  for (const [id, to] of after) {
    const from = before.get(id);
    if (!from) diff.create.push(to);
    else if (from.callAtUtc !== to.callAtUtc || from.phone !== to.phone) diff.move.push({ from, to });
  }
  for (const [id, from] of before) if (!after.has(id)) diff.cancel.push(from);
  return diff;
}
