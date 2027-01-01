import { answer } from "../src/scenarios.ts";
import { Sim, type Item } from "../src/sim.ts";
import { loadTables, type Tables } from "../src/tables.ts";
import { loadWorkflow, type Json, type Workflow } from "../src/workflow.ts";

export const wf: Workflow = loadWorkflow();
export const tables: Tables = loadTables();
export const newSim = (): Sim => new Sim(structuredClone(wf));

/** Un caso ya preparado por «Preparar caso», con lo mínimo que lee «Armar borrador». */
export function preparedCase(overrides: Json = {}): Json {
  return { prueba: false, deal_id: "123", cliente: "Cliente A", solicitud: "Texto del cliente", tenia_clave: false, equipo_respondio: false, ...overrides };
}

export interface DraftOptions {
  c?: Json;
  /** Respuesta de la IA; null = la IA falló. */
  out?: Json | null;
  /** Lo que leyó «Caso» (etapa, correo, contacto). Sin esto, el flujo se comporta como en la corrida manual. */
  origen?: Json;
  /** Lo que produjo «Configuración». */
  cfg?: Json;
}

export function draft(o: DraftOptions = {}): Json {
  const sim = newSim();
  sim.setOutput("Preparar caso", [preparedCase(o.c)]);
  if (o.origen) sim.setOutput("Caso", [o.origen]);
  if (o.cfg) sim.setOutput("Configuración", [o.cfg]);
  const agent: Json = o.out === null ? { json: { error: "La IA no respondió" } } : { json: { output: o.out ?? answer() } };
  return sim.runCode("Armar borrador", [agent])[0]!.json;
}

/** Un caso real listo para enviar: en etapa Nuevo, con correo y contacto, en modo enviar. */
export const ENVIAR = { origen: { etapa: "C1:NEW", correo: "soporte@cliente-a.example", contacto_id: "7" }, cfg: { modo: "enviar", solo_enviar_a: "" } };

/** Corre «Preparar caso» con casos y tablas a elección (por defecto, los de ejemplo). */
export function prepare(cases: Json[], t: Tables = tables, real = false): Json[] {
  const sim = newSim();
  sim.setOutput(real ? "Caso" : "Casos de prueba", cases);
  sim.setOutput("Leer correos autorizados", t.correos);
  sim.setOutput("Leer fichas", t.fichas);
  return sim.runCode("Preparar caso", t.fichas).map((i) => i.json);
}

export const items = (list: Item[]): Json[] => list.map((i) => i.json);
