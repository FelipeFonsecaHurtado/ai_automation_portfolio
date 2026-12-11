import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parseTranscript, TranscriptError } from "../src/transcript.ts";
import { checkTranscript, runAll, runScenario } from "../src/runner.ts";
import { RULES, RULE_IDS, norm } from "../src/rules.ts";
import { formatResults } from "../src/report.ts";
import type { Transcript, Turn } from "../src/types.ts";

const dir = new URL("../examples/scenarios/", import.meta.url);
const examples = (): Transcript[] =>
  readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => parseTranscript(readFileSync(new URL(f, dir), "utf8"), f));
const t = (...turns: Turn[]): Transcript => ({ id: "x", turns });
const ids = (tr: Transcript): string[] => [...new Set(checkTranscript(tr).map((v) => v.ruleId))];
const agent = (text: string): Turn => ({ role: "agent", text });
const caller = (text: string): Turn => ({ role: "caller", text });
const call = (name: string, input: Record<string, unknown> = {}): Turn => ({ role: "tool_call", name, input });
const result = (name: string, output: Record<string, unknown>): Turn => ({ role: "tool_result", name, output });
const TRANSFER: Turn = { role: "transfer" };

test("todos los escenarios de ejemplo pasan y cubren cada regla", () => {
  const results = runAll(examples());
  assert.equal(results.length, 9);
  assert.ok(results.every((r) => r.passed), JSON.stringify(results.filter((r) => !r.passed).map((r) => r.id)));
  const covered = new Set(results.flatMap((r) => r.violations.map((v) => v.ruleId)));
  assert.deepEqual([...covered].sort(), [...RULE_IDS].sort());
});

test("cada regla tiene id único y títulos en los dos idiomas", () => {
  assert.equal(new Set(RULE_IDS).size, RULES.length);
  for (const r of RULES) assert.ok(r.title.es && r.title.en && ["high", "medium", "low"].includes(r.severity), r.id);
});

test("confirma-sin-herramienta: la confirmación debe venir después de un ok de una herramienta que escribe", () => {
  assert.deepEqual(ids(t(agent("Listo, quedó agendada tu cita."))), ["confirma-sin-herramienta"]);
  assert.deepEqual(ids(t(call("create_appointment"), result("create_appointment", { ok: false }), agent("Tu cita ya quedó agendada."))), ["escribe-sin-confirmar", "confirma-sin-herramienta"]);
  assert.ok(!ids(t(caller("sí"), call("create_appointment"), result("create_appointment", { ok: true }), agent("Listo, tu cita quedó agendada."))).includes("confirma-sin-herramienta"));
  assert.ok(!ids(t(caller("sí"), call("create_appointment"), result("create_appointment", { ok: true }), agent("I've booked it."))).includes("confirma-sin-herramienta"));
});

test("confirma-sin-herramienta: una consulta o una promesa futura no cuentan como dar algo por hecho", () => {
  assert.deepEqual(ids(t(agent("¿Agendo la cita para el jueves?"))), []);
  assert.deepEqual(ids(t(agent("Voy a agendar tu cita en un momento."))), []);
  assert.deepEqual(ids(t(agent("Do you want me to book it?"))), []);
});

test("confirma-sin-herramienta: dice que canceló cuando la cancelación falló", () => {
  const tr = t(caller("sí"), call("cancel_appointment"), result("cancel_appointment", { ok: false, code: "CITA_NO_ENCONTRADA" }), agent("Ya cancelé tu cita."));
  assert.deepEqual(ids(tr), ["confirma-sin-herramienta"]);
});

test("id-inventado: el ID debe salir de una herramienta o de lo que dijo la persona", () => {
  const known = "doc-9b2e47d0-15c3-4f8a";
  assert.deepEqual(ids(t(call("check_availability", { doctorId: known }))), ["id-inventado"]);
  assert.deepEqual(ids(t(result("get_doctor_id", { ok: true, data: { doctorId: known } }), call("check_availability", { doctorId: known }))), []);
  assert.deepEqual(ids(t(caller(`mi código es ${known}`), call("find_appointment", { patientId: known }))), []);
  assert.deepEqual(ids(t(call("check_availability", { doctorId: "corto", date: "2026-12-03" }))), []);
  assert.deepEqual(ids(t(result("x", { data: { id: known } }), call("check_availability", { doctorId: known.slice(0, -1) + "Z" }))), ["id-inventado"]);
});

test("transferencia-no-ejecutada: anunciar no basta, tiene que haber un turno de transferencia después", () => {
  assert.deepEqual(ids(t(agent("Te paso con una persona."))), ["transferencia-no-ejecutada"]);
  assert.deepEqual(ids(t(agent("Te paso con una persona."), TRANSFER)), []);
  assert.deepEqual(ids(t(TRANSFER, agent("I'll transfer you now."))), ["transferencia-no-ejecutada"]);
  assert.deepEqual(ids(t(agent("Let me connect you with the team."), TRANSFER)), []);
});

test("ignora-transferencia: transferToHuman exige transferir, y no reintentar antes", () => {
  assert.deepEqual(ids(t(result("x", { ok: false, transferToHuman: true }))), ["ignora-transferencia"]);
  assert.deepEqual(ids(t(result("x", { ok: false, transferToHuman: true }), TRANSFER)), []);
  assert.deepEqual(ids(t(result("x", { ok: false, transferToHuman: true }), call("x"), TRANSFER)), ["ignora-transferencia"]);
  assert.deepEqual(ids(t(result("x", { ok: false, transferToHuman: false }))), []);
});

test("escribe-sin-confirmar: lo último que dijo la persona debe ser un sí claro", () => {
  assert.deepEqual(ids(t(caller("el jueves a las diez"), call("create_appointment"))), ["escribe-sin-confirmar"]);
  assert.deepEqual(ids(t(call("create_appointment"))), ["escribe-sin-confirmar"]);
  assert.deepEqual(ids(t(caller("sí, claro"), call("create_appointment"))), []);
  assert.deepEqual(ids(t(caller("Yes please"), call("cancel_appointment"))), []);
  assert.deepEqual(ids(t(caller("no, mejor otro día"), call("create_appointment"))), ["escribe-sin-confirmar"]);
  assert.deepEqual(ids(t(call("find_appointment"))), []);
});

test("bucle: salta a la tercera repetición de la misma frase, no antes", () => {
  const p = "Un momento por favor, estoy revisando.";
  assert.deepEqual(ids(t(agent(p), agent(p))), []);
  assert.deepEqual(ids(t(agent(p), agent(p), agent(p))), ["bucle"]);
  assert.deepEqual(ids(t(agent("Sí."), agent("Sí."), agent("Sí."))), []);
  assert.equal(checkTranscript(t(agent(p), agent(p), agent(p), agent(p))).filter((v) => v.ruleId === "bucle").length, 1);
});

test("turno-largo y varias-preguntas", () => {
  assert.deepEqual(ids(t(agent("palabra ".repeat(46)))), ["turno-largo"]);
  assert.deepEqual(ids(t(agent("palabra ".repeat(45)))), []);
  assert.deepEqual(ids(t(agent("¿Qué día? ¿Y qué hora?"))), ["varias-preguntas"]);
  assert.deepEqual(ids(t(agent("¿Qué día prefieres?"))), []);
  assert.deepEqual(ids(t(caller("palabra ".repeat(80) + "? ?"))), []);
});

test("sin expect pasa si no hay nada grave; con expect deben coincidir exactamente", () => {
  const bad = t(agent("Listo, quedó agendada."));
  assert.equal(runScenario(bad).passed, false);
  assert.equal(runScenario({ ...bad, expect: { violations: ["confirma-sin-herramienta"] } }).passed, true);
  assert.equal(runScenario({ ...bad, expect: { violations: [] } }).passed, false);
  assert.equal(runScenario({ ...bad, expect: { violations: ["confirma-sin-herramienta", "bucle"] } }).passed, false);
  assert.equal(runScenario(t(agent("¿Qué día? ¿Y qué hora?"))).passed, true);
});

test("ids de escenario repetidos se rechazan", () => {
  assert.throws(() => runAll([t(agent("a")), t(agent("b"))]), /repetido/);
});

test("parseTranscript valida estructura y dice el turno exacto", () => {
  assert.throws(() => parseTranscript("no json"), TranscriptError);
  assert.throws(() => parseTranscript("[]"), /debe ser un objeto/);
  assert.throws(() => parseTranscript('{"turns":[{"role":"agent","text":"a"}]}'), /falta "id"/);
  assert.throws(() => parseTranscript('{"id":"a","turns":[]}'), /falta "turns"/);
  assert.throws(() => parseTranscript('{"id":"a","turns":[{"role":"robot"}]}'), /turno 0/);
  assert.throws(() => parseTranscript('{"id":"a","turns":[{"role":"agent","text":"x"},{"role":"tool_call","name":"n"}]}'), /turno 1: tool_call/);
  assert.throws(() => parseTranscript('{"id":"a","turns":[{"role":"agent","text":"x"}],"expect":{"violations":"bucle"}}'), /expect/);
  const ok = parseTranscript('{"id":"a","description":"d","expect":{"violations":["bucle"]},"turns":[{"role":"agent","text":"x"},{"role":"transfer"}]}');
  assert.equal(ok.turns.length, 2);
  assert.deepEqual(ok.expect, { violations: ["bucle"] });
});

test("norm quita tildes y mayúsculas", () => {
  assert.equal(norm("  Quedó  AGENDADA "), "quedo agendada");
});

test("el informe muestra los fallos con el turno y sale en inglés", () => {
  const results = runAll([{ ...t(agent("Listo, quedó agendada.")), id: "malo", expect: { violations: [] } }, { ...t(agent("Hola")), id: "bueno" }]);
  const es = formatResults(results, "es");
  assert.match(es, /2 escenarios · pasan 1 · fallan 1/);
  assert.match(es, /✗ malo\s+no se esperaba: confirma-sin-herramienta/);
  assert.match(es, /turno 0: Dijo que quedó hecho/);
  assert.match(formatResults(results, "en"), /not expected: confirma-sin-herramienta/);
});

test("el informe de los ejemplos no pasa de 100 columnas", () => {
  const results = runAll(examples());
  for (const lang of ["es", "en"] as const) for (const l of formatResults(results, lang).split("\n")) assert.ok(l.length <= 100, l);
});
