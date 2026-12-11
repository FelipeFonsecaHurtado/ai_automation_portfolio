import type { BookedFlag, BookingToolStatus, CallRow, ParseResult } from "./types.ts";

/** Lector de CSV mínimo: comillas dobles, comas dentro de comillas, CRLF y BOM. */
export function parseCsv(text: string): string[][] {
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

export const REQUIRED_COLUMNS = ["call_id", "duration_s", "appointment_booked", "booking_tool_status", "transferred"] as const;

const YES = new Set(["yes", "si", "sí", "true", "1", "y"]);
const NO = new Set(["no", "false", "0", "n", ""]);

function toBool(v: string): boolean | undefined {
  const s = v.trim().toLowerCase();
  if (YES.has(s)) return true;
  if (NO.has(s)) return false;
  return undefined;
}

/** Convierte el CSV en filas válidas; las filas malas no detienen el análisis, se reportan por línea. */
export function parseCalls(text: string): ParseResult {
  const table = parseCsv(text);
  const result: ParseResult = { rows: [], errors: [] };
  const header = table[0]?.map((h) => h.trim().toLowerCase());
  if (!header) {
    result.errors.push({ line: 1, message: "el archivo está vacío" });
    return result;
  }
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    result.errors.push({ line: 1, message: `faltan columnas: ${missing.join(", ")}` });
    return result;
  }
  const col = (r: string[], name: string): string => (r[header.indexOf(name)] ?? "").trim();
  const seen = new Set<string>();

  for (let i = 1; i < table.length; i++) {
    const r = table[i] as string[];
    const line = i + 1;
    const fail = (message: string): void => void result.errors.push({ line, message });

    const callId = col(r, "call_id");
    if (!callId) {
      fail("call_id vacío");
      continue;
    }
    if (seen.has(callId)) {
      fail(`call_id repetido: ${callId}`);
      continue;
    }
    const durationS = Number(col(r, "duration_s"));
    if (!Number.isFinite(durationS) || durationS < 0) {
      fail(`duration_s inválido en ${callId}`);
      continue;
    }
    const booked = col(r, "appointment_booked").toLowerCase();
    if (!["yes", "no", "not_asked"].includes(booked)) {
      fail(`appointment_booked debe ser yes, no o not_asked (${callId})`);
      continue;
    }
    const tool = col(r, "booking_tool_status").toLowerCase();
    if (!["ok", "error", "none"].includes(tool)) {
      fail(`booking_tool_status debe ser ok, error o none (${callId})`);
      continue;
    }
    const transferred = toBool(col(r, "transferred"));
    if (transferred === undefined) {
      fail(`transferred debe ser yes o no (${callId})`);
      continue;
    }
    const connectedRaw = col(r, "transfer_connected");
    const connected = connectedRaw === "" ? null : (toBool(connectedRaw) ?? null);
    const toolErrors = Number(col(r, "tool_errors") || 0);
    const repeatedTurns = Number(col(r, "repeated_agent_turns") || 0);
    if (!Number.isInteger(toolErrors) || toolErrors < 0 || !Number.isInteger(repeatedTurns) || repeatedTurns < 0) {
      fail(`tool_errors y repeated_agent_turns deben ser enteros >= 0 (${callId})`);
      continue;
    }
    seen.add(callId);
    result.rows.push({
      callId,
      startedAt: col(r, "started_at"),
      durationS,
      assistant: col(r, "assistant") || "(sin nombre)",
      booked: booked as BookedFlag,
      bookingTool: tool as BookingToolStatus,
      transferred,
      transferReason: col(r, "transfer_reason"),
      transferConnected: transferred ? connected : null,
      toolErrors,
      repeatedTurns,
    });
  }
  return result;
}
