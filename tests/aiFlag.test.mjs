import test from "node:test";
import assert from "node:assert/strict";
import { isAiImage } from "../js/core/figurePack.js";

test("isAiImage: biblioteca, fuente y casilla del usuario", () => {
  assert.equal(isAiImage({ fromLibrary: true }), true);
  assert.equal(isAiImage({ source: "Gemini (generada por el usuario)" }), true);
  assert.equal(isAiImage({ source: "Composición propia con piezas generadas con IA" }), true);
  assert.equal(isAiImage({ source: "obra propia" }), false);
  assert.equal(isAiImage({ source: "Maria Sibylla Merian, 1705" }), false);
  assert.equal(isAiImage({ fromLibrary: true, ai: false }), false);
  assert.equal(isAiImage({ source: "obra propia", ai: true }), true);
});
