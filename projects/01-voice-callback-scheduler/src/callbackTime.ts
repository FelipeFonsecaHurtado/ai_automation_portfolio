/**
 * callbackTime.ts
 *
 * Convierte la hora de rellamada que pide una persona durante una llamada
 * ("tomorrow morning", "Friday at 3pm", "mañana por la tarde", "in 2 hours",
 * "2026-12-01T15:00") en una fecha exacta, en la zona horaria de esa persona,
 * lista para que un flujo espere hasta ese momento y vuelva a llamar.
 *
 * Reglas:
 *   1. Interpreta el texto tomando como referencia la hora en que terminó la llamada,
 *      vista en la zona horaria del contacto (no la del servidor).
 *   2. Nunca devuelve una fecha en el pasado.
 *   3. Ajusta el resultado al horario de llamadas permitido.
 *   4. Si no entiende el texto, programa la rellamada `fallbackHours` después.
 *
 * Sin dependencias: usa solo Intl.DateTimeFormat, así que el mismo código
 * corre en Node, en un nodo "Code" de n8n o en cualquier plataforma no-code
 * que ejecute JavaScript.
 */

export type CallbackSource = "iso" | "natural" | "fallback";

export interface CallingHours {
  /** Hora local en que se puede empezar a llamar (0-23). */
  start: number;
  /** Hora local a partir de la cual ya no se llama (1-24, exclusiva). */
  end: number;
}

export interface ResolveOptions {
  /** Zona horaria IANA del contacto, por ejemplo "America/Los_Angeles". */
  timeZone: string;
  /** Momento de referencia: normalmente la hora en que terminó la llamada. */
  reference: Date;
  /** Horario de llamadas permitido. Por defecto de 9 a 19. */
  callingHours?: CallingHours;
  /** Horas a esperar cuando el texto no se entiende. Por defecto 2. */
  fallbackHours?: number;
  /** Margen mínimo, en minutos, entre la referencia y la rellamada. Por defecto 5. */
  minLeadMinutes?: number;
  /** Cómo leer fechas tipo 11/30: mes/día (MDY, EE. UU.) o día/mes (DMY). Por defecto MDY. */
  dateOrder?: "MDY" | "DMY";
}

export interface CallbackResult {
  /** Fecha de rellamada en la zona del contacto, con desfase. Ej.: 2026-11-28T10:00:00-08:00 */
  callbackAtLocal: string;
  /** La misma fecha en UTC. Úsala para el nodo Wait / Delay Until. */
  callbackAtUtc: string;
  timeZone: string;
  /** Cómo se obtuvo: fecha ISO, texto natural o valor por defecto. */
  source: CallbackSource;
  /** Ajustes aplicados, en orden, para dejar trazabilidad en el log. */
  adjustments: string[];
  /** Texto original recibido. */
  input: string;
}

// ---------------------------------------------------------------------------
// Utilidades de zona horaria (sin librerías)
// ---------------------------------------------------------------------------

interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = domingo
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Partes de la fecha tal como se ven en `timeZone`. */
export function getLocalParts(date: Date, timeZone: string): LocalParts {
  const parts: Record<string, string> = {};
  for (const p of getFormatter(timeZone).formatToParts(date)) {
    parts[p.type] = p.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAY_INDEX[parts.weekday ?? "Sun"] ?? 0,
  };
}

/** Desfase de `timeZone` respecto a UTC en ese instante, en minutos (ej.: -480 para PST). */
export function getOffsetMinutes(date: Date, timeZone: string): number {
  const p = getLocalParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - truncated) / 60000);
}

/** ¿Existe ese día en el calendario y esa hora en el reloj? (31 de febrero, 25:00 y similares: no.) */
export function isValidLocalTime(year: number, month: number, day: number, hour: number, minute: number): boolean {
  if (![year, month, day, hour, minute].every(Number.isInteger)) return false;
  if (month < 1 || month > 12 || hour < 0 || hour > 23 || minute < 0 || minute > 59 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Convierte una hora "de reloj" en `timeZone` al instante UTC correspondiente.
 * - Fecha u hora imposible (31 de febrero, 25:00): lanza RangeError, no la "corrige" en silencio.
 * - Hora que no existe (el reloj salta de 2:00 a 3:00 en primavera): se corre hacia adelante, 2:30 → 3:30.
 * - Hora que ocurre dos veces (el reloj vuelve de 2:00 a 1:00 en otoño): se toma la primera.
 */
export function zonedTimeToUtc(
  year: number, month: number, day: number, hour: number, minute: number, timeZone: string,
): Date {
  if (!isValidLocalTime(year, month, day, hour, minute)) {
    throw new RangeError(`Fecha u hora inexistente: ${year}-${month}-${day} ${hour}:${minute}`);
  }
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const DAY = 86_400_000;
  const before = getOffsetMinutes(new Date(naive - DAY), timeZone) * 60000;
  const after = getOffsetMinutes(new Date(naive + DAY), timeZone) * 60000;
  const fits = (utc: number) => utc + getOffsetMinutes(new Date(utc), timeZone) * 60000 === naive;
  const candidates = [naive - before, naive - after].filter(fits).sort((a, b) => a - b);
  // Sin candidatos = la hora cae en el salto de primavera: se usa el desfase de antes del salto.
  return new Date(candidates[0] ?? naive - before);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ISO 8601 con el desfase de `timeZone`. Ej.: 2026-11-28T10:00:00-08:00 */
export function formatLocalIso(date: Date, timeZone: string): string {
  const p = getLocalParts(date, timeZone);
  const offset = getOffsetMinutes(date, timeZone);
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Suma días a una fecha de calendario (año, mes, día) sin pasar por zonas horarias. */
function addCalendarDays(year: number, month: number, day: number, days: number) {
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

// ---------------------------------------------------------------------------
// Lectura del texto
// ---------------------------------------------------------------------------

type Period = "morning" | "noon" | "afternoon" | "evening";

/** Hora por defecto para cada franja del día. */
const PERIOD_DEFAULT_HOUR: Record<Period, number> = {
  morning: 10,
  noon: 12,
  afternoon: 15,
  evening: 18,
};

const WEEKDAYS: Array<[RegExp, number]> = [
  [/\b(sunday|sun|domingo)\b/, 0],
  [/\b(monday|mon|lunes)\b/, 1],
  [/\b(tuesday|tues|tue|martes)\b/, 2],
  [/\b(wednesday|wed|miercoles)\b/, 3],
  [/\b(thursday|thurs|thu|jueves)\b/, 4],
  [/\b(friday|fri|viernes)\b/, 5],
  [/\b(saturday|sat|sabado)\b/, 6],
];

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // quita tildes: "mañana" -> "manana"
    .replace(/\s+/g, " ")
    .trim();
}

interface ParsedText {
  instant: Date;
  /** true cuando solo se dio una hora ("at 3pm"): si ya pasó hoy, se pasa a mañana. */
  timeOnly: boolean;
}

function parseIso(raw: string, timeZone: string): Date | null {
  const m = ISO_RE.exec(raw.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, , zone] = m;
  if (zone) {
    // Ya trae zona: es un instante exacto. No se vuelve a convertir
    // (convertirlo otra vez corre la hora tantas horas como el desfase).
    const date = new Date(raw.trim().replace(" ", "T"));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  // Sin zona: se interpreta como hora de reloj del contacto. Una fecha imposible no se "corrige": no se entiende.
  if (!isValidLocalTime(Number(y), Number(mo), Number(d), h ? Number(h) : PERIOD_DEFAULT_HOUR.morning, mi ? Number(mi) : 0)) return null;
  return zonedTimeToUtc(Number(y), Number(mo), Number(d), h ? Number(h) : PERIOD_DEFAULT_HOUR.morning, mi ? Number(mi) : 0, timeZone);
}

function parseRelative(text: string, reference: Date): Date | null {
  if (/\b(in )?(half an hour|media hora)\b/.test(text)) {
    return new Date(reference.getTime() + 30 * 60000);
  }
  const m = /\b(?:in|en|dentro de)\s+(\d+(?:[.,]\d+)?|an?|one|una?)\s*(hours?|hrs?|h|horas?|minutes?|mins?|minutos?)\b/.exec(text);
  if (!m) return null;
  const qty = /^\d/.test(m[1] ?? "") ? Number((m[1] ?? "").replace(",", ".")) : 1;
  const unit = m[2] ?? "";
  const minutes = /^(h|hr|hour|hora)/.test(unit) ? qty * 60 : qty;
  return new Date(reference.getTime() + minutes * 60000);
}

function parseNatural(
  input: string, reference: Date, timeZone: string, dateOrder: "MDY" | "DMY",
): ParsedText | null {
  let text = normalize(input);
  const now = getLocalParts(reference, timeZone);

  // 1. Franja del día. Se detecta y se quita primero para que "manana" (mañana)
  //    no se confunda entre "tomorrow" y "morning".
  let period: Period | null = null;
  const periodRules: Array<[RegExp, Period]> = [
    [/\b(this morning|morning|(?:por|en|de) la manana|esta manana)\b/, "morning"],
    [/\b(noon|midday|mediodia|al mediodia)\b/, "noon"],
    [/\b(this afternoon|afternoon|(?:por|en|de) la tarde|esta tarde)\b/, "afternoon"],
    [/\b(this evening|evening|tonight|(?:por|en|de) la noche|esta noche)\b/, "evening"],
  ];
  for (const [re, p] of periodRules) {
    if (re.test(text)) {
      period = p;
      text = text.replace(re, " ");
      break;
    }
  }

  // 2. Día.
  let dayOffset: number | null = null;
  let explicitDate: { year: number; month: number; day: number } | null = null;
  let weekday: number | null = null;
  const isNext = /\b(next|proximo|proxima)\b/.test(text);

  if (/\b(day after tomorrow|pasado manana)\b/.test(text)) {
    dayOffset = 2;
  } else if (/\b(tomorrow|tmrw|manana)\b/.test(text)) {
    dayOffset = 1;
  } else if (/\b(today|hoy)\b/.test(text)) {
    dayOffset = 0;
  }

  const dateMatch = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(text);
  if (dateMatch) {
    const a = Number(dateMatch[1]);
    const b = Number(dateMatch[2]);
    const month = dateOrder === "MDY" ? a : b;
    const day = dateOrder === "MDY" ? b : a;
    let year = dateMatch[3] ? Number(dateMatch[3]) : now.year;
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      // Sin año y ya pasó: se entiende el próximo año.
      if (!dateMatch[3] && (month < now.month || (month === now.month && day < now.day))) {
        year += 1;
      }
      explicitDate = { year, month, day };
    }
    text = text.replace(dateMatch[0], " ");
  }

  if (dayOffset === null && !explicitDate) {
    for (const [re, idx] of WEEKDAYS) {
      if (re.test(text)) {
        weekday = idx;
        break;
      }
    }
  }

  // 3. Hora.
  let hour: number | null = null;
  let minute = 0;
  const timeMatch = /(?:\b(at|a las|a la)\s*)?\b(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?=\s|$|[,.;])/.exec(text);
  if (timeMatch) {
    const hasPrefix = Boolean(timeMatch[1]);
    const hasMinutes = timeMatch[3] !== undefined;
    const meridiem = timeMatch[4]?.replace(/[.\s]/g, "");
    if (hasPrefix || hasMinutes || meridiem) {
      let h = Number(timeMatch[2]);
      const mins = hasMinutes ? Number(timeMatch[3]) : 0;
      if (h <= 23 && mins <= 59) {
        if (meridiem === "pm" && h < 12) h += 12;
        if (meridiem === "am" && h === 12) h = 0;
        if (!meridiem) {
          if ((period === "afternoon" || period === "evening") && h < 12) h += 12;
          // "at 3" sin am/pm en horario laboral casi siempre significa la tarde.
          else if (!period && h >= 1 && h <= 7) h += 12;
        }
        hour = h;
        minute = mins;
      }
    }
  }

  const understood = period !== null || dayOffset !== null || explicitDate !== null ||
    weekday !== null || hour !== null;
  if (!understood) return null;

  if (hour === null) {
    hour = PERIOD_DEFAULT_HOUR[period ?? "morning"];
  }

  // 4. Fecha de calendario final.
  let target: { year: number; month: number; day: number };
  let timeOnly = false;
  if (explicitDate) {
    target = explicitDate;
  } else if (dayOffset !== null) {
    target = addCalendarDays(now.year, now.month, now.day, dayOffset);
  } else if (weekday !== null) {
    let diff = (weekday - now.weekday + 7) % 7;
    if (diff === 0) {
      const todayAtTime = zonedTimeToUtc(now.year, now.month, now.day, hour, minute, timeZone);
      if (isNext || todayAtTime.getTime() <= reference.getTime()) diff = 7;
    }
    target = addCalendarDays(now.year, now.month, now.day, diff);
  } else {
    target = { year: now.year, month: now.month, day: now.day };
    timeOnly = true;
  }

  return {
    instant: zonedTimeToUtc(target.year, target.month, target.day, hour, minute, timeZone),
    timeOnly,
  };
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------

function fitCallingHours(date: Date, timeZone: string, hours: CallingHours, adjustments: string[]): Date {
  const p = getLocalParts(date, timeZone);
  const localMinutes = p.hour * 60 + p.minute;
  if (localMinutes < hours.start * 60) {
    adjustments.push(`antes del horario de llamadas: se movió a las ${pad(hours.start)}:00 del mismo día`);
    return zonedTimeToUtc(p.year, p.month, p.day, hours.start, 0, timeZone);
  }
  if (localMinutes >= hours.end * 60) {
    const next = addCalendarDays(p.year, p.month, p.day, 1);
    adjustments.push(`después del horario de llamadas: se movió a las ${pad(hours.start)}:00 del día siguiente`);
    return zonedTimeToUtc(next.year, next.month, next.day, hours.start, 0, timeZone);
  }
  return date;
}

// ---------------------------------------------------------------------------
// Función principal
// ---------------------------------------------------------------------------

export function resolveCallbackTime(input: string | null | undefined, options: ResolveOptions): CallbackResult {
  const {
    timeZone,
    reference,
    callingHours = { start: 9, end: 19 },
    fallbackHours = 2,
    minLeadMinutes = 5,
    dateOrder = "MDY",
  } = options;

  if (Number.isNaN(reference.getTime())) {
    throw new Error("reference no es una fecha válida");
  }
  // Lanza RangeError si la zona horaria no existe.
  getFormatter(timeZone);

  const raw = (input ?? "").trim();
  const adjustments: string[] = [];
  const earliest = reference.getTime() + minLeadMinutes * 60000;

  let source: CallbackSource = "fallback";
  let result: Date | null = null;

  if (raw) {
    const iso = parseIso(raw, timeZone);
    if (iso) {
      source = "iso";
      result = iso;
    } else {
      const normalized = normalize(raw);
      const relative = parseRelative(normalized, reference);
      if (relative) {
        source = "natural";
        result = relative;
      } else {
        const natural = parseNatural(raw, reference, timeZone, dateOrder);
        if (natural) {
          source = "natural";
          result = natural.instant;
          if (natural.timeOnly && result.getTime() <= reference.getTime()) {
            const p = getLocalParts(result, timeZone);
            const next = addCalendarDays(p.year, p.month, p.day, 1);
            result = zonedTimeToUtc(next.year, next.month, next.day, p.hour, p.minute, timeZone);
            adjustments.push("la hora ya había pasado hoy: se pasó a mañana");
          }
        }
      }
    }
  }

  if (!result) {
    source = "fallback";
    adjustments.push(raw ? `no se entendió "${raw}": se programó ${fallbackHours} h después` : `sin hora pedida: se programó ${fallbackHours} h después`);
    result = new Date(reference.getTime() + fallbackHours * 3600000);
  } else if (result.getTime() < earliest) {
    adjustments.push(`la fecha quedaba en el pasado: se programó ${fallbackHours} h después`);
    result = new Date(reference.getTime() + fallbackHours * 3600000);
  }

  result = fitCallingHours(result, timeZone, callingHours, adjustments);

  return {
    callbackAtLocal: formatLocalIso(result, timeZone),
    callbackAtUtc: result.toISOString(),
    timeZone,
    source,
    adjustments,
    input: raw,
  };
}
