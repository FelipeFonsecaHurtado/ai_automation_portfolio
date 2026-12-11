import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSnapshot, SnapshotError } from "../src/snapshot.ts";
import { diffSnapshots, hasHighSeverity, isSensitiveField } from "../src/diff.ts";
import { planRecovery } from "../src/recovery.ts";
import { formatDiff, formatRecovery } from "../src/report.ts";
import type { Item, Snapshot } from "../src/types.ts";

const snap = (objects: Record<string, Item[]>): Snapshot => ({ objects });
const ex = (f: string): Snapshot => parseSnapshot(readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"), f);

test("parseSnapshot valida estructura, ids y tipos de valor", () => {
  assert.throws(() => parseSnapshot("no json"), SnapshotError);
  assert.throws(() => parseSnapshot("[]"), /debe ser un objeto/);
  assert.throws(() => parseSnapshot("{}"), /falta "objects"/);
  assert.throws(() => parseSnapshot('{"objects":{"a":{}}}'), /debe ser un arreglo/);
  assert.throws(() => parseSnapshot('{"objects":{"a":[{"x":1}]}}'), /no tiene "id"/);
  assert.throws(() => parseSnapshot('{"objects":{"a":[{"id":"1"},{"id":"1"}]}}'), /id repetido/);
  assert.throws(() => parseSnapshot('{"objects":{"a":[{"id":"1","x":{"y":1}}]}}'), /solo admite/);
  assert.equal(parseSnapshot('{"objects":{"a":[{"id":"1","x":["p","q"]}]}}').objects.a?.length, 1);
});

test("detecta borrados, agregados y cambios con el campo exacto", () => {
  const d = diffSnapshots(
    snap({ ext: [{ id: "1", name: "A" }, { id: "2", name: "B" }] }),
    snap({ ext: [{ id: "1", name: "A2" }, { id: "3", name: "C" }] }),
  );
  assert.deepEqual(d.map((x) => `${x.kind}:${x.id}`).sort(), ["added:3", "changed:1", "removed:2"]);
  assert.equal(d.find((x) => x.kind === "changed")?.fields[0]?.field, "name");
});

test("un tipo que desaparece o aparece completo cuenta como borrados o agregados", () => {
  const d = diffSnapshots(snap({ a: [{ id: "1" }] }), snap({ b: [{ id: "1" }] }));
  assert.deepEqual(d.map((x) => `${x.kind}:${x.type}`).sort(), ["added:b", "removed:a"]);
});

test("el orden de una lista no cuenta como cambio, pero agregar un miembro sí", () => {
  const a = snap({ g: [{ id: "g", members: ["1", "2"] }] });
  assert.equal(diffSnapshots(a, snap({ g: [{ id: "g", members: ["2", "1"] }] })).length, 0);
  assert.equal(diffSnapshots(a, snap({ g: [{ id: "g", members: ["2", "1", "3"] }] })).length, 1);
});

test("vacío, null y campo ausente se tratan igual", () => {
  assert.equal(diffSnapshots(snap({ a: [{ id: "1", x: null }] }), snap({ a: [{ id: "1" }] })).length, 0);
});

test("severidad: borrado alta, cambio de enrutamiento media, resto baja", () => {
  const d = diffSnapshots(
    snap({ r: [{ id: "a", destination: "x" }, { id: "b", name: "n" }, { id: "c" }] }),
    snap({ r: [{ id: "a", destination: "y" }, { id: "b", name: "m" }, { id: "d" }] }),
  );
  const sev = Object.fromEntries(d.map((x) => [x.id, x.severity]));
  assert.deepEqual(sev, { c: "high", a: "medium", b: "low", d: "low" });
  assert.equal(d[0]?.severity, "high");
  assert.equal(hasHighSeverity(d), true);
});

test("los secretos se detectan por nombre y su valor nunca sale en el informe", () => {
  assert.ok(["secret", "password", "api_key", "authToken", "passwd"].every(isSensitiveField));
  assert.ok(!["name", "host", "prefix"].some(isSensitiveField));
  const before = ex("inventario-antes.json");
  const after = ex("inventario-despues.json");
  const text = formatDiff(diffSnapshots(before, after)) + formatRecovery(planRecovery(before, after, diffSnapshots(before, after)));
  assert.ok(!text.includes("clave-vieja") && !text.includes("clave-nueva"));
  assert.match(text, /secret: \(el valor cambió; no se muestra\)/);
});

test("recuperación: restaura lo conocido y deduce solo si TODAS las hermanas coinciden", () => {
  const before = snap({ l: [{ id: "1", p: "55", t: "a" }, { id: "2", p: "55", t: "b" }, { id: "3", name: "Sur" }] });
  const after = snap({ l: [{ id: "1", p: "55", t: "a" }, { id: "2", p: "55", t: "b" }] });
  const [s] = planRecovery(before, after, diffSnapshots(before, after));
  assert.deepEqual(s?.known, { name: "Sur" });
  assert.deepEqual(s?.deduced, [{ field: "p", value: "55", siblings: 2 }]);
  assert.deepEqual(s?.unknown, [{ field: "t", reason: "sin-consenso" }]);
});

test("recuperación: con una sola hermana no se deduce nada (no se adivina)", () => {
  const before = snap({ l: [{ id: "1", p: "55" }, { id: "2" }] });
  const after = snap({ l: [{ id: "1", p: "55" }] });
  const [s] = planRecovery(before, after, diffSnapshots(before, after));
  assert.deepEqual(s?.deduced, []);
  assert.deepEqual(s?.unknown, [{ field: "p", reason: "sin-hermanos" }]);
});

test("recuperación: los secretos se regeneran y nunca se copian ni se deducen", () => {
  const before = snap({ t: [{ id: "a", host: "h", secret: "S1" }, { id: "b", host: "h", secret: "S1" }, { id: "c", host: "h", secret: "S1" }] });
  const after = snap({ t: [{ id: "a", host: "h", secret: "S1" }, { id: "b", host: "h", secret: "S1" }] });
  const [s] = planRecovery(before, after, diffSnapshots(before, after));
  assert.deepEqual(s?.regenerate, ["secret"]);
  assert.deepEqual(s?.known, { host: "h" });
  assert.ok(!JSON.stringify(s).includes("S1"));
});

test("sin borrados no hay plan", () => {
  const a = snap({ x: [{ id: "1" }] });
  assert.deepEqual(planRecovery(a, a, diffSnapshots(a, a)), []);
  assert.equal(formatRecovery([]), "");
  assert.match(formatDiff([]), /Sin diferencias/);
});

test("ejemplo completo: la línea borrada se recupera con lo conocido, lo deducido y lo que hay que preguntar", () => {
  const before = ex("inventario-antes.json");
  const after = ex("inventario-despues.json");
  const diffs = diffSnapshots(before, after);
  assert.deepEqual(diffs.map((d) => d.severity), ["high", "medium", "medium", "low", "low"]);
  const [s] = planRecovery(before, after, diffs);
  assert.equal(s?.id, "linea-03");
  assert.deepEqual(s?.known, { name: "Linea Sur" });
  assert.deepEqual(s?.deduced.map((d) => d.field), ["outbound_route", "prefix"]);
  assert.deepEqual(s?.unknown, [{ field: "trunk", reason: "sin-consenso" }]);
});

test("el informe sale en inglés y no pasa de 100 columnas", () => {
  const before = ex("inventario-antes.json");
  const after = ex("inventario-despues.json");
  const diffs = diffSnapshots(before, after);
  for (const lang of ["es", "en"] as const) {
    const text = formatDiff(diffs, lang) + "\n" + formatRecovery(planRecovery(before, after, diffs), lang);
    for (const l of text.split("\n")) assert.ok(l.length <= 100, l);
  }
  assert.match(formatDiff(diffs, "en"), /REMOVED/);
  assert.match(formatRecovery(planRecovery(before, after, diffs), "en"), /DEDUCED from sibling lines, verify/);
});
