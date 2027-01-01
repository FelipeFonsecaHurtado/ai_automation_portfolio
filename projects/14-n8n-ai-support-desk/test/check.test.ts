// La revisión de consistencia tiene que saltar cuando alguien adapta el flujo y deja algo a medias.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkWorkflow } from "../src/check.ts";
import type { Tables } from "../src/tables.ts";
import { getNode, type Workflow } from "../src/workflow.ts";
import { tables, wf } from "./helpers.ts";

const reglas = (w: Workflow, t: Tables = tables) => [...new Set(checkWorkflow(w, t).map((p) => p.rule))];
const copia = () => structuredClone(wf);
const editCode = (w: Workflow, name: string, from: string | RegExp, to: string) => {
  const node = getNode(w, name);
  const before = String(node.parameters.jsCode);
  node.parameters.jsCode = before.replace(from, to);
  assert.notEqual(node.parameters.jsCode, before, "la edición de la prueba no cambió nada");
};
const editConfig = (w: Workflow, key: string, value: unknown) => {
  const a = (getNode(w, "Configuración").parameters.assignments.assignments as { name: string; value: unknown }[]).find((x) => x.name === key)!;
  a.value = value;
};

test("el flujo de ejemplo pasa todas las reglas", () => {
  assert.deepEqual(reglas(wf), []);
});

test("renombrar un nodo sin actualizar conexiones y código lo detecta", () => {
  const w = copia();
  getNode(w, "Leer aviso").name = "Leer el aviso";
  assert.deepEqual(reglas(w), ["conexiones", "referencias"]);
});

test("dos nodos con el mismo nombre", () => {
  const w = copia();
  getNode(w, "Mover de etapa").name = "Leer fichas";
  assert.ok(reglas(w).includes("nombres"));
});

test("cambiar el asunto del correo en un solo nodo rompe la protección contra responder dos veces", () => {
  const w = copia();
  editCode(w, "Armar borrador", "'Soporte Demo - Caso #'", "'Soporte - Caso #'");
  assert.deepEqual(reglas(w), ["asunto"]);
});

test("si no hay asunto en alguno de los dos nodos, también avisa", () => {
  const w = copia();
  editCode(w, "Caso", /Soporte Demo - Caso #/, "Soporte Demo - Caso ");
  assert.deepEqual(reglas(w), ["asunto"]);
});

test("una clave de configuración que se lee pero no existe", () => {
  const w = copia();
  const a = getNode(w, "Configuración").parameters.assignments.assignments as { name: string }[];
  a.splice(a.findIndex((x) => x.name === "remitente"), 1);
  assert.deepEqual(reglas(w), ["configuracion"]);
});

test("un campo nuevo en el código que no está en el formato de salida de la IA, o que no es obligatorio", () => {
  const w = copia();
  editCode(w, "Armar borrador", "r.nota_interna", "r.nota_interna && r.prioridad");
  assert.deepEqual(reglas(w), ["esquema"]);
  const v = copia();
  const formato = getNode(v, "Formato de salida");
  const esquema = JSON.parse(String(formato.parameters.inputSchema));
  esquema.required = esquema.required.filter((c: string) => c !== "faltan_datos");
  formato.parameters.inputSchema = JSON.stringify(esquema);
  assert.deepEqual(reglas(v), ["esquema"]);
});

test("el modo enviar, una clave real, un correo filtrado, credenciales guardadas o un token en el texto", () => {
  const casos: [string, (w: Workflow) => void][] = [
    ["modo enviar", (w) => editConfig(w, "modo", "enviar")],
    ["clave real", (w) => editConfig(w, "token_aviso", "a1b2c3d4e5")],
    ["dirección real", (w) => editConfig(w, "bitrix_url", "https://miempresa.bitrix24.co/rest/1/abc123/")],
    ["solo_enviar_a", (w) => editConfig(w, "solo_enviar_a", "alguien@cliente-a.example")],
    ["credenciales", (w) => (getNode(w, "Claude").credentials = { anthropicApi: { id: "1", name: "x" } })],
    ["token", (w) => (getNode(w, "Consultar el pipeline").parameters.headerNote = "Bearer abcdefghijklmnopqrstuvwxyz123456")],
  ];
  for (const [nombre, cambiar] of casos) {
    const w = copia();
    cambiar(w);
    assert.deepEqual(reglas(w), ["modo"], nombre);
  }
});

test("un correo o un teléfono que no son de ejemplo", () => {
  const a = copia();
  editCode(a, "Casos de prueba", "soporte@cliente-a.example', 'Llamadas", "juan@gmail.com', 'Llamadas");
  assert.deepEqual(reglas(a), ["ejemplos"]);
  const b = copia();
  editCode(b, "Casos de prueba", "+1 (202) 555-0101", "+57 300 123 4567");
  assert.deepEqual(reglas(b), ["ejemplos"]);
  const t: Tables = { ...tables, correos: [...tables.correos, { correo: "real@empresa.com", cliente: "Cliente A", confirmado: true, persona: "X" }] };
  assert.deepEqual(reglas(wf, t), ["ejemplos"]);
});

test("una ficha que falta o a la que le falta una sección", () => {
  assert.deepEqual(reglas(wf, { ...tables, fichas: tables.fichas.filter((f) => f.cliente !== "Cliente B") }), ["tablas"]);
  const sinUrgente: Tables = { ...tables, fichas: tables.fichas.map((f) => ({ ...f, ficha: f.ficha.split("\n").filter((l) => !l.startsWith("URGENTE:")).join("\n") })) };
  assert.deepEqual(reglas(wf, sinUrgente), ["tablas"]);
});

test("el nombre del nodo de espera dice unos minutos y la configuración otros", () => {
  const w = copia();
  editConfig(w, "minutos_espera", 5);
  assert.deepEqual(reglas(w), ["espera"]);
});
