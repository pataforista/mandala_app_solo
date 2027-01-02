import test from "node:test";
import assert from "node:assert/strict";
import { isAiImage } from "../js/core/figurePack.js";
import { assignFigureUses } from "../js/core/bookPlan.js";
import { mulberry32 } from "../js/core/prng.js";

test("isAiImage: biblioteca, fuente y casilla del usuario", () => {
  assert.equal(isAiImage({ fromLibrary: true }), true);
  assert.equal(isAiImage({ source: "Gemini (generada por el usuario)" }), true);
  assert.equal(isAiImage({ source: "Composición propia con piezas generadas con IA" }), true);
  assert.equal(isAiImage({ source: "obra propia" }), false);
  assert.equal(isAiImage({ source: "Maria Sibylla Merian, 1705" }), false);
  assert.equal(isAiImage({ fromLibrary: true, ai: false }), false);
  assert.equal(isAiImage({ source: "obra propia", ai: true }), true);
});

test("noSmall: las figuras de detalle muy fino sólo van a página completa", () => {
  const list = Array.from({ length: 20 }, (_, i) => ({ use: "figura", fig: { cls: [], noSmall: i % 2 === 0 } }));
  const uses = assignFigureUses(list, true, mulberry32(7));
  list.forEach((m, i) => { if (m.fig.noSmall) assert.equal(uses[i], "figura"); });
  assert.ok(uses.some(u => u !== "figura"));
});
