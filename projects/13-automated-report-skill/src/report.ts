import type { DatabaseSync } from "node:sqlite";
import { addDays, WEEKDAYS, weekdayIndex } from "./dates.ts";
import { baselineOf, callsPerHour, compare, dayMetrics, peakHour, queueMetrics, round1 } from "./metrics.ts";
import { fetchBounds, fetchRaw } from "./queries.ts";
import { parseRows } from "./rows.ts";
import type { CallRow, DataStatus, Issue, Lang, Report } from "./types.ts";

const WEEKS_BACK = 4;
const FIRST_BUSINESS_HOUR = 9;
const LAST_BUSINESS_HOUR = 18;
/** Una hora solo cuenta como hueco si lo habitual son al menos tantas llamadas: con menos, un cero es normal. */
const MIN_EXPECTED_PER_HOUR = 5;
const LOW_VOLUME_RATIO = 0.5;

type Msg = Record<Issue["code"], (d: Record<string, string>) => string>;
const MESSAGES: Record<Lang, Msg> = {
  es: {
    stale: (d) =>
      d.last
        ? `La base solo llega hasta el ${d.last}: todavía no cargó el ${d.date}.`
        : `La base está vacía: todavía no cargó el ${d.date}.`,
    "no-data": (d) =>
      d.invalid !== "0"
        ? `Las ${d.invalid} fila(s) del ${d.date} tienen datos inválidos: no hay nada que calcular.`
        : `No hay llamadas del ${d.date}, pero la base sí tiene fechas posteriores: la carga de ese día falló.`,
    "low-volume": (d) =>
      `Hubo ${d.calls} llamadas y lo habitual para ese día es ${d.expected}: menos de la mitad, la carga puede estar incompleta.`,
    "no-baseline": (d) =>
      d.days === "0"
        ? `No hay días comparables en las últimas ${WEEKS_BACK} semanas: no se puede comparar.`
        : `Solo hay ${d.days} día comparable en las últimas ${WEEKS_BACK} semanas: la comparación es poco fiable.`,
    "invalid-rows": (d) => `${d.rows} fila(s) con datos inválidos se dejaron fuera del cálculo.`,
    "hour-gap": (d) =>
      `Hay ${d.hours} hora(s) sin llamadas en horario hábil, la primera a las ${d.firstHour}, cuando lo habitual son unas ${d.expectedPerHour} por hora: posible hueco en la carga.`,
  },
  en: {
    stale: (d) =>
      d.last
        ? `The database only reaches ${d.last}: ${d.date} has not been loaded yet.`
        : `The database is empty: ${d.date} has not been loaded yet.`,
    "no-data": (d) =>
      d.invalid !== "0"
        ? `All ${d.invalid} row(s) for ${d.date} have invalid data: there is nothing to calculate.`
        : `There are no calls for ${d.date}, but the database has later dates: that day's load failed.`,
    "low-volume": (d) =>
      `There were ${d.calls} calls and the usual figure for that day is ${d.expected}: less than half, the load may be incomplete.`,
    "no-baseline": (d) =>
      d.days === "0"
        ? `There are no comparable days in the last ${WEEKS_BACK} weeks: nothing to compare with.`
        : `There is only ${d.days} comparable day in the last ${WEEKS_BACK} weeks: the comparison is unreliable.`,
    "invalid-rows": (d) => `${d.rows} row(s) with invalid data were left out of the calculation.`,
    "hour-gap": (d) =>
      `There are ${d.hours} business hour(s) with no calls, the first at ${d.firstHour}, when about ${d.expectedPerHour} per hour is usual: possible gap in the load.`,
  },
};

/**
 * Lee la base, valida que los datos estén completos y calcula todo el reporte.
 * Si los datos no son confiables NO calcula cifras: dice por qué y se detiene.
 */
export function buildReport(db: DatabaseSync, date: string, lang: Lang = "es"): Report {
  const msg = MESSAGES[lang];
  const issues: Issue[] = [];
  const add = (code: Issue["code"], severity: Issue["severity"], detail: Record<string, number | string>): void => {
    // En el mensaje los decimales van con la coma del idioma; en `detail` quedan como números.
    const shown = Object.fromEntries(
      Object.entries(detail).map(([k, v]) => [k, typeof v === "number" && lang === "es" ? String(v).replace(".", ",") : String(v)]),
    );
    issues.push({ code, severity, message: msg[code](shown), detail });
  };

  const day = parseRows(fetchRaw(db, date, addDays(date, 1)));
  const baseRows: CallRow[][] = [];
  for (let k = 1; k <= WEEKS_BACK; k++) {
    const d = addDays(date, -7 * k);
    const rows = parseRows(fetchRaw(db, d, addDays(d, 1))).rows;
    if (rows.length) baseRows.push(rows);
  }
  const baseline = baselineOf(baseRows.map(dayMetrics));

  if (day.invalid) add("invalid-rows", "warning", { rows: day.invalid });

  if (!day.rows.length) {
    const last = fetchBounds(db).last?.slice(0, 10) ?? "";
    if (!last || last < date) add("stale", "error", { date, last });
    else add("no-data", "error", { date, invalid: day.invalid });
  } else {
    const metrics = dayMetrics(day.rows);
    if (!baseline || baseline.daysUsed < 2) add("no-baseline", "warning", { days: baseline?.daysUsed ?? 0 });
    if (baseline && metrics.calls < baseline.calls * LOW_VOLUME_RATIO) {
      add("low-volume", "warning", { calls: metrics.calls, expected: baseline.calls });
    }
    if (baseline) {
      const today = callsPerHour(day.rows);
      const usual = new Array<number>(24).fill(0);
      for (const rows of baseRows) callsPerHour(rows).forEach((n, h) => (usual[h] = (usual[h] ?? 0) + n));
      const gaps: number[] = [];
      for (let h = FIRST_BUSINESS_HOUR; h <= LAST_BUSINESS_HOUR; h++) {
        if ((today[h] ?? 0) === 0 && (usual[h] ?? 0) / baseline.daysUsed >= MIN_EXPECTED_PER_HOUR) gaps.push(h);
      }
      if (gaps.length) {
        const first = gaps[0] as number;
        add("hour-gap", "warning", {
          hours: gaps.length,
          firstHour: `${String(first).padStart(2, "0")}:00`,
          expectedPerHour: round1((usual[first] ?? 0) / baseline.daysUsed),
        });
      }
    }
  }

  issues.sort((a, b) => Number(b.severity === "error") - Number(a.severity === "error"));
  const dataStatus: DataStatus = issues.some((i) => i.severity === "error")
    ? "unreliable"
    : issues.length
      ? "with-warnings"
      : "ok";

  const metrics = day.rows.length ? dayMetrics(day.rows) : null;
  return {
    date,
    weekday: WEEKDAYS[lang][weekdayIndex(date)] as string,
    dataStatus,
    issues,
    metrics,
    baseline: metrics ? baseline : null,
    vsBaseline: metrics && baseline ? compare(metrics, baseline) : null,
    byQueue: day.rows.length ? queueMetrics(day.rows) : [],
    peakHour: day.rows.length ? peakHour(day.rows) : null,
  };
}
