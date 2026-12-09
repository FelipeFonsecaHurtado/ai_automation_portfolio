import { resolveAppointmentType, resolveDoctor } from "./idRepair.ts";
import type { Appointment, AppointmentType, Doctor, ToolResult } from "./types.ts";

export interface BookingInput {
  patientId?: string;
  doctorId?: string;
  doctorName?: string;
  appointmentTypeId?: string;
  start?: string;
}

export type PreparedBooking =
  | {
      ok: true;
      appointment: Appointment;
      doctorName: string;
      appointmentType: string;
      durationMinutes: number;
      corrections: string[];
    }
  | { ok: false; result: ToolResult };

const clean = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/**
 * Parte "pura" de create_appointment: valida, corrige doctor y tipo de cita contra los catálogos y arma
 * la cita con un ID generado una sola vez. No llama a ninguna API, por eso se puede usar tal cual dentro
 * de un nodo Code de n8n (ver scripts/build-n8n.mjs) y también desde src/tools.ts.
 */
export function prepareAppointment(
  input: BookingInput,
  doctors: Doctor[],
  types: AppointmentType[],
  newId: () => string,
): PreparedBooking {
  const patientId = clean(input.patientId);
  const start = clean(input.start);
  if (!patientId || !start || Number.isNaN(Date.parse(start))) {
    return {
      ok: false,
      result: { ok: false, code: "FALTAN_DATOS", message: "Se necesitan patientId y start (ISO 8601 con zona horaria)" },
    };
  }

  const corrections: string[] = [];

  const doctor = resolveDoctor(doctors, { id: clean(input.doctorId), name: clean(input.doctorName) });
  if (!doctor.ok) {
    return {
      ok: false,
      result: {
        ok: false,
        code: doctor.reason === "ambiguous" ? "DOCTOR_AMBIGUO" : "DOCTOR_NO_ENCONTRADO",
        message: doctor.note,
        transferToHuman: true,
      },
    };
  }
  if (doctor.method !== "exact") corrections.push(doctor.note);

  const type = resolveAppointmentType(types, clean(input.appointmentTypeId));
  if (!type.ok) {
    return {
      ok: false,
      result: {
        ok: false,
        code: type.reason === "ambiguous" ? "TIPO_CITA_AMBIGUO" : "TIPO_CITA_NO_ENCONTRADO",
        message: type.note,
        corrections,
        transferToHuman: true,
      },
    };
  }
  if (type.method !== "exact") corrections.push(type.note);

  return {
    ok: true,
    appointment: {
      id: newId(),
      patientId,
      doctorId: doctor.value.id,
      appointmentTypeId: type.value.id,
      start,
    },
    doctorName: doctor.value.name,
    appointmentType: type.value.name,
    durationMinutes: type.value.durationMinutes,
    corrections,
  };
}
