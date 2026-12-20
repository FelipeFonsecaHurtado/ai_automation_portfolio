import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "../src/render.ts";

const none = (): string => {
  throw new Error("sin trozos");
};

test("el bloque editable: la plantilla trae el aviso y el ejemplo trae el contenido", () => {
  const r = render("A\n<!--EDIT Herramientas: lista las tuyas.-->\n- uno\n- dos\n<!--/EDIT-->\nZ\n", "es", none);
  assert.match(r.template, /> ✏️ CAMBIA AQUÍ — Herramientas: lista las tuyas\./);
  assert.doesNotMatch(r.template, /- uno/);
  assert.match(r.example, /- uno\n- dos/);
  assert.doesNotMatch(r.example, /CAMBIA AQUÍ — /);
  assert.equal(r.blocks, 1);
});

test("la marca en línea: la plantilla pide, el ejemplo da el valor", () => {
  const r = render("Eres [[EDIT: nombre del agente | Laura]].\n", "es", none);
  assert.match(r.template, /Eres \[CAMBIA AQUÍ: nombre del agente\]\./);
  assert.match(r.example, /Eres Laura\./);
  assert.equal(r.inlines, 1);
});

test("en inglés las marcas dicen CHANGE HERE", () => {
  const r = render("You are [[EDIT: agent name | Laura]].\n<!--EDIT Tools: list yours.-->\n- x\n<!--/EDIT-->\n", "en", none);
  assert.match(r.template, /\[CHANGE HERE: agent name\]/);
  assert.match(r.template, /> ✏️ CHANGE HERE — Tools: list yours\./);
});

test("INCLUDE mete el trozo y reemplaza las claves %x%", () => {
  const r = render('<!--INCLUDE t marca="Acme"-->\n', "es", (n) => (n === "t" ? "Hola %marca%\n" : ""));
  assert.match(r.example, /Hola Acme/);
  assert.match(r.template, /Hola Acme/);
});

test("INCLUDE con una clave sin valor falla", () => {
  assert.throws(() => render("<!--INCLUDE t-->\n", "es", () => "Hola %marca%\n"), /falta el valor de «marca»/);
});

test("las marcas dentro de un trozo incluido también se procesan", () => {
  const r = render("<!--INCLUDE t-->\n", "es", () => "- [[EDIT: dato | 42]]\n");
  assert.match(r.template, /\[CAMBIA AQUÍ: dato\]/);
  assert.match(r.example, /- 42/);
});

test("un bloque sin cerrar o un INCLUDE sin cerrar falla con un error claro", () => {
  assert.throws(() => render("<!--EDIT Algo: x-->\n- a\n", "es", none));
  assert.throws(() => render("<!--INCLUDE a b-->\n", "es", none));
});

test("el ejemplo no deja ninguna marca y la plantilla sí", () => {
  const r = render("[[EDIT: x | y]]\n<!--EDIT T: i-->\n- c\n<!--/EDIT-->\n", "es", none);
  assert.doesNotMatch(r.example.replace(/^<!--[\s\S]*?-->\n/, ""), /CAMBIA AQUÍ|\[\[|<!--EDIT/);
  assert.match(r.template, /CAMBIA AQUÍ/);
});
