import { randomUUID } from "node:crypto";
import { resolveAppointment, resolveDoctor } from "./idRepair.ts";
import { prepareAppointment } from "./prepareAppointment.ts";
import { withRetry, type RetryOptions } from "./retry.ts";
import { ProviderError, type SchedulingProvider, type ToolResult } from "./types.ts";

export interface ToolContext {
  provider: SchedulingProvider;
  /** CAMBIAR AQUÍ: datos de la clínica que el agente puede decir en voz alta. */
  clinic: { name: string; timeZone: string };
  retry?: RetryOptions;
  now?: () => Date;
  newId?: () => string;
}

type Input = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

const NEEDS_HUMAN = { transferToHuman: true } as const;

function providerFailure(error: unknown, corrections: string[] = []): ToolResult {
  if (error instanceof ProviderError) {
    return {
      ok: false,
      code: error.status >= 500 ? "PROVEEDOR_NO_DISPONIBLE" : `PROVEEDOR_${error.status}`,
      message: error.message,
      corrections,
      ...NEEDS_HUMAN,
    };
  }
  throw error;
}

/** 1. Contexto: clínica, fecha de hoy y doctores disponibles (nombre y especialidad). */
export async function getClinicContext(ctx: ToolContext): Promise<ToolResult> {
  try {
    const doctors = await ctx.provider.listDoctors();
    const types = await ctx.provider.listAppointmentTypes();
    return {
      ok: true,
      data: {
        clinic: ctx.clinic.name,
        timeZone: ctx.clinic.timeZone,
        today: (ctx.now?.() ?? new Date()).toISOString(),
        doctors: doctors.map((d) => ({ id: d.id, name: d.name, specialty: d.specialty })),
        appointmentTypes: types.map((t) => ({ id: t.id, name: t.name, durationMinutes: t.durationMinutes })),
      },
    };
  } catch (e) {
    return providerFailure(e);
  }
}

/** 2. ID del doctor a partir del nombre que dijo el paciente. */
export async function getDoctorId(ctx: ToolContext, input: Input): Promise<ToolResult> {
  try {
    const doctors = await ctx.provider.listDoctors();
    const r = resolveDoctor(doctors, { name: str(input.doctorName) });
    if (!r.ok) return { ok: false, code: r.reason === "ambiguous" ? "DOCTOR_AMBIGUO" : "DOCTOR_NO_ENCONTRADO", message: r.note };
    return { ok: true, data: { doctorId: r.value.id, doctorName: r.value.name, specialty: r.value.specialty } };
  } catch (e) {
    return providerFailure(e);
  }
}

/** 3. Disponibilidad de un doctor en una fecha (YYYY-MM-DD). */
export async function checkAvailability(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const date = str(input.date);
  if (!date) return { ok: false, code: "FALTA_FECHA", message: "Falta la fecha (YYYY-MM-DD)" };
  try {
    const doctors = await ctx.provider.listDoctors();
    const r = resolveDoctor(doctors, { id: str(input.doctorId), name: str(input.doctorName) });
    if (!r.ok) return { ok: false, code: r.reason === "ambiguous" ? "DOCTOR_AMBIGUO" : "DOCTOR_NO_ENCONTRADO", message: r.note };
    const slots = await withRetry(() => ctx.provider.getAvailability(r.value.id, date), ctx.retry);
    return {
      ok: true,
      data: { doctorId: r.value.id, doctorName: r.value.name, date, slots },
      corrections: r.method === "exact" ? [] : [r.note],
    };
  } catch (e) {
    return providerFailure(e);
  }
}

/** 4. Disponibilidad de varios doctores a la vez (por ejemplo, "con cualquier cardiólogo"). */
export async function checkAvailabilityMultiple(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const date = str(input.date);
  const requested = Array.isArray(input.doctors) ? (input.doctors as Input[]) : [];
  if (!date || requested.length === 0) {
    return { ok: false, code: "FALTAN_DATOS", message: "Se necesita la fecha y al menos un doctor" };
  }
  try {
    const doctors = await ctx.provider.listDoctors();
    const corrections: string[] = [];
    const results: { doctorId: string; doctorName: string; slots: string[] }[] = [];
    const unresolved: string[] = [];
    for (const item of requested) {
      const r = resolveDoctor(doctors, { id: str(item.doctorId), name: str(item.doctorName) });
      if (!r.ok) {
        unresolved.push(str(item.doctorName) ?? str(item.doctorId) ?? "(sin dato)");
        continue;
      }
      if (r.method !== "exact") corrections.push(r.note);
      const slots = await withRetry(() => ctx.provider.getAvailability(r.value.id, date), ctx.retry);
      results.push({ doctorId: r.value.id, doctorName: r.value.name, slots });
    }
    if (results.length === 0) return { ok: false, code: "DOCTOR_NO_ENCONTRADO", message: "Ningún doctor pudo identificarse", corrections };
    return { ok: true, data: { date, results, unresolved }, corrections };
  } catch (e) {
    return providerFailure(e);
  }
}

/** 5. Buscar paciente por documento. */
export async function findPatient(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const document = str(input.document)?.replace(/\D/g, "");
  if (!document) return { ok: false, code: "FALTA_DOCUMENTO", message: "Falta el documento del paciente" };
  try {
    const patient = await ctx.provider.findPatient(document);
    return patient
      ? { ok: true, data: { found: true, patient } }
      : { ok: true, data: { found: false } };
  } catch (e) {
    return providerFailure(e);
  }
}

/**
 * 6. Crear paciente. Si el proveedor responde 409 ("ya existe"), NO es un fallo: puede pasar
 * cuando una primera creación quedó en cola y terminó después de que el agente reintentó.
 * Se busca al paciente de nuevo y se devuelve su ID.
 */
export async function createPatient(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const name = str(input.name);
  const document = str(input.document)?.replace(/\D/g, "");
  if (!name || !document) return { ok: false, code: "FALTAN_DATOS", message: "Se necesitan nombre y documento" };
  try {
    // Crear no es idempotente: si el 1.er intento se aplicó y respondió 5xx, el reintento recibe 409 (se maneja abajo).
    const patient = await withRetry(() => ctx.provider.createPatient({ name, document, phone: str(input.phone) }), ctx.retry);
    return { ok: true, data: { patientId: patient.id, alreadyExisted: false } };
  } catch (e) {
    if (e instanceof ProviderError && e.status === 409) {
      try {
        const existing = await ctx.provider.findPatient(document);
        if (existing) {
          return { ok: true, data: { patientId: existing.id, alreadyExisted: true }, corrections: ["409 tratado como 'ya existe'"] };
        }
      } catch (inner) {
        return providerFailure(inner);
      }
    }
    return providerFailure(e);
  }
}

/** 7. Buscar las citas de un paciente. */
export async function findAppointment(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const patientId = str(input.patientId);
  if (!patientId) return { ok: false, code: "FALTA_PACIENTE", message: "Falta el ID del paciente" };
  try {
    const appointments = await withRetry(() => ctx.provider.findAppointments(patientId), ctx.retry);
    return { ok: true, data: { appointments } };
  } catch (e) {
    return providerFailure(e);
  }
}

/**
 * 8. Crear cita.
 *  - Corrige el doctor y el tipo de cita contra el catálogo.
 *  - Genera el ID de la cita aquí, UNA sola vez. Como el proveedor actualiza (no duplica) cuando
 *    recibe el mismo ID, reintentar tras un error 5xx es seguro.
 *  - Si no hay una única respuesta, no adivina: devuelve el motivo y transfiere.
 */
export async function createAppointment(ctx: ToolContext, input: Input): Promise<ToolResult> {
  try {
    const [doctors, types] = await Promise.all([ctx.provider.listDoctors(), ctx.provider.listAppointmentTypes()]);
    const prepared = prepareAppointment(
      {
        patientId: str(input.patientId),
        doctorId: str(input.doctorId),
        doctorName: str(input.doctorName),
        appointmentTypeId: str(input.appointmentTypeId),
        start: str(input.start),
      },
      doctors,
      types,
      ctx.newId ?? randomUUID,
    );
    if (!prepared.ok) return prepared.result;

    const corrections = [...prepared.corrections];
    const saved = await withRetry(() => ctx.provider.upsertAppointment(prepared.appointment), {
      ...ctx.retry,
      onRetry: (error, attempt) => {
        corrections.push(`Reintento ${attempt} tras error ${error.status} del proveedor`);
        ctx.retry?.onRetry?.(error, attempt);
      },
    });
    return {
      ok: true,
      data: {
        appointmentId: saved.id,
        doctorName: prepared.doctorName,
        appointmentType: prepared.appointmentType,
        durationMinutes: prepared.durationMinutes,
        start: saved.start,
      },
      corrections,
    };
  } catch (e) {
    return providerFailure(e);
  }
}

/** Fecha YYYY-MM-DD de un instante, vista en la zona horaria de la clínica. */
export function dateInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

const summary = (a: { id: string; start: string }) => ({ appointmentId: a.id, start: a.start });

/**
 * 9. Cancelar cita.
 *  - El ID se busca solo entre las citas de ESE paciente: nunca se cancela la cita de otra persona.
 *  - Una cita que ya pasó no se cancela.
 *  - Es seguro reintentar: si el proveedor responde 404 (ya no existe, por ejemplo porque el 1.er intento
 *    se aplicó y devolvió 5xx), se devuelve éxito con alreadyCancelled: true.
 */
export async function cancelAppointment(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const patientId = str(input.patientId);
  if (!patientId) return { ok: false, code: "FALTA_PACIENTE", message: "Falta el ID del paciente" };
  try {
    const mine = await withRetry(() => ctx.provider.findAppointments(patientId), ctx.retry);
    const r = resolveAppointment(mine, str(input.appointmentId));
    if (!r.ok) {
      return { ok: false, code: r.reason === "ambiguous" ? "CITA_AMBIGUA" : "CITA_NO_ENCONTRADA", message: r.note, data: { appointments: mine.map(summary) } };
    }
    const now = ctx.now?.() ?? new Date();
    if (Date.parse(r.value.start) < now.getTime()) {
      return { ok: false, code: "CITA_PASADA", message: "La cita ya pasó y no se puede cancelar", data: { appointment: summary(r.value) } };
    }
    const corrections = r.method === "exact" ? [] : [r.note];
    let alreadyCancelled = false;
    try {
      await withRetry(() => ctx.provider.cancelAppointment(r.value.id), {
        ...ctx.retry,
        onRetry: (error, attempt) => {
          corrections.push(`Reintento ${attempt} tras error ${error.status} del proveedor`);
          ctx.retry?.onRetry?.(error, attempt);
        },
      });
    } catch (e) {
      if (!(e instanceof ProviderError && e.status === 404)) throw e;
      alreadyCancelled = true;
      corrections.push("404 tratado como 'ya cancelada'");
    }
    return { ok: true, data: { appointmentId: r.value.id, start: r.value.start, cancelled: true, alreadyCancelled }, corrections };
  } catch (e) {
    return providerFailure(e);
  }
}

/**
 * 10. Reagendar una cita.
 *  - Primero comprueba que el horario nuevo esté libre; si no lo está NO toca la cita actual y devuelve
 *    otros horarios del mismo día para ofrecer.
 *  - Mueve la cita con el mismo ID (el proveedor actualiza, no duplica): reintentar es seguro y nunca
 *    quedan dos citas ni ninguna.
 */
export async function rescheduleAppointment(ctx: ToolContext, input: Input): Promise<ToolResult> {
  const patientId = str(input.patientId);
  const newStart = str(input.newStart);
  if (!patientId || !newStart || Number.isNaN(Date.parse(newStart))) {
    return { ok: false, code: "FALTAN_DATOS", message: "Se necesitan patientId, appointmentId y newStart (ISO 8601 con zona horaria)" };
  }
  const now = (ctx.now?.() ?? new Date()).getTime();
  if (Date.parse(newStart) <= now) return { ok: false, code: "FECHA_PASADA", message: "El horario nuevo ya pasó" };
  try {
    const mine = await withRetry(() => ctx.provider.findAppointments(patientId), ctx.retry);
    const r = resolveAppointment(mine, str(input.appointmentId));
    if (!r.ok) {
      return { ok: false, code: r.reason === "ambiguous" ? "CITA_AMBIGUA" : "CITA_NO_ENCONTRADA", message: r.note, data: { appointments: mine.map(summary) } };
    }
    const current = r.value;
    if (Date.parse(current.start) < now) return { ok: false, code: "CITA_PASADA", message: "La cita ya pasó y no se puede reagendar" };
    const corrections = r.method === "exact" ? [] : [r.note];
    if (Date.parse(current.start) === Date.parse(newStart)) {
      return { ok: true, data: { appointmentId: current.id, start: current.start, changed: false }, corrections };
    }

    const date = dateInZone(newStart, ctx.clinic.timeZone);
    const slots = await withRetry(() => ctx.provider.getAvailability(current.doctorId, date), ctx.retry);
    if (!slots.some((s) => Date.parse(s) === Date.parse(newStart))) {
      return { ok: false, code: "HORARIO_NO_DISPONIBLE", message: "Ese horario no está libre; ofrece otro del mismo día", data: { date, alternatives: slots }, corrections };
    }

    const saved = await withRetry(() => ctx.provider.upsertAppointment({ ...current, start: newStart }), {
      ...ctx.retry,
      onRetry: (error, attempt) => {
        corrections.push(`Reintento ${attempt} tras error ${error.status} del proveedor`);
        ctx.retry?.onRetry?.(error, attempt);
      },
    });
    return { ok: true, data: { appointmentId: saved.id, previousStart: current.start, start: saved.start, changed: true }, corrections };
  } catch (e) {
    return providerFailure(e);
  }
}

export const TOOLS = {
  get_clinic_context: (ctx: ToolContext, _input: Input) => getClinicContext(ctx),
  get_doctor_id: getDoctorId,
  check_availability: checkAvailability,
  check_availability_multiple: checkAvailabilityMultiple,
  find_patient: findPatient,
  create_patient: createPatient,
  find_appointment: findAppointment,
  create_appointment: createAppointment,
  cancel_appointment: cancelAppointment,
  reschedule_appointment: rescheduleAppointment,
} as const;

export type ToolName = keyof typeof TOOLS;

export function isToolName(name: string): name is ToolName {
  return Object.hasOwn(TOOLS, name);
}
