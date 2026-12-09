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

/** ¿Existe ese día en el calendario y esa hora en el reloj? (31 de febrero, 25:00 y similares: no.) */
export function isValidLocalTime(l: { year: number; month: number; day: number; hour: number; minute: number }): boolean {
  const { year, month, day, hour, minute } = l;
  if (![year, month, day, hour, minute].every(Number.isInteger)) return false;
  if (month < 1 || month > 12 || hour < 0 || hour > 23 || minute < 0 || minute > 59 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Convierte "15:00 del 10 de diciembre en Bogotá" al instante UTC correcto.
 * - Fecha u hora imposible (31 de febrero, 25:00): lanza RangeError, no la "corrige" en silencio.
 * - Hora que no existe (el reloj salta de 2:00 a 3:00 en primavera): se corre hacia adelante, 2:30 → 3:30.
 * - Hora que ocurre dos veces (el reloj vuelve de 2:00 a 1:00 en otoño): se toma la primera.
 */
export function zonedTimeToUtc(
  local: { year: number; month: number; day: number; hour: number; minute: number; second?: number },
  timeZone: string,
): Date {
  if (!isValidLocalTime(local)) {
    throw new RangeError(`Fecha u hora inexistente: ${local.year}-${local.month}-${local.day} ${local.hour}:${local.minute}`);
  }
  const naive = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second ?? 0);
  const DAY = 86_400_000;
  const before = offsetMs(naive - DAY, timeZone);
  const after = offsetMs(naive + DAY, timeZone);
  const fits = (utc: number) => utc + offsetMs(utc, timeZone) === naive;
  const candidates = [naive - before, naive - after].filter(fits).sort((x, y) => x - y);
  // Sin candidatos = la hora cae en el salto de primavera: se usa el desfase de antes del salto.
  return new Date(candidates[0] ?? naive - before);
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
