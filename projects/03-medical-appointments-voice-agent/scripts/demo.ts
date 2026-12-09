// Demo sin red: simula una llamada con errores típicos y muestra qué hace cada herramienta.
import { FakeProvider, DEMO_APPOINTMENT_TYPES, DEMO_DOCTORS } from "../src/fakeProvider.ts";
import { checkAvailability, createAppointment, createPatient, type ToolContext } from "../src/tools.ts";

const provider = new FakeProvider();
const ctx: ToolContext = {
  provider,
  clinic: { name: "Clínica Demo", timeZone: "America/Bogota" },
  retry: { baseDelayMs: 50 },
};
const show = (title: string, value: unknown) => console.log(`\n== ${title}\n${JSON.stringify(value, null, 2)}`);

// 1. El modelo copia mal el ID del doctor: se corrige por nombre.
show("Disponibilidad con ID de doctor mal copiado", await checkAvailability(ctx, {
  doctorId: "3f8a1c52-7d4e-4b19-a6c0-1e9d52b7f8ZZ",
  doctorName: "Dra. Ana Martínez",
  date: "2026-12-03",
}));

// 2. Paciente nuevo: el 1.er intento se aplica pero responde 504; el reintento recibe 409 y se trata como "ya existe".
provider.failNext({ method: "createPatient", status: 504, times: 1, applyBeforeFailing: true });
show("Crear paciente (504 y luego 409 -> 'ya existe')", await createPatient(ctx, { name: "Paciente Demo", document: "1000000001" }));

// 3. Agendar con tipo de cita mal copiado y un 500 del proveedor que sí se aplicó.
provider.failNext({ method: "upsertAppointment", status: 500, times: 1, applyBeforeFailing: true });
show("Agendar con corrección y reintento seguro", await createAppointment(ctx, {
  patientId: [...provider.patients.values()][0]?.id,
  doctorName: DEMO_DOCTORS[0]?.name,
  appointmentTypeId: DEMO_APPOINTMENT_TYPES[0]?.id.replace("1111", "1121"),
  start: "2026-12-03T10:30:00-05:00",
}));
console.log(`\nCitas guardadas en la agenda: ${provider.appointments.size} (si el reintento duplicara, serían 2)`);
