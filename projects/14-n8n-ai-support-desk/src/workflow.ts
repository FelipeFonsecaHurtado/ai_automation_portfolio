// Lectura del flujo exportado de n8n (JSON) y utilidades para mirar dentro de él.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Los parámetros de un nodo de n8n son JSON libre: aquí sí conviene `any`.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Json = Record<string, any>;

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  parameters: Json;
  position?: number[];
  onError?: string;
  retryOnFail?: boolean;
  maxTries?: number;
  executeOnce?: boolean;
  alwaysOutputData?: boolean;
  webhookId?: string;
  credentials?: Json;
}

export interface Link {
  node: string;
  type: string;
  index: number;
}

export interface Workflow {
  name: string;
  nodes: N8nNode[];
  // conexiones[origen][tipo de salida][número de salida] = destinos
  connections: Record<string, Record<string, Link[][]>>;
  settings?: Json;
  active?: boolean;
  pinData?: Json;
}

// WORKFLOW_FILE solo lo usa `npm run mutate`, para probar una versión rota del flujo sin tocar el archivo real.
export const WORKFLOW_URL = process.env.WORKFLOW_FILE ? pathToFileURL(process.env.WORKFLOW_FILE) : new URL("../workflow/soporte-ia-demo.json", import.meta.url);

export function loadWorkflow(path: URL | string = WORKFLOW_URL): Workflow {
  return JSON.parse(readFileSync(path, "utf8")) as Workflow;
}

export function getNode(wf: Workflow, name: string): N8nNode {
  const node = wf.nodes.find((n) => n.name === name);
  if (!node) throw new Error(`No existe el nodo «${name}»`);
  return node;
}

export function codeOf(wf: Workflow, name: string): string {
  return String(getNode(wf, name).parameters.jsCode ?? "");
}

/** Todos los textos que hay dentro de un valor (parámetros anidados incluidos). */
export function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

/** Nombres de nodo que un texto llama con $('Nombre'). */
export function referencedNodes(text: string): string[] {
  return [...text.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]!);
}

/** Destinos de una salida concreta de un nodo (vacío si no hay conexión). */
export function targets(wf: Workflow, from: string, output = 0, type = "main"): string[] {
  return (wf.connections[from]?.[type]?.[output] ?? []).map((l) => l.node);
}
