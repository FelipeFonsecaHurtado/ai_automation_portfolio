import type { Appointment, AppointmentType, Doctor } from "./types.ts";
import { levenshtein, normalizeName } from "./similarity.ts";

// Los modelos de lenguaje copian mal los identificadores largos (UUID de 36 caracteres):
// cambian un carácter, mezclan el inicio de uno con el final de otro o inventan uno.
// En vez de confiar en el ID, estas funciones lo validan contra el catálogo real y lo corrigen
// cuando hay una única respuesta posible. Si hay duda, marcan el caso como ambiguo: no adivinan.

export type RepairMethod = "exact" | "by-name" | "fuzzy" | "partial";

export type RepairResult<T> =
  | { ok: true; value: T; method: RepairMethod; note: string }
  | { ok: false; reason: "ambiguous" | "not-found"; note: string };

/** Máxima distancia de edición para aceptar un ID "casi igual". */
export const MAX_ID_DISTANCE = 3;
/** Caracteres del inicio y del final que se comparan cuando el ID no está completo. */
export const PREFIX_LENGTH = 8;
export const SUFFIX_LENGTH = 12;

/**
 * Doctor: primero por ID exacto; si no existe, por nombre (exacto o, si es único, parcial).
 * Por eso la herramienta recibe siempre el ID y también el nombre.
 */
export function resolveDoctor(
  catalog: Doctor[],
  input: { id?: string | null; name?: string | null },
): RepairResult<Doctor> {
  const id = input.id?.trim();
  if (id) {
    const byId = catalog.find((d) => d.id === id);
    if (byId) return { ok: true, value: byId, method: "exact", note: "ID de doctor válido" };
  }

  const name = input.name ? normalizeName(input.name) : "";
  if (name) {
    const exact = catalog.filter((d) => normalizeName(d.name) === name);
    if (exact.length === 1 && exact[0]) {
      return { ok: true, value: exact[0], method: "by-name", note: `ID de doctor corregido por nombre "${input.name}"` };
    }
    if (exact.length === 0) {
      const partial = catalog.filter((d) => {
        const n = normalizeName(d.name);
        return n.includes(name) || name.includes(n);
      });
      if (partial.length === 1 && partial[0]) {
        return { ok: true, value: partial[0], method: "by-name", note: `ID de doctor corregido por nombre parcial "${input.name}"` };
      }
      if (partial.length > 1) {
        return { ok: false, reason: "ambiguous", note: `El nombre "${input.name}" coincide con ${partial.length} doctores` };
      }
    } else {
      return { ok: false, reason: "ambiguous", note: `El nombre "${input.name}" coincide con ${exact.length} doctores` };
    }
  }
  return { ok: false, reason: "not-found", note: "No se encontró el doctor por ID ni por nombre" };
}

/**
 * Tipo de cita, en tres niveles:
 *  1. coincidencia exacta;
 *  2. el único tipo a no más de MAX_ID_DISTANCE caracteres de diferencia;
 *  3. coincidencia por los primeros PREFIX_LENGTH o los últimos SUFFIX_LENGTH caracteres.
 * Si el inicio y el final apuntan a tipos distintos, es ambiguo.
 */
export function resolveAppointmentType(
  catalog: AppointmentType[],
  inputId: string | null | undefined,
): RepairResult<AppointmentType> {
  const id = inputId?.trim() ?? "";
  if (!id) return { ok: false, reason: "not-found", note: "No llegó ID de tipo de cita" };

  const exact = catalog.find((t) => t.id === id);
  if (exact) return { ok: true, value: exact, method: "exact", note: "ID de tipo de cita válido" };

  const close = catalog.filter((t) => levenshtein(t.id, id) <= MAX_ID_DISTANCE);
  if (close.length === 1 && close[0]) {
    return { ok: true, value: close[0], method: "fuzzy", note: `ID de tipo de cita corregido (diferencia de ${levenshtein(close[0].id, id)} caracteres)` };
  }
  if (close.length > 1) {
    return { ok: false, reason: "ambiguous", note: "El ID se parece a más de un tipo de cita" };
  }

  const byStart = id.length >= PREFIX_LENGTH ? catalog.filter((t) => t.id.startsWith(id.slice(0, PREFIX_LENGTH))) : [];
  const byEnd = id.length >= SUFFIX_LENGTH ? catalog.filter((t) => t.id.endsWith(id.slice(-SUFFIX_LENGTH))) : [];

  if (byStart.length > 0 && byEnd.length > 0) {
    const startIds = new Set(byStart.map((t) => t.id));
    const common = byEnd.filter((t) => startIds.has(t.id));
    if (common.length === 1 && common[0]) {
      return { ok: true, value: common[0], method: "partial", note: "ID de tipo de cita corregido por inicio y final" };
    }
    return { ok: false, reason: "ambiguous", note: "El inicio y el final del ID apuntan a tipos de cita distintos" };
  }
  const single = byStart.length === 1 ? byStart[0] : byEnd.length === 1 ? byEnd[0] : undefined;
  const others = byStart.length + byEnd.length;
  if (single && others === 1) {
    return { ok: true, value: single, method: "partial", note: "ID de tipo de cita corregido por inicio o por final" };
  }
  if (others > 0) return { ok: false, reason: "ambiguous", note: "Más de un tipo de cita coincide parcialmente" };

  return { ok: false, reason: "not-found", note: "El ID no corresponde a ningún tipo de cita" };
}

/**
 * Cita del paciente: el ID que dijo el modelo se busca SOLO entre las citas de ese paciente
 * (así nunca se toca la cita de otra persona), con los mismos tres niveles que el tipo de cita.
 */
export function resolveAppointment(
  appointments: Appointment[],
  inputId: string | null | undefined,
): RepairResult<Appointment> {
  const id = inputId?.trim() ?? "";
  if (!id) return { ok: false, reason: "not-found", note: "No llegó el ID de la cita" };

  const exact = appointments.find((a) => a.id === id);
  if (exact) return { ok: true, value: exact, method: "exact", note: "ID de cita válido" };

  const close = appointments.filter((a) => levenshtein(a.id, id) <= MAX_ID_DISTANCE);
  if (close.length === 1 && close[0]) {
    return { ok: true, value: close[0], method: "fuzzy", note: `ID de cita corregido (diferencia de ${levenshtein(close[0].id, id)} caracteres)` };
  }
  if (close.length > 1) return { ok: false, reason: "ambiguous", note: "El ID se parece a más de una cita del paciente" };

  const byStart = id.length >= PREFIX_LENGTH ? appointments.filter((a) => a.id.startsWith(id.slice(0, PREFIX_LENGTH))) : [];
  const byEnd = id.length >= SUFFIX_LENGTH ? appointments.filter((a) => a.id.endsWith(id.slice(-SUFFIX_LENGTH))) : [];
  const both = byStart.filter((a) => byEnd.some((b) => b.id === a.id));
  if (byStart.length > 0 && byEnd.length > 0) {
    if (both.length === 1 && both[0]) return { ok: true, value: both[0], method: "partial", note: "ID de cita corregido por inicio y final" };
    return { ok: false, reason: "ambiguous", note: "El inicio y el final del ID apuntan a citas distintas" };
  }
  const single = byStart.length === 1 ? byStart[0] : byEnd.length === 1 ? byEnd[0] : undefined;
  if (single && byStart.length + byEnd.length === 1) {
    return { ok: true, value: single, method: "partial", note: "ID de cita corregido por inicio o por final" };
  }
  if (byStart.length + byEnd.length > 0) return { ok: false, reason: "ambiguous", note: "Más de una cita coincide parcialmente" };
  return { ok: false, reason: "not-found", note: "El ID no corresponde a ninguna cita de este paciente" };
}
