import { isValidLocalTime, zonedTimeToUtc } from "./timezone.ts";

// Lector mínimo de agendas .ics (iCalendar) exportadas de un calendario.
// Cubre lo que hace falta para llamar a tiempo: id, hora, estado, asistente y teléfono.
// No expande eventos recurrentes (RRULE): se marcan para que se traten aparte.

export interface CalendarEvent {
  uid: string;
  /** Instante de inicio en UTC. null si el evento no trae hora (día completo o ilegible). */
  start: Date | null;
  summary: string;
  description: string;
  status: "CONFIRMED" | "TENTATIVE" | "CANCELLED";
  sequence: number;
  attendeeName?: string;
  attendeeEmail?: string;
  phone?: string;
  recurring: boolean;
}

export interface ParseOptions {
  /** Zona para horas "flotantes" (sin Z ni TZID). */
  defaultTimeZone?: string;
}

interface Line {
  name: string;
  params: Record<string, string>;
  value: string;
}

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseLine(raw: string): Line | null {
  const colon = raw.indexOf(":");
  if (colon < 1) return null;
  const [name, ...paramParts] = raw.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: (name ?? "").toUpperCase(), params, value: raw.slice(colon + 1) };
}

const unescapeText = (v: string) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

function parseDate(line: Line, defaultTimeZone: string): Date | null {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(line.value.trim());
  if (!m) return null; // "VALUE=DATE" (día completo) u otro formato
  const [, y, mo, d, h, mi, s, z] = m;
  const parts = { year: +y!, month: +mo!, day: +d!, hour: +h!, minute: +mi!, second: +s! };
  if (z === "Z") {
    if (!isValidLocalTime(parts)) return null;
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second));
  }
  try {
    return zonedTimeToUtc(parts, line.params.TZID ?? defaultTimeZone);
  } catch {
    return null; // fecha imposible o zona desconocida: el evento se ignora, no se adivina
  }
}

const PHONE_RE = /(?:\+|00)?\d[\d\s().-]{7,}\d/;

export function parseIcs(text: string, options: ParseOptions = {}): CalendarEvent[] {
  const { defaultTimeZone = "UTC" } = options;
  const events: CalendarEvent[] = [];
  let current: Line[] | null = null;

  for (const raw of unfold(text)) {
    const upper = raw.trim().toUpperCase();
    if (upper === "BEGIN:VEVENT") current = [];
    else if (upper === "END:VEVENT" && current) {
      events.push(buildEvent(current, defaultTimeZone));
      current = null;
    } else if (current) {
      const line = parseLine(raw);
      if (line) current.push(line);
    }
  }
  return events;
}

function buildEvent(lines: Line[], defaultTimeZone: string): CalendarEvent {
  const get = (n: string) => lines.find((l) => l.name === n);
  const description = unescapeText(get("DESCRIPTION")?.value ?? "");
  const summary = unescapeText(get("SUMMARY")?.value ?? "");
  const attendee = lines.find((l) => l.name === "ATTENDEE" && l.params.ROLE !== "CHAIR");
  const status = (get("STATUS")?.value ?? "CONFIRMED").toUpperCase();
  const startLine = get("DTSTART");
  const phoneProp = get("X-PHONE")?.value ?? attendee?.params["X-PHONE"];
  const phone = phoneProp ?? PHONE_RE.exec(description)?.[0] ?? undefined;

  return {
    uid: get("UID")?.value.trim() ?? "",
    start: startLine ? parseDate(startLine, defaultTimeZone) : null,
    summary,
    description,
    status: status === "CANCELLED" || status === "TENTATIVE" ? status : "CONFIRMED",
    sequence: Number(get("SEQUENCE")?.value ?? 0) || 0,
    attendeeName: attendee?.params.CN,
    attendeeEmail: attendee?.value.replace(/^mailto:/i, "").trim().toLowerCase() || undefined,
    phone: phone?.trim(),
    recurring: Boolean(get("RRULE")),
  };
}
