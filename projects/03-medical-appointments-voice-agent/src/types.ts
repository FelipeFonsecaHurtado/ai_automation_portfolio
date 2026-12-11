// Tipos compartidos. Todos los datos de ejemplo del proyecto son ficticios.

export interface Doctor {
  id: string; // UUID de 36 caracteres
  name: string;
  specialty: string;
}

export interface AppointmentType {
  id: string; // UUID de 36 caracteres
  name: string;
  durationMinutes: number;
}

export interface Patient {
  id: string;
  name: string;
  document: string; // documento de identidad
  phone?: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentTypeId: string;
  start: string; // ISO 8601 con zona horaria
}

/** Error del proveedor de agenda, con el código HTTP para decidir si se reintenta. */
export class ProviderError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
  }
}

/** Contrato que debe cumplir el proveedor de agenda (la API REST real o la simulada). */
export interface SchedulingProvider {
  listDoctors(): Promise<Doctor[]>;
  listAppointmentTypes(): Promise<AppointmentType[]>;
  getAvailability(doctorId: string, date: string): Promise<string[]>;
  findPatient(document: string): Promise<Patient | null>;
  /** Lanza ProviderError(409) si el documento ya existe. */
  createPatient(input: { name: string; document: string; phone?: string }): Promise<Patient>;
  findAppointments(patientId: string): Promise<Appointment[]>;
  /** Crea la cita, o la actualiza si ya existe una con el mismo id (no duplica). */
  upsertAppointment(appointment: Appointment): Promise<Appointment>;
  /** Cancela la cita. Lanza ProviderError(404) si ya no existe (la herramienta lo trata como "ya cancelada"). */
  cancelAppointment(appointmentId: string): Promise<void>;
}

/** Forma común de respuesta de todas las herramientas. */
export interface ToolResult<T = unknown> {
  ok: boolean;
  data?: T;
  /** Código corto para que el prompt del agente decida qué decir o si transferir. */
  code?: string;
  message?: string;
  /** Correcciones aplicadas a los datos que mandó el modelo (para el log). */
  corrections?: string[];
  /** true cuando el agente debe transferir a una persona. */
  transferToHuman?: boolean;
}
