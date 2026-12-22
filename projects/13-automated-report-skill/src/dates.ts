import type { Lang } from "./types.ts";

export const WEEKDAYS: Record<Lang, string[]> = {
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);

export function isDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = utc(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(date: string, n: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado. Son fechas de calendario: no dependen de la zona horaria. */
export const weekdayIndex = (date: string): number => utc(date).getUTCDay();

export function localToday(now: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Acepta «AAAA-MM-DD», «ayer» o «yesterday». Devuelve null si no entiende el argumento. */
export function resolveDate(arg: string, today: string): string | null {
  if (arg === "ayer" || arg === "yesterday") return addDays(today, -1);
  return isDate(arg) ? arg : null;
}
