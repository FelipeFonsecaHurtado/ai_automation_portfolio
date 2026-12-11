import { randomUUID } from "node:crypto";
import {
  ProviderError,
  type Appointment,
  type AppointmentType,
  type Doctor,
  type Patient,
  type SchedulingProvider,
} from "./types.ts";

// Proveedor de agenda simulado, en memoria. Todos los datos son ficticios.
// Sirve para correr las pruebas y la demo sin una agenda real, y permite inyectar fallas.

export const DEMO_DOCTORS: Doctor[] = [
  { id: "3f8a1c52-7d4e-4b19-a6c0-1e9d52b7f801", name: "Dra. Ana Martínez", specialty: "Medicina general" },
  { id: "9b2e47d0-15c3-4f8a-8e61-c3a7d90f2b14", name: "Dr. Luis Herrera", specialty: "Cardiología" },
  { id: "c4d9e6a3-80b1-47f2-9a5d-72e1b8c06f39", name: "Dra. Sofía Ramírez", specialty: "Dermatología" },
  { id: "e71f0b58-2a96-4c3d-b4e8-5d0a93c71e26", name: "Dr. Luis Hernández", specialty: "Pediatría" },
];

export const DEMO_APPOINTMENT_TYPES: AppointmentType[] = [
  { id: "a1b2c3d4-1111-4aaa-8bbb-0123456789ab", name: "Consulta general", durationMinutes: 30 },
  { id: "a1b2c3d4-2222-4ccc-9ddd-ba9876543210", name: "Control", durationMinutes: 20 },
  { id: "f0e1d2c3-3333-4eee-8fff-abcdef012345", name: "Primera vez especialista", durationMinutes: 45 },
];

export interface FakeProviderOptions {
  doctors?: Doctor[];
  types?: AppointmentType[];
  patients?: Patient[];
}

/** Falla programada: la N-ésima vez que se llama a un método, lanza un ProviderError. */
interface ScheduledFailure {
  method: keyof SchedulingProvider;
  status: number;
  times: number;
  /** true: la operación SÍ se aplica y aun así devuelve error (el caso peligroso para los reintentos). */
  applyBeforeFailing?: boolean;
}

export class FakeProvider implements SchedulingProvider {
  readonly doctors: Doctor[];
  readonly types: AppointmentType[];
  readonly patients = new Map<string, Patient>();
  readonly appointments = new Map<string, Appointment>();
  readonly calls: string[] = [];
  private failures: ScheduledFailure[] = [];

  constructor(options: FakeProviderOptions = {}) {
    this.doctors = options.doctors ?? DEMO_DOCTORS;
    this.types = options.types ?? DEMO_APPOINTMENT_TYPES;
    for (const p of options.patients ?? []) this.patients.set(p.document, p);
  }

  failNext(failure: ScheduledFailure): this {
    this.failures.push({ ...failure });
    return this;
  }

  private maybeFail(method: keyof SchedulingProvider): ScheduledFailure | undefined {
    this.calls.push(method);
    const f = this.failures.find((x) => x.method === method && x.times > 0);
    if (!f) return undefined;
    f.times -= 1;
    return f;
  }

  async listDoctors(): Promise<Doctor[]> {
    const f = this.maybeFail("listDoctors");
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    return this.doctors;
  }

  async listAppointmentTypes(): Promise<AppointmentType[]> {
    const f = this.maybeFail("listAppointmentTypes");
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    return this.types;
  }

  async getAvailability(doctorId: string, date: string): Promise<string[]> {
    const f = this.maybeFail("getAvailability");
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    if (!this.doctors.some((d) => d.id === doctorId)) throw new ProviderError(403, "Doctor no autorizado");
    const taken = new Set([...this.appointments.values()].filter((a) => a.doctorId === doctorId).map((a) => a.start));
    return ["09:00", "10:30", "14:00", "16:30"]
      .map((hhmm) => `${date}T${hhmm}:00-05:00`)
      .filter((slot) => !taken.has(slot));
  }

  async findPatient(document: string): Promise<Patient | null> {
    const f = this.maybeFail("findPatient");
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    return this.patients.get(document) ?? null;
  }

  async createPatient(input: { name: string; document: string; phone?: string }): Promise<Patient> {
    const f = this.maybeFail("createPatient");
    if (f?.applyBeforeFailing && !this.patients.has(input.document)) {
      this.patients.set(input.document, { id: randomUUID(), ...input });
    }
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    if (this.patients.has(input.document)) throw new ProviderError(409, "El paciente ya existe");
    const patient: Patient = { id: randomUUID(), ...input };
    this.patients.set(input.document, patient);
    return patient;
  }

  async findAppointments(patientId: string): Promise<Appointment[]> {
    const f = this.maybeFail("findAppointments");
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    return [...this.appointments.values()].filter((a) => a.patientId === patientId);
  }

  async upsertAppointment(appointment: Appointment): Promise<Appointment> {
    const f = this.maybeFail("upsertAppointment");
    if (f?.applyBeforeFailing) this.appointments.set(appointment.id, appointment);
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    if (!this.doctors.some((d) => d.id === appointment.doctorId)) throw new ProviderError(403, "Doctor no autorizado");
    if (!this.types.some((t) => t.id === appointment.appointmentTypeId)) throw new ProviderError(422, "Tipo de cita inválido");
    this.appointments.set(appointment.id, appointment); // mismo id: actualiza, no duplica
    return appointment;
  }

  async cancelAppointment(appointmentId: string): Promise<void> {
    const f = this.maybeFail("cancelAppointment");
    if (f?.applyBeforeFailing) this.appointments.delete(appointmentId);
    if (f) throw new ProviderError(f.status, "Error simulado del proveedor");
    if (!this.appointments.delete(appointmentId)) throw new ProviderError(404, "La cita no existe");
  }
}
