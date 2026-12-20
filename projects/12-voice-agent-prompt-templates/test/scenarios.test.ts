import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { runAll, runScenario } from "../../09-voice-agent-scenario-tests/src/runner.ts";
import { parseTranscript } from "../../09-voice-agent-scenario-tests/src/transcript.ts";
import { DEFAULT_OPTIONS } from "../../09-voice-agent-scenario-tests/src/rules.ts";
import type { Transcript } from "../../09-voice-agent-scenario-tests/src/types.ts";
import { SCENARIO_OPTIONS, WRITE_TOOLS } from "../src/scenarioOptions.ts";

const root = new URL("..", import.meta.url).pathname;
const CASES = ["ventas", "precalificacion", "soporte", "atencion", "confirmacion-citas"];
const EXAMPLE = { es: "ejemplo.md", en: "example.md" } as const;

const load = (): { case_: string; lang: "es" | "en"; file: string; t: Transcript }[] =>
  CASES.flatMap((c) =>
    readdirSync(join(root, "scenarios", c))
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => ({ case_: c, lang: (f.includes(".en.") ? "en" : "es") as "es" | "en", file: f, t: parseTranscript(readFileSync(join(root, "scenarios", c, f), "utf8"), f) })),
  );

test("hay 20 escenarios: por caso, una llamada buena y una mala, en español y en inglés", () => {
  const all = load();
  assert.equal(all.length, 20);
  for (const c of CASES) {
    for (const lang of ["es", "en"] as const) {
      const mine = all.filter((x) => x.case_ === c && x.lang === lang);
      assert.equal(mine.length, 2, `${c}/${lang}`);
      assert.deepEqual(mine.filter((x) => x.t.expect?.violations.length === 0).length, 1, `${c}/${lang}: una buena`);
      assert.deepEqual(mine.filter((x) => (x.t.expect?.violations.length ?? 0) > 0).length, 1, `${c}/${lang}: una mala`);
    }
  }
});

test("todos pasan con las opciones de las plantillas; la llamada buena sale limpia y la mala falla por lo que dice su descripción", () => {
  const results = runAll(load().map((x) => x.t), SCENARIO_OPTIONS);
  assert.ok(results.every((r) => r.passed), JSON.stringify(results.filter((r) => !r.passed).map((r) => r.id)));
  for (const r of results) {
    if (r.expected?.length === 0) assert.equal(r.violations.length, 0, r.id);
    else assert.deepEqual([...new Set(r.violations.map((v) => v.ruleId))].sort(), [...(r.expected ?? [])].sort(), r.id);
  }
});

test("cada herramienta que usa una llamada existe en el prompt de ejemplo del mismo caso e idioma", () => {
  for (const x of load()) {
    const prompt = readFileSync(join(root, "prompts", x.case_, x.lang, EXAMPLE[x.lang]), "utf8");
    for (const turn of x.t.turns) {
      if (turn.role === "tool_call") assert.ok(prompt.includes("`" + turn.name + "`") || prompt.includes("**" + turn.name + "**"), `${x.file}: la herramienta ${turn.name} no está en el prompt`);
    }
  }
});

test("la llamada buena realmente depende de la herramienta: si se le quita el ok, deja de pasar", () => {
  for (const x of load().filter((y) => y.t.expect?.violations.length === 0)) {
    const turns = x.t.turns.map((t) => (t.role === "tool_result" && WRITE_TOOLS.test(t.name) ? { ...t, output: { ok: false } } : t));
    const r = runScenario({ ...x.t, expect: undefined, turns }, SCENARIO_OPTIONS);
    // solo estos casos terminan con una frase que la regla reconoce como «dio algo por hecho» («agendada», «booked»)
    if (x.case_ === "ventas" || x.case_ === "precalificacion") assert.ok(r.violations.some((v) => v.ruleId === "confirma-sin-herramienta"), x.file);
  }
});

test("la lista de herramientas que escriben amplía a la del proyecto 09 y no incluye las que solo consultan", () => {
  for (const n of ["agendar_visita", "book_visit", "crear_ticket", "create_ticket", "registrar_solicitud", "register_request", "reprogramar_cita", "cancelar_cita"]) assert.ok(WRITE_TOOLS.test(n), n);
  for (const n of ["consultar_info", "lookup_info", "consultar_pedido", "lookup_order", "buscar_horarios", "find_slots", "consultar_cliente", "lookup_customer", "get_current_time"]) assert.ok(!WRITE_TOOLS.test(n), n);
  assert.ok(!DEFAULT_OPTIONS.writeTool.test("agendar_visita"), "con las opciones por defecto, una herramienta en español no se reconocería");
});

test("el CLI de escenarios sale con 0, y con 1 si una llamada buena deja de cumplirse", () => {
  const ok = spawnSync("node", ["scripts/scenarios.ts"], { cwd: root, encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /20 escenarios · pasan 20 · fallan 0/);
  assert.equal(spawnSync("node", ["scripts/scenarios.ts", "no-existe"], { cwd: root, encoding: "utf8" }).status === 0, false);
});
