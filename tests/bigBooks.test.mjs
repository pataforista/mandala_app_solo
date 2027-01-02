// Variedad en libros grandes: motivos, tramas y estilos repartidos por todo el libro. `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { THEME_MOTIFS, MOTIFS, motifDealer, motifVocabulary, isSimpleMotif } from "../js/generators/motifs.js";
import { planBook, bestSellerProfile, stylesForSize, BOOK_THEMES, PATTERN_BACKGROUNDS, packTheme } from "../js/core/bookPlan.js";
import { PATTERN_THEMES } from "../js/generators/pageComposer.js";
import { mulberry32 } from "../js/core/prng.js";

test("cada paquete y cada tema tienen vocabulario propio de al menos doce motivos", () => {
  for (const [k, t] of Object.entries(BOOK_THEMES)) {
    if (k === "none") continue;
    assert.ok(Object.keys(THEME_MOTIFS[t.scatterTheme]).length >= 12, k);
    for (const p of [...t.packages, ...t.related]) assert.ok(motifVocabulary(packTheme(p)), `${k}: ${p} sin motivos`);
  }
  for (const [k, m] of Object.entries(MOTIFS)) assert.ok(m.main.length && m.alt && m.alt !== k, k);
});

test("motivos en 100 páginas: todos salen, ninguno acapara y no se repiten en páginas seguidas", () => {
  for (const [theme, W] of Object.entries(THEME_MOTIFS)) for (const s of [1, 2, 3]) {
    const deal = motifDealer(mulberry32(s)), n = new Map(); let last = [];
    for (let i = 0; i < 100; i++) {
      const own = Object.keys(deal(theme));
      assert.ok(own.length >= 4 && own.some(isSimpleMotif), `${theme}: página ${i}`);
      assert.ok(!own.some(k => last.includes(k)), `${theme}: ${own.filter(k => last.includes(k))} repetido en ${i}`);
      own.forEach(k => n.set(k, (n.get(k) || 0) + 1)); last = own;
    }
    for (const k of Object.keys(W)) assert.ok(n.get(k) > 0 && n.get(k) <= 60, `${theme}: ${k} ${n.get(k)}`);
  }
});

test("tramas en 100 páginas: ninguna pasa de ocho", () => {
  assert.deepEqual(PATTERN_BACKGROUNDS, PATTERN_THEMES);
  const plan = planBook({ count: 100, seed: 5, ...bestSellerProfile("KDP_8_5x11") }), n = {};
  for (const p of plan) if (PATTERN_THEMES.includes(p.background)) n[p.background] = (n[p.background] || 0) + 1;
  assert.ok(Object.keys(n).length >= 14, JSON.stringify(n));
  assert.ok(Math.max(...Object.values(n)) <= 8, JSON.stringify(n));
});

test("estilos: el libro corto no cambia; el grande suma afines y ninguno pasa de la mitad", () => {
  assert.deepEqual(stylesForSize(["boho", "floral"], [3, 1], 40), { styles: ["boho", "floral"], styleWeights: [3, 1] });
  for (const t of Object.values(BOOK_THEMES).filter(t => t.styles)) {
    const r = stylesForSize(t.styles, t.styleWeights, 100), sum = r.styleWeights.reduce((a, b) => a + b, 0);
    assert.ok(r.styles.length >= 5 && new Set(r.styles).size === r.styles.length);
    assert.ok(Math.max(...r.styleWeights) / sum < 0.5);
    assert.equal(r.styleWeights.indexOf(Math.max(...r.styleWeights)), t.styleWeights.indexOf(Math.max(...t.styleWeights)), "conserva su estilo principal");
  }
});
