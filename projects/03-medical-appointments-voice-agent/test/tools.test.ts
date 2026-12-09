import { test } from "node:test";
import assert from "node:assert/strict";
import { FakeProvider, DEMO_APPOINTMENT_TYPES as TYPES, DEMO_DOCTORS as DOCTORS } from "../src/fakeProvider.ts";
import {
  checkAvailability,
  checkAvailabilityMultiple,
  createAppointment,
  createPatient,
  findAppointment,
  findPatient,
  getClinicContext,
  getDoctorId,
  type ToolContext,
} from "../src/tools.ts";

const [martinez, herrera] = DOCTORS;
const [general, , specialist] = TYPES;

function setup(provider = new FakeProvider()) {
  const ctx: ToolContext = {
    provider,
    clinic: { name: "Clínica Demo", timeZone: "America/Bogota" },
    retry: { sleep: async () => {} },
    now: () => new Date("2026-12-01T15:00:00Z"),
    newId: () => "11111111-2222-4333-8444-555555555555",
  };
  return { provider, ctx };
}

const booking = {
  patientId: "p-1",
  doctorId: martinez!.id,
  doctorName: martinez!.name,
  appointmentTypeId: general!.id,
  start: "2026-12-03T10:30:00-05:00",
};

test("get_clinic_context devuelve clínica, fecha y catálogos", async () => {
  const { ctx } = setup();
  const r = await getClinicContext(ctx);
  assert.ok(r.ok);
  const data = r.data as { clinic: string; doctors: unknown[]; appointmentTypes: unknown[] };
  assert.equal(data.clinic, "Clínica Demo");
  assert.equal(data.doctors.length, DOCTORS.length);
  assert.equal(data.appointmentTypes.length, TYPES.length);
});

test("get_doctor_id: nombre -> ID, y ambiguo si hay dos coincidencias", async () => {
  const { ctx } = setup();
  const ok = await getDoctorId(ctx, { doctorName: "Dra. Sofía Ramírez" });
  assert.ok(ok.ok);
  const ambiguous = await getDoctorId(ctx, { doctorName: "Dr. Luis" });
  assert.equal(ambiguous.code, "DOCTOR_AMBIGUO");
});

test("check_availability corrige el doctor con un ID mal copiado", async () => {
  const { ctx } = setup();
  const r = await checkAvailability(ctx, { doctorId: "mal-copiado", doctorName: "Ana Martínez", date: "2026-12-03" });
  assert.ok(r.ok);
  assert.equal((r.data as { doctorId: string }).doctorId, martinez!.id);
  assert.equal(r.corrections?.length, 1);
});

test("check_availability reintenta un 502 y devuelve los horarios", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "getAvailability", status: 502, times: 1 });
  const r = await checkAvailability(ctx, { doctorId: herrera!.id, date: "2026-12-03" });
  assert.ok(r.ok);
  assert.equal(provider.calls.filter((c) => c === "getAvailability").length, 2);
});

test("check_availability_multiple junta varios doctores e informa los que no encontró", async () => {
  const { ctx } = setup();
  const r = await checkAvailabilityMultiple(ctx, {
    date: "2026-12-03",
    doctors: [{ doctorName: "Herrera" }, { doctorName: "Dra. Ana Martínez" }, { doctorName: "Nadie Inexistente" }],
  });
  assert.ok(r.ok);
  const data = r.data as { results: unknown[]; unresolved: string[] };
  assert.equal(data.results.length, 2);
  assert.deepEqual(data.unresolved, ["Nadie Inexistente"]);
});

test("find_patient normaliza el documento (quita puntos y espacios)", async () => {
  const { ctx, provider } = setup(new FakeProvider({ patients: [{ id: "p-9", name: "Paciente Demo", document: "1234567890" }] }));
  const r = await findPatient(ctx, { document: "1.234.567.890" });
  assert.ok(r.ok);
  assert.equal((r.data as { found: boolean }).found, true);
  assert.ok(provider.patients.size === 1);
});

test("create_patient crea uno nuevo", async () => {
  const { ctx } = setup();
  const r = await createPatient(ctx, { name: "Paciente Demo", document: "555", phone: "+570000000000" });
  assert.ok(r.ok);
  assert.equal((r.data as { alreadyExisted: boolean }).alreadyExisted, false);
});

test("create_patient: si el 1.er intento se aplicó y dio 5xx, el reintento recibe 409 y se devuelve el ID existente", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "createPatient", status: 504, times: 1, applyBeforeFailing: true });
  const r = await createPatient(ctx, { name: "Paciente Demo", document: "777" });
  assert.ok(r.ok, JSON.stringify(r));
  const data = r.data as { patientId: string; alreadyExisted: boolean };
  assert.equal(data.alreadyExisted, true);
  assert.equal(data.patientId, provider.patients.get("777")!.id);
  assert.equal(provider.patients.size, 1);
});

test("create_patient: un 409 directo se trata como 'ya existe'", async () => {
  const { ctx } = setup(new FakeProvider({ patients: [{ id: "p-5", name: "Paciente Demo", document: "888" }] }));
  const r = await createPatient(ctx, { name: "Paciente Demo", document: "888" });
  assert.ok(r.ok);
  assert.equal((r.data as { patientId: string }).patientId, "p-5");
});

test("create_patient: un 403 no se reintenta ni se confunde con 'ya existe'", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "createPatient", status: 403, times: 3 });
  const r = await createPatient(ctx, { name: "Paciente Demo", document: "999" });
  assert.equal(r.code, "PROVEEDOR_403");
  assert.equal(provider.calls.filter((c) => c === "createPatient").length, 1);
});

test("create_appointment: caso feliz sin correcciones", async () => {
  const { ctx, provider } = setup();
  const r = await createAppointment(ctx, booking);
  assert.ok(r.ok);
  assert.deepEqual(r.corrections, []);
  assert.equal(provider.appointments.size, 1);
  assert.equal(provider.appointments.get("11111111-2222-4333-8444-555555555555")?.doctorId, martinez!.id);
});

test("create_appointment: corrige doctor y tipo de cita mal copiados", async () => {
  const { ctx, provider } = setup();
  const r = await createAppointment(ctx, {
    ...booking,
    doctorId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    appointmentTypeId: general!.id.replace("1111", "1121"),
  });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.corrections?.length, 2);
  const saved = [...provider.appointments.values()][0]!;
  assert.equal(saved.doctorId, martinez!.id);
  assert.equal(saved.appointmentTypeId, general!.id);
});

test("create_appointment: tipo ambiguo no adivina, no escribe y transfiere", async () => {
  const { ctx, provider } = setup();
  const r = await createAppointment(ctx, { ...booking, appointmentTypeId: "f0e1d2c3-9999-4zzz-8yyy-0123456789ab" });
  assert.equal(r.ok, false);
  assert.equal(r.code, "TIPO_CITA_AMBIGUO");
  assert.equal(r.transferToHuman, true);
  assert.equal(provider.appointments.size, 0);
});

test("create_appointment: tras un 500 que SÍ se aplicó, el reintento no duplica la cita", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "upsertAppointment", status: 500, times: 1, applyBeforeFailing: true });
  const r = await createAppointment(ctx, booking);
  assert.ok(r.ok);
  assert.equal(provider.appointments.size, 1);
  assert.equal(provider.calls.filter((c) => c === "upsertAppointment").length, 2);
  assert.ok(r.corrections?.some((c) => c.startsWith("Reintento 1")));
});

test("create_appointment: un 403 del proveedor no se reintenta y transfiere", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "upsertAppointment", status: 403, times: 5 });
  const r = await createAppointment(ctx, booking);
  assert.equal(r.ok, false);
  assert.equal(r.code, "PROVEEDOR_403");
  assert.equal(r.transferToHuman, true);
  assert.equal(provider.calls.filter((c) => c === "upsertAppointment").length, 1);
});

test("create_appointment: si el proveedor sigue caído, se rinde y transfiere", async () => {
  const { ctx, provider } = setup();
  provider.failNext({ method: "upsertAppointment", status: 503, times: 10 });
  const r = await createAppointment(ctx, booking);
  assert.equal(r.code, "PROVEEDOR_NO_DISPONIBLE");
  assert.equal(r.transferToHuman, true);
  assert.equal(provider.calls.filter((c) => c === "upsertAppointment").length, 3);
});

test("create_appointment: valida los datos de entrada", async () => {
  const { ctx } = setup();
  assert.equal((await createAppointment(ctx, { ...booking, start: "mañana" })).code, "FALTAN_DATOS");
  assert.equal((await createAppointment(ctx, { ...booking, patientId: "" })).code, "FALTAN_DATOS");
});

test("find_appointment devuelve las citas del paciente", async () => {
  const { ctx } = setup();
  await createAppointment(ctx, booking);
  const r = await findAppointment(ctx, { patientId: "p-1" });
  assert.ok(r.ok);
  assert.equal((r.data as { appointments: unknown[] }).appointments.length, 1);
  assert.ok(specialist);
});
