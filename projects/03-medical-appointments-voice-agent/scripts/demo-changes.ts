// Demo sin red: cancelar y reagendar con los problemas típicos (horario ocupado, ID mal copiado, 500 que sí se aplicó).
import { FakeProvider, DEMO_APPOINTMENT_TYPES, DEMO_DOCTORS } from "../src/fakeProvider.ts";
import { cancelAppointment, createAppointment, rescheduleAppointment, type ToolContext } from "../src/tools.ts";

const provider = new FakeProvider();
const ctx: ToolContext = {
  provider,
  clinic: { name: "Clínica Demo", timeZone: "America/Bogota" },
  retry: { baseDelayMs: 50 },
  now: () => new Date("2026-12-01T15:00:00Z"), // fecha fija: la demo sale siempre igual
};
const line = (r: { ok: boolean; code?: string }) => `ok=${r.ok}${r.code ? `  code=${r.code}` : ""}`;
const start = (id: string) => provider.appointments.get(id)?.start ?? "(no existe)";

const booked = await createAppointment(ctx, {
  patientId: "paciente-demo",
  doctorName: DEMO_DOCTORS[0]?.name,
  appointmentTypeId: DEMO_APPOINTMENT_TYPES[0]?.id,
  start: "2026-12-03T10:30:00-05:00",
});
const id = (booked.data as { appointmentId: string }).appointmentId;
console.log(`Cita creada: ${start(id)}\n`);

// Otra persona ya ocupa el horario al que se quiere pasar.
provider.appointments.set("cita-de-otra-persona", { ...provider.appointments.get(id)!, id: "cita-de-otra-persona", patientId: "otra-persona", start: "2026-12-04T14:00:00-05:00" });

const taken = await rescheduleAppointment(ctx, { patientId: "paciente-demo", appointmentId: id, newStart: "2026-12-04T14:00:00-05:00" });
console.log(`1. Reagendar a un horario ocupado\n   ${line(taken)}\n   la cita NO se movió: sigue en ${start(id)}\n`);

const moved = await rescheduleAppointment(ctx, { patientId: "paciente-demo", appointmentId: id, newStart: "2026-12-04T16:30:00-05:00" });
console.log(`2. Reagendar a un horario libre\n   ${line(moved)}\n   mismo ID, ahora en ${start(id)} (la agenda tiene ${provider.appointments.size} citas: la suya y la de la otra persona)\n`);

const other = await cancelAppointment(ctx, { patientId: "otro-paciente", appointmentId: id });
console.log(`3. Cancelar la cita de otra persona\n   ${line(other)}\n   la cita sigue ahí: ${start(id)}\n`);

const mangled = id.slice(0, -1) + (id.endsWith("0") ? "1" : "0");
provider.failNext({ method: "cancelAppointment", status: 500, times: 1, applyBeforeFailing: true });
const cancelled = await cancelAppointment(ctx, { patientId: "paciente-demo", appointmentId: mangled });
console.log("4. Cancelar con un ID mal copiado y un 500 que sí se aplicó");
console.log(`   ${line(cancelled)}`);
for (const c of cancelled.corrections ?? []) console.log(`   - ${c}`);
console.log(`   citas que quedan: ${[...provider.appointments.keys()].join(", ")}`);
