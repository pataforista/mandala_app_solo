import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8"), code = fs.readFileSync("js/app.js", "utf8");
const panel = (name) => new RegExp(`<section class="panel" data-panel="${name}"[\\s\\S]*?</section>`).exec(html)?.[0] || "";

test("navegación: cada botón abre un panel que existe y sólo uno empieza visible", () => {
  const nav = /<nav id="mainNav"[\s\S]*?<\/nav>/.exec(html)[0];
  const buttons = [...nav.matchAll(/data-panel="(\w+)"/g)].map(m => m[1]);
  const panels = [...html.matchAll(/<section class="panel" data-panel="(\w+)"([^>]*)>/g)];
  assert.deepEqual(buttons, panels.map(m => m[1]));
  assert.equal(panels.filter(m => !/\shidden/.test(m[2])).length, 1);
});

test("navegación: los menús de cada panel empiezan con una sola sección abierta", () => {
  for (const name of ["disenar", "libro", "imagenes"]) {
    const heads = [...panel(name).matchAll(/<sl-details[^>]*class="menu-section[^>]*>/g)].map(m => m[0]);
    assert.ok(heads.length >= 4, name);
    assert.equal(heads.filter(h => /\sopen/.test(h)).length, 1, name);
  }
});

test("navegación: cada etiqueta del resumen lleva a una sección que existe", () => {
  const steps = [...code.matchAll(/addPill\(.*?, "[\w-]+", (\d)/g)].map(m => m[1]);
  assert.ok(steps.length >= 8);
  for (const n of new Set(steps)) assert.ok(panel("libro").includes(`id="stepDetails${n}"`), `falta la sección ${n}`);
});
