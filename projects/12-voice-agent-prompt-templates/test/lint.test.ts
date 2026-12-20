import { test } from "node:test";
import assert from "node:assert/strict";
import { findRealLookingData, lintExample, lintTemplate, undeclaredVariables } from "../src/lint.ts";

test("datos de ejemplo permitidos: example.com, 0000 en teléfonos, rangos de documentación", () => {
  assert.deepEqual(findRealLookingData("sip:asesores@example.com y 601 000 0000 y 203.0.113.9"), []);
});

test("detecta correos, teléfonos, URLs e IPs que parecen reales", () => {
  const found = findRealLookingData("escribe a ana@gmail.com, llama al 310 456 7821, entra a https://miempresa.co/x o a 8.8.8.8");
  assert.equal(found.length, 4);
});

test("variables {x} usadas deben estar declaradas en Contexto", () => {
  const prompt = "## Contexto\n- `{contact_name}`: nombre\n\n## Flujo de la conversación\nHola {contact_name}, {otra_variable}.";
  assert.deepEqual(undeclaredVariables(prompt), ["otra_variable"]);
});

test("un ejemplo con una marca sin reemplazar falla", () => {
  const issues = lintExample("## Contexto\n[CAMBIA AQUÍ: algo]\n", "es");
  assert.ok(issues.some((i) => i.kind === "marcador-sin-reemplazar"));
});

test("un ejemplo limpio no tiene problemas", () => {
  assert.deepEqual(lintExample("<!-- EJEMPLO ya lleno -->\n## Contexto\n- `{a}`: x\n\nHola {a}\n", "es"), []);
});

test("la plantilla necesita marcas bien formadas y suficientes", () => {
  const pocas = lintTemplate("## X\n> ✏️ CAMBIA AQUÍ — Título: instrucción\n", "es");
  assert.ok(pocas.some((i) => i.kind === "pocas-marcas"));
  const mal = lintTemplate("## X\n> ✏️ CAMBIA AQUÍ sin formato\n", "es", 1);
  assert.ok(mal.some((i) => i.kind === "marcador-mal-formado"));
  const bien = lintTemplate("## X\n> ✏️ CAMBIA AQUÍ — Título: instrucción\n[CAMBIA AQUÍ: a] [CAMBIA AQUÍ: b]\n", "es", 3);
  assert.deepEqual(bien, []);
});
