import type { Scenario, ScenarioIssue } from "./types.ts";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const RATES = [
  "agent.bookingRate",
  "agent.transferRate",
  "agent.transferBookingRate",
  "agent.ghostBookingRate",
  "human.occupancy",
  "human.bookingRate",
] as const;
const POSITIVE = ["monthlyCalls", "agent.avgCallMinutes", "human.hourlyCost", "human.minutesPerCall"] as const;
const NON_NEGATIVE = [
  "agent.platformPerMinute",
  "agent.telephonyPerMinute",
  "agent.humanMinutesPerTransfer",
  "agent.recontactMinutes",
  "agent.fixedMonthly",
  "agent.setupCost",
] as const;

const get = (o: Record<string, unknown>, path: string): unknown =>
  path.split(".").reduce<unknown>((acc, k) => (isObj(acc) ? acc[k] : undefined), o);

/** Valida un escenario en JSON. Devuelve TODOS los problemas de una vez, no solo el primero. */
export function parseScenario(text: string): { scenario?: Scenario; issues: ScenarioIssue[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { issues: [{ field: "(archivo)", message: "no es un JSON válido" }] };
  }
  if (!isObj(raw)) return { issues: [{ field: "(archivo)", message: "debe ser un objeto" }] };
  const issues: ScenarioIssue[] = [];
  const num = (path: string): number | undefined => {
    const v = get(raw as Record<string, unknown>, path);
    if (typeof v !== "number" || !Number.isFinite(v)) {
      issues.push({ field: path, message: v === undefined ? "falta" : "debe ser un número" });
      return undefined;
    }
    return v;
  };
  if (!isObj(raw.agent)) issues.push({ field: "agent", message: "falta el bloque agent" });
  if (!isObj(raw.human)) issues.push({ field: "human", message: "falta el bloque human" });
  if (typeof raw.name !== "string" || raw.name === "") issues.push({ field: "name", message: "falta el nombre" });
  if (typeof raw.currency !== "string" || raw.currency === "") issues.push({ field: "currency", message: "falta la moneda (texto, p. ej. USD)" });

  const values = new Map<string, number>();
  for (const path of [...POSITIVE, ...NON_NEGATIVE, ...RATES]) {
    if ((path.startsWith("agent.") && !isObj(raw.agent)) || (path.startsWith("human.") && !isObj(raw.human))) continue;
    const n = num(path);
    if (n === undefined) continue;
    values.set(path, n);
    if ((POSITIVE as readonly string[]).includes(path) && n <= 0) issues.push({ field: path, message: "debe ser mayor que 0" });
    if ((NON_NEGATIVE as readonly string[]).includes(path) && n < 0) issues.push({ field: path, message: "no puede ser negativo" });
    if ((RATES as readonly string[]).includes(path) && (n < 0 || n > 1)) issues.push({ field: path, message: "debe estar entre 0 y 1 (por ejemplo 0.25 = 25 %)" });
  }
  if (values.get("human.occupancy") === 0) issues.push({ field: "human.occupancy", message: "debe ser mayor que 0" });
  const a = (k: string): number | undefined => values.get(`agent.${k}`);
  if (a("bookingRate") !== undefined && a("transferRate") !== undefined && (a("bookingRate") as number) + (a("transferRate") as number) > 1) {
    issues.push({ field: "agent.bookingRate", message: "bookingRate + transferRate no puede pasar de 1: una llamada no cierra cita sola y además se transfiere" });
  }
  if (issues.length > 0) return { issues };
  return { scenario: raw as unknown as Scenario, issues };
}
