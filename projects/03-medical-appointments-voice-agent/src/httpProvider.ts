import {
  ProviderError,
  type Appointment,
  type AppointmentType,
  type Doctor,
  type Patient,
  type SchedulingProvider,
} from "./types.ts";

/**
 * Cliente de ejemplo para la API REST de un proveedor de agenda médica.
 * CAMBIAR AQUÍ: las rutas y los nombres de campos de cada petición dependen de tu proveedor.
 * Lo importante es que todo error HTTP se convierta en ProviderError con su código,
 * porque de eso depende qué se reintenta.
 */
export interface HttpProviderOptions {
  baseUrl: string; // CAMBIAR AQUÍ: por ejemplo https://api.tu-proveedor.example/v1
  apiKey: string; // CAMBIAR AQUÍ: se lee de una variable de entorno, nunca del código
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class HttpProvider implements SchedulingProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HttpProviderOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async request<T>(method: string, path: string, body?: unknown, allow404 = false): Promise<T | null> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // Sin respuesta (red caída o tiempo agotado): se trata como falla del proveedor (se puede reintentar).
      throw new ProviderError(503, `Sin respuesta del proveedor: ${(error as Error).message}`);
    }
    if (allow404 && response.status === 404) return null;
    if (!response.ok) {
      throw new ProviderError(response.status, `El proveedor respondió ${response.status} en ${method} ${path}`);
    }
    return (await response.json()) as T;
  }

  async listDoctors() {
    return (await this.request<Doctor[]>("GET", "/doctors")) ?? []; // CAMBIAR AQUÍ
  }
  async listAppointmentTypes() {
    return (await this.request<AppointmentType[]>("GET", "/appointment-types")) ?? []; // CAMBIAR AQUÍ
  }
  async getAvailability(doctorId: string, date: string) {
    return (await this.request<string[]>("GET", `/doctors/${encodeURIComponent(doctorId)}/availability?date=${encodeURIComponent(date)}`)) ?? [];
  }
  async findPatient(document: string) {
    return this.request<Patient>("GET", `/patients?document=${encodeURIComponent(document)}`, undefined, true);
  }
  async createPatient(input: { name: string; document: string; phone?: string }) {
    return (await this.request<Patient>("POST", "/patients", input)) as Patient;
  }
  async findAppointments(patientId: string) {
    return (await this.request<Appointment[]>("GET", `/patients/${encodeURIComponent(patientId)}/appointments`)) ?? [];
  }
  async upsertAppointment(appointment: Appointment) {
    // PUT con el id en la ruta: si ya existe se actualiza, así el reintento no duplica la cita.
    return (await this.request<Appointment>("PUT", `/appointments/${encodeURIComponent(appointment.id)}`, appointment)) as Appointment;
  }
  async cancelAppointment(appointmentId: string) {
    // CAMBIAR AQUÍ: algunos proveedores cancelan con DELETE y otros con un cambio de estado (PATCH).
    // Un 404 significa que la cita ya no existe y se conserva como ProviderError(404).
    await this.request("DELETE", `/appointments/${encodeURIComponent(appointmentId)}`);
  }
}
