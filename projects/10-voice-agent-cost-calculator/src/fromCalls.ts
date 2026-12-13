import type { Measured, MeasureIssue, Scenario } from "./types.ts";

/** Lector de CSV mínimo: comillas dobles, comas dentro de comillas, CRLF y BOM. */
function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

/** Mismas columnas que exporta el proyecto 07 (métricas de llamadas). */
export const REQUIRED_COLUMNS = ["call_id", "duration_s", "appointment_booked", "booking_tool_status", "transferred"] as const;

const YES = new Set(["yes", "si", "sí", "true", "1", "y"]);
const NO = new Set(["no", "false", "0", "n", ""]);

/**
 * Mide, sobre un CSV de llamadas reales, las cuatro tasas que el escenario suele adivinar:
 * minutos por llamada, citas que cierra el agente solo, transferencias y citas fantasma.
 * Las filas malas no detienen el cálculo: se ignoran y se reportan por línea.
 */
export function measureCalls(text: string): { measured?: Measured; issues: MeasureIssue[] } {
  const table = parseCsv(text);
  const issues: MeasureIssue[] = [];
  const header = table[0]?.map((h) => h.trim().toLowerCase());
  if (!header) return { issues: [{ line: 1, message: "el archivo está vacío" }] };
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) return { issues: [{ line: 1, message: `faltan columnas: ${missing.join(", ")}` }] };
  const col = (r: string[], name: string): string => (r[header.indexOf(name)] ?? "").trim();

  const seen = new Set<string>();
  let calls = 0;
  let seconds = 0;
  let soloBooked = 0;
  let transferred = 0;
  let ghost = 0;

  for (let i = 1; i < table.length; i++) {
    const r = table[i] as string[];
    const line = i + 1;
    const id = col(r, "call_id");
    const duration = Number(col(r, "duration_s"));
    const booked = col(r, "appointment_booked").toLowerCase();
    const tool = col(r, "booking_tool_status").toLowerCase();
    const tr = col(r, "transferred").toLowerCase();
    const problem = !id
      ? "call_id vacío"
      : seen.has(id)
        ? `call_id repetido: ${id}`
        : !Number.isFinite(duration) || duration < 0
          ? `duration_s inválido en ${id}`
          : !["yes", "no", "not_asked"].includes(booked)
            ? `appointment_booked debe ser yes, no o not_asked (${id})`
            : !["ok", "error", "none"].includes(tool)
              ? `booking_tool_status debe ser ok, error o none (${id})`
              : !YES.has(tr) && !NO.has(tr)
                ? `transferred debe ser yes o no (${id})`
                : undefined;
    if (problem) {
      issues.push({ line, message: problem });
      continue;
    }
    seen.add(id);
    const wasTransferred = YES.has(tr);
    calls++;
    seconds += duration;
    if (wasTransferred) transferred++;
    // «Cerró sola»: dijo que agendó, la herramienta lo confirmó y no hubo que pasar a una persona.
    if (booked === "yes" && tool === "ok" && !wasTransferred) soloBooked++;
    // «Cita fantasma»: dijo que agendó pero la herramienta no lo confirmó.
    if (booked === "yes" && tool !== "ok") ghost++;
  }

  if (calls === 0) return { issues: [...issues, { line: 1, message: "no hay ninguna llamada válida" }] };
  const avgCallMinutes = seconds / calls / 60;
  if (avgCallMinutes <= 0) return { issues: [...issues, { line: 1, message: "todas las llamadas duran 0 segundos" }] };
  return {
    measured: {
      calls,
      avgCallMinutes,
      bookingRate: soloBooked / calls,
      transferRate: transferred / calls,
      ghostBookingRate: ghost / calls,
    },
    issues,
  };
}

/** Devuelve una copia del escenario con las tasas medidas; precios, volumen y equipo humano no cambian. */
export function applyMeasured(s: Scenario, m: Measured): Scenario {
  return {
    ...s,
    agent: {
      ...s.agent,
      avgCallMinutes: m.avgCallMinutes,
      bookingRate: m.bookingRate,
      transferRate: m.transferRate,
      ghostBookingRate: m.ghostBookingRate,
    },
  };
}
