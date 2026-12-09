// Herramienta de reserva para el agente de voz: devuelve la respuesta REAL del calendario.
//
// Problema que resuelve: si la herramienta llama al flujo sin esperar su resultado, el agente recibe una
// respuesta vacía y confirma citas que el calendario rechazó. Aquí la respuesta es siempre explícita
// (confirmada o no) y viene con una instrucción pensada para el modelo.

export interface BookingRequest {
  /** Horario exacto elegido, ISO 8601 con zona. Debe ser uno de los que devolvió la consulta de disponibilidad. */
  slot: string;
  candidate: { name: string; email: string; phone?: string };
}

/** Una cuenta del calendario. book() devuelve el código HTTP; puede lanzar si no hubo respuesta. */
export interface CalendarAccount {
  name: string;
  book(request: BookingRequest, signal: AbortSignal): Promise<{ status: number; eventId?: string }>;
}

export interface BookingOptions {
  /** Horarios que devolvió la consulta de disponibilidad (ISO 8601). */
  availableSlots: string[];
  /** Orden de intento: la principal y, después, la de respaldo. */
  accounts: CalendarAccount[];
  /** Tiempo total máximo. El agente de voz espera 15 s por herramienta; deja margen. */
  deadlineMs?: number;
}

export type BookingCode =
  | "RESERVADA"
  | "HORARIO_NO_OFRECIDO"
  | "HORARIO_OCUPADO"
  | "DATOS_RECHAZADOS"
  | "ERROR_TECNICO";

export interface BookingResult {
  confirmed: boolean;
  code: BookingCode;
  /** Texto para el modelo: qué decirle al candidato y qué NO hacer. */
  agentMessage: string;
  eventId?: string;
  usedAccount?: string;
  /** Rastro para el registro (no se le dice al candidato). */
  attempts: { account: string; status: number | "sin-respuesta" }[];
}

const instant = (iso: string) => new Date(iso).getTime();

export async function bookInterview(request: BookingRequest, options: BookingOptions): Promise<BookingResult> {
  const { availableSlots, accounts, deadlineMs = 12_000 } = options;
  const attempts: BookingResult["attempts"] = [];

  // 1. El horario debe ser uno de los ofrecidos. Se comparan instantes, no texto.
  const wanted = instant(request.slot);
  if (Number.isNaN(wanted) || !availableSlots.some((s) => instant(s) === wanted)) {
    return {
      confirmed: false,
      code: "HORARIO_NO_OFRECIDO",
      agentMessage:
        "NO confirmes la cita. Ese horario no está en la disponibilidad. Usa exactamente uno de los horarios que devolvió la consulta de disponibilidad y ofrécelos de nuevo al candidato.",
      attempts,
    };
  }

  // 2. Intentar con cada cuenta dentro del tiempo total.
  const started = Date.now();
  for (const account of accounts) {
    const remaining = deadlineMs - (Date.now() - started);
    if (remaining <= 0) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let status: number | "sin-respuesta";
    let eventId: string | undefined;
    try {
      const response = await account.book(request, controller.signal);
      status = response.status;
      eventId = response.eventId;
    } catch {
      status = "sin-respuesta";
    } finally {
      clearTimeout(timer);
    }
    attempts.push({ account: account.name, status });

    if (typeof status === "number" && status >= 200 && status < 300) {
      return {
        confirmed: true,
        code: "RESERVADA",
        agentMessage: "Cita reservada. Ya puedes confirmársela al candidato y despedirte.",
        eventId,
        usedAccount: account.name,
        attempts,
      };
    }

    // Un 4xx (salvo 429) es un rechazo de la petición: probar otra cuenta o reintentar no lo arregla,
    // y repetirlo solo hace esperar al candidato. Se corta aquí.
    if (typeof status === "number" && status === 409) {
      return {
        confirmed: false,
        code: "HORARIO_OCUPADO",
        agentMessage:
          "NO confirmes la cita: ese horario acaba de ocuparse. Disculpa con el candidato y ofrécele otro de los horarios disponibles.",
        attempts,
      };
    }
    if (typeof status === "number" && status >= 400 && status < 500 && status !== 429) {
      return {
        confirmed: false,
        code: "DATOS_RECHAZADOS",
        agentMessage:
          "NO confirmes la cita. El calendario rechazó los datos. Verifica con el candidato su nombre y su correo y vuelve a intentar una sola vez; si falla, ofrece que una persona lo contacte.",
        attempts,
      };
    }
    // 429 (límite de la API), 5xx o sin respuesta: se prueba con la siguiente cuenta.
  }

  return {
    confirmed: false,
    code: "ERROR_TECNICO",
    agentMessage:
      "NO confirmes la cita. Hubo un problema técnico con el calendario. Dile al candidato que una persona del equipo lo contactará para confirmar su entrevista.",
    attempts,
  };
}
