import type { Scenario, ScenarioIssue } from "./types.ts";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const get = (o: Record<string, unknown>, path: string): unknown => path.split(".").reduce<unknown>((acc, k) => (isObj(acc) ? acc[k] : undefined), o);

/** Valida un escenario en JSON. Devuelve TODOS los problemas de una vez, no solo el primero. */
export function parseScenario(text: string): { scenario?: Scenario; issues: ScenarioIssue[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { issues: [{ field: "(archivo)", message: "no es un JSON válido" }] };
  }
  if (!isObj(raw)) return { issues: [{ field: "(archivo)", message: "debe ser un objeto" }] };
  const o = raw;
  const issues: ScenarioIssue[] = [];
  const bad = (field: string, message: string): void => void issues.push({ field, message });

  const num = (path: string): number | undefined => {
    const v = get(o, path);
    if (typeof v !== "number" || !Number.isFinite(v)) {
      bad(path, v === undefined ? "falta" : "debe ser un número");
      return undefined;
    }
    return v;
  };
  const positive = (path: string): number | undefined => {
    const n = num(path);
    if (n !== undefined && n <= 0) bad(path, "debe ser mayor que 0");
    return n;
  };
  const nonNegative = (path: string): number | undefined => {
    const n = num(path);
    if (n !== undefined && n < 0) bad(path, "no puede ser negativo");
    return n;
  };
  const rate = (path: string, { openTop = false, openBottom = false } = {}): number | undefined => {
    const n = num(path);
    if (n === undefined) return undefined;
    const tooLow = openBottom ? n <= 0 : n < 0;
    const tooHigh = openTop ? n >= 1 : n > 1;
    if (tooLow || tooHigh) bad(path, `debe estar entre 0 y 1${openBottom ? " (mayor que 0)" : ""}${openTop ? " (menor que 1)" : ""}, por ejemplo 0.8 = 80 %`);
    return n;
  };

  if (typeof o.name !== "string" || o.name === "") bad("name", "falta el nombre");
  if (typeof o.currency !== "string" || o.currency === "") bad("currency", "falta la moneda (texto, p. ej. USD)");

  const interval = positive("intervalMinutes");
  if (interval !== undefined && interval > 0 && (!Number.isInteger(interval) || 60 % interval !== 0)) bad("intervalMinutes", "debe ser un número entero que divida 60 (15, 30 o 60, por ejemplo)");
  positive("callsPerDay");

  const open = num("openHour");
  const close = num("closeHour");
  if (open !== undefined && (!Number.isInteger(open) || open < 0 || open > 23)) bad("openHour", "debe ser una hora entera de 0 a 23");
  if (close !== undefined && (!Number.isInteger(close) || close < 1 || close > 24)) bad("closeHour", "debe ser una hora entera de 1 a 24");
  const hours = open !== undefined && close !== undefined && close > open ? close - open : undefined;
  if (open !== undefined && close !== undefined && close <= open) bad("closeHour", "debe ser mayor que openHour");

  if (o.hourlyWeights !== undefined) {
    const w = o.hourlyWeights;
    if (!Array.isArray(w) || w.some((x) => typeof x !== "number" || !Number.isFinite(x) || x < 0)) bad("hourlyWeights", "debe ser una lista de números mayores o iguales a 0");
    else if (hours !== undefined && w.length !== hours) bad("hourlyWeights", `debe tener ${hours} valores, uno por cada hora abierta (hay ${w.length})`);
    else if ((w as number[]).reduce((a, b) => a + b, 0) <= 0) bad("hourlyWeights", "no pueden ser todos 0");
  }

  if (!isObj(o.aht)) bad("aht", "falta el bloque aht");
  else {
    nonNegative("aht.talkSeconds");
    nonNegative("aht.holdSeconds");
    nonNegative("aht.wrapSeconds");
    const t = [get(o, "aht.talkSeconds"), get(o, "aht.holdSeconds"), get(o, "aht.wrapSeconds")];
    if (t.every((x) => typeof x === "number") && (t as number[]).reduce((a, b) => a + b, 0) <= 0) bad("aht", "la suma de conversación, espera y trabajo posterior debe ser mayor que 0");
  }
  if (!isObj(o.serviceLevel)) bad("serviceLevel", "falta el bloque serviceLevel");
  else {
    rate("serviceLevel.target", { openTop: true, openBottom: true });
    positive("serviceLevel.seconds");
  }
  rate("maxOccupancy", { openBottom: true });
  rate("shrinkage", { openTop: true });

  if (o.hourlyCost !== undefined) nonNegative("hourlyCost");
  if (o.voiceAgent !== undefined) {
    if (!isObj(o.voiceAgent)) bad("voiceAgent", "debe ser un objeto");
    else {
      rate("voiceAgent.share");
      rate("voiceAgent.transferRate");
      positive("voiceAgent.transferAhtSeconds");
    }
  }

  if (issues.length > 0) return { issues };
  return { scenario: o as unknown as Scenario, issues };
}
