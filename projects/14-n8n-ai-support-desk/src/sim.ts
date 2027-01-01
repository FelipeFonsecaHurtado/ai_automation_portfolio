// Banco de pruebas: ejecuta fuera de n8n el código y las expresiones del flujo.
// NO reemplaza a n8n: imita lo justo (nodos Code, condiciones IF, expresiones, nodo Set y tablas)
// para comprobar la lógica. La IA, Bitrix24 y el envío real no están: se simulan desde afuera.
import vm from "node:vm";
import { getNode, type Json, type Workflow } from "./workflow.ts";
import type { Tables } from "./tables.ts";

export interface Item {
  json: Json;
  pairedItem?: unknown;
}

const CODE = "n8n-nodes-base.code";
const IF = "n8n-nodes-base.if";
const SET = "n8n-nodes-base.set";

/** Lo que devuelve un nodo Code puede ser un ítem, varios o ninguno; además lo pasamos por JSON para quitar el «reino» de vm. */
function toItems(result: unknown): Item[] {
  const list = Array.isArray(result) ? result : result == null ? [] : [result];
  return JSON.parse(JSON.stringify(list)) as Item[];
}

export class Sim {
  readonly wf: Workflow;
  /** Fecha fija para que las expresiones con $now sean repetibles. */
  readonly now = new Date("2027-01-01T12:00:00.000Z");
  private readonly store = new Map<string, Item[]>();

  constructor(wf: Workflow) {
    this.wf = wf;
  }

  /** Deja anotado lo que un nodo «ya produjo», para que $('Nodo') lo encuentre. */
  setOutput(name: string, items: Json[]): void {
    getNode(this.wf, name);
    this.store.set(name, items.map((j) => ("json" in j ? (j as Item) : { json: j })));
  }

  output(name: string): Item[] {
    return this.store.get(name) ?? [];
  }

  private dollar(originIndex: number) {
    const store = this.store;
    return (name: string) => {
      const items = store.get(name);
      const need = (): Item[] => {
        if (!items) throw new Error(`n8n: el nodo «${name}» no se ha ejecutado`);
        return items;
      };
      return {
        isExecuted: items !== undefined,
        first: () => {
          const item = need()[0];
          if (!item) throw new Error(`n8n: «${name}» no devolvió datos`);
          return item;
        },
        last: () => {
          const all = need();
          const item = all[all.length - 1];
          if (!item) throw new Error(`n8n: «${name}» no devolvió datos`);
          return item;
        },
        all: () => need(),
        get item() {
          const item = need()[originIndex];
          if (!item) throw new Error(`n8n: «${name}» no tiene el ítem ${originIndex}`);
          return item;
        },
      };
    };
  }

  private nowShim() {
    const at = (d: Date) => ({ toISO: () => d.toISOString() });
    return {
      ...at(this.now),
      plus: (n: number, unit: string) => {
        if (unit !== "hour" && unit !== "hours") throw new Error(`$now.plus: solo se simula «hour», no «${unit}»`);
        return at(new Date(this.now.getTime() + n * 3_600_000));
      },
    };
  }

  /** Ejecuta un nodo Code como lo haría n8n. `origin[k]` = ítem original al que corresponde la entrada k (para `.item`). */
  runCode(name: string, input: Json[] = [{ json: {} }], origin?: number[]): Item[] {
    const node = getNode(this.wf, name);
    if (node.type !== CODE) throw new Error(`«${name}» no es un nodo Code`);
    const items = input.map((j) => ("json" in j ? (j as Item) : { json: j }));
    const body = `(function () {\n${String(node.parameters.jsCode)}\n})()`;
    const run = (ctx: Json) => vm.runInNewContext(body, ctx, { timeout: 2000 });
    if (node.parameters.mode !== "runOnceForEachItem") {
      const ctx = {
        $: this.dollar(0),
        $now: this.nowShim(),
        $input: { all: () => items, first: () => items[0], last: () => items[items.length - 1], item: items[0] },
      };
      return toItems(run(ctx));
    }
    const out: Item[] = [];
    items.forEach((item, k) => {
      const ctx = {
        $: this.dollar(origin?.[k] ?? k),
        $now: this.nowShim(),
        $json: item.json,
        $input: { item, first: () => item, all: () => items },
      };
      out.push(...toItems(run(ctx)));
    });
    return out;
  }

  /**
   * Evalúa un texto con expresiones de n8n: «={{ código }}» devuelve el valor tal cual (número, texto, objeto);
   * «=https://x/{{ código }}/y» arma un texto. Un texto que no empieza con «=» se devuelve igual.
   */
  expr(text: string, ctx: { json?: Json; origin?: number } = {}): unknown {
    if (!text.startsWith("=")) return text;
    const body = text.slice(1);
    const scope = { $json: ctx.json ?? {}, $: this.dollar(ctx.origin ?? 0), $now: this.nowShim() };
    const evaluate = (code: string): unknown => vm.runInNewContext(`(${code})`, scope, { timeout: 2000 });
    const whole = /^\{\{([\s\S]*)\}\}$/.exec(body.trim());
    if (whole && !whole[1]!.includes("{{")) return evaluate(whole[1]!);
    return body.replace(/\{\{([\s\S]*?)\}\}/g, (_all, code: string) => String(evaluate(code)));
  }

  /** Evalúa el parámetro de un nodo que es una expresión (por ejemplo, el cuerpo JSON de una llamada HTTP). */
  param(name: string, path: string[], ctx: { json?: Json; origin?: number } = {}): unknown {
    let value: unknown = getNode(this.wf, name).parameters;
    for (const key of path) value = (value as Json)[key];
    return this.expr(String(value), ctx);
  }

  /** Decide por qué salida saldría un ítem en un nodo IF: true = salida 0, false = salida 1. */
  evalIf(name: string, json: Json, origin = 0): boolean {
    const node = getNode(this.wf, name);
    if (node.type !== IF) throw new Error(`«${name}» no es un nodo IF`);
    const { conditions, combinator } = node.parameters.conditions as {
      conditions: { leftValue: string; operator: { type: string; operation: string }; rightValue: unknown }[];
      combinator: string;
    };
    const results = conditions.map((c) => {
      const left = this.expr(c.leftValue, { json, origin });
      const { type, operation } = c.operator;
      if (type === "number" && operation === "gt") return Number(left) > Number(c.rightValue);
      if (type === "string" && operation === "empty") return left === undefined || left === null || left === "";
      if (type === "boolean" && operation === "true") return left === true;
      if (type === "boolean" && operation === "false") return left === false;
      throw new Error(`Operador sin simular: ${type}/${operation}`);
    });
    return combinator === "or" ? results.some(Boolean) : results.every(Boolean);
  }

  /** Lo que produce el nodo «Configuración» (un nodo Set). Se pueden pisar valores para probar otros modos. */
  config(overrides: Json = {}): Json {
    const node = getNode(this.wf, "Configuración");
    if (node.type !== SET) throw new Error("«Configuración» no es un nodo Set");
    const cfg: Json = {};
    for (const a of node.parameters.assignments.assignments as { name: string; type: string; value: unknown }[]) {
      cfg[a.name] = a.type === "number" ? Number(a.value) : a.value;
    }
    return { ...cfg, ...overrides };
  }
}

// ---------------------------------------------------------------------------------------------
// Corrida manual: lo que hace el disparador «Probar sin Bitrix» con los ocho casos inventados.
// ---------------------------------------------------------------------------------------------

/** Lo que devolvería el modelo (campos del «Formato de salida»). null = la IA falló. */
export type AiAnswer = Json | null;
export type AiFn = (prepared: Json) => AiAnswer;

export interface CaseResult {
  id: string;
  title: string;
  client: string;
  /** Por qué no se usó la IA (vacío si se usó). */
  reason: string;
  used_ai: boolean;
  outcome: string;
  urgent: boolean;
  plan: { responder: boolean; etapa: string };
  comment: string;
}

export function runManual(sim: Sim, tables: Tables, ai: AiFn, config?: Json): CaseResult[] {
  sim.setOutput("Probar sin Bitrix", [{}]);
  sim.setOutput("Casos de prueba", sim.runCode("Casos de prueba"));
  sim.setOutput("Leer correos autorizados", tables.correos);
  sim.setOutput("Leer fichas", tables.fichas);
  if (config) sim.setOutput("Configuración", [config]);
  const prepared = sim.runCode("Preparar caso", tables.fichas);
  sim.setOutput("Preparar caso", prepared.map((p) => p.json));
  return prepared.map((p, i): CaseResult => {
    const base = { id: String(p.json.deal_id), title: String(p.json.titulo_ia), client: String(p.json.cliente) };
    if (!sim.evalIf("¿Cliente identificado?", p.json)) {
      const out = sim.runCode("Pasar a una persona", [p], [i])[0]!.json;
      return { ...base, reason: String(p.json.motivo), used_ai: false, outcome: out.resultado, urgent: false, plan: out.plan, comment: out.comentario };
    }
    const answer = ai(p.json);
    const agent = answer ? { json: { output: answer } } : { json: { error: "La IA no respondió" } };
    const out = sim.runCode("Armar borrador", [agent], [i])[0]!.json;
    return { ...base, reason: "", used_ai: true, outcome: out.resultado, urgent: out.urgente, plan: out.plan, comment: out.comentario };
  });
}
