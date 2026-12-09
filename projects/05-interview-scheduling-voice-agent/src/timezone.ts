// Utilidades de zona horaria sin dependencias (usa Intl del propio Node).

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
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
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Diferencia, en milisegundos, entre la hora local de la zona y UTC en ese instante (Bogotá: -5 h). */
export function offsetMs(utcMs: number, timeZone: string): number {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Convierte "15:00 del 10 de diciembre en Bogotá" al instante UTC correcto.
 * Maneja el horario de verano (por ejemplo Los Ángeles) probando dos veces el desfase.
 */
export function zonedTimeToUtc(
  local: { year: number; month: number; day: number; hour: number; minute: number; second?: number },
  timeZone: string,
): Date {
  const naive = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second ?? 0);
  let result = naive - offsetMs(naive, timeZone);
  result = naive - offsetMs(result, timeZone);
  return new Date(result);
}

/** Texto ISO 8601 con el desfase de la zona: 2026-12-10T10:00:00-08:00. */
export function toIsoWithOffset(date: Date, timeZone: string): string {
  const off = offsetMs(date.getTime(), timeZone);
  const local = new Date(date.getTime() + off);
  const sign = off < 0 ? "-" : "+";
  const abs = Math.abs(off) / 60000;
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${local.toISOString().slice(0, 19)}${sign}${hh}:${mm}`;
}
