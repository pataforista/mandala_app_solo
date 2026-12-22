import test from "node:test";
import assert from "node:assert/strict";
import { planBook, addSpecialPages, insertChapterDividers, chapterLayout } from "../js/core/bookPlan.js";
import { emptyEdits, applyEdits, removePages, removedUnits, restorePages, addPages, movePages, stepPage, editCounts, packEdits, unpackEdits } from "../js/core/bookEdits.js";

const chapters = chapterLayout(20);
const plan = insertChapterDividers(addSpecialPages(planBook({ count: 20, seed: 5, chapters, difficulty: "progresiva" }),
  { seed: 5, growth: 1, mystery: 3, nature: true, mural: { cols: 2, rows: 2 }, difficulty: "progresiva" }), 5);
const at = (type) => plan.findIndex(p => p.special?.type === type);
const regular = plan.map((p, i) => (p.special ? -1 : i)).filter(i => i >= 0);
const uids = (e) => applyEdits(plan, e).map(p => p.uid);
const PAGE = { seed: 9, styleMode: "floral", composition: "centro", frameStyle: "doble", petals: 12, complexity: 100, strokeScale: 1, centerArt: null };

test("edición: sin cambios, el plan queda igual", () => {
  assert.deepEqual(applyEdits(plan, emptyEdits()).map(({ uid, ...p }) => p), plan);
});

test("edición: quitar y devolver deja el libro exactamente como estaba", () => {
  const some = [regular[2], regular[3], at("mystery"), at("grow"), at("mural"), at("chapter")];
  const out = removePages(plan, emptyEdits(), some);
  assert.equal(editCounts(plan, out).removed, 3 + 1 + 4 + 5, "un grupo sale entero");
  const back = restorePages(plan, out, removedUnits(plan, out).flatMap(u => u.uids));
  assert.deepEqual(uids(back), plan.map((_, i) => i));
});

test("edición: misteriosos y capítulos se renumeran, y las soluciones salen con el último misterioso", () => {
  const m = plan.map((p, i) => (p.special?.type === "mystery" ? i : -1)).filter(i => i >= 0);
  const one = removePages(plan, emptyEdits(), [m[0], at("chapter")]);
  const pages = applyEdits(plan, one);
  assert.deepEqual(pages.filter(p => p.special?.type === "mystery").map(p => [p.special.n, p.special.of]), [[1, 2], [2, 2]]);
  assert.deepEqual(pages.filter(p => p.special?.type === "chapter").map(p => p.special.n), chapters.slice(1).map((_, i) => i + 1));
  assert.equal(pages.at(-1).special.type, "solutions");
  const none = removePages(plan, one, m);
  assert.ok(!applyEdits(plan, none).some(p => p.special?.type === "solutions"));
  assert.equal(applyEdits(plan, restorePages(plan, none, [m[1]])).at(-1).special.type, "solutions");
});

test("edición: no se puede vaciar el libro", () => {
  assert.equal(removePages(plan, emptyEdits(), plan.map((_, i) => i)), null);
});

test("edición: lo añadido va antes del mural y nunca parte un grupo", () => {
  for (const where of ["fin", "inicio", "repartidas", { after: at("grow") }]) {
    const { edits, uids: u } = addPages(plan, emptyEdits(), Array.from({ length: 9 }, () => ({ ...PAGE })), where);
    const pages = applyEdits(plan, edits);
    assert.equal(pages.length, plan.length + 9);
    assert.equal(new Set(u).size, 9);
    for (const g of ["g0", "mural"]) {
      const idx = pages.map((p, i) => (p.special?.group === g ? i : -1)).filter(i => i >= 0);
      assert.equal(idx.at(-1) - idx[0], idx.length - 1, `${JSON.stringify(where)}: ${g} partido`);
    }
    assert.ok(pages.findLastIndex(p => typeof p.uid === "string") < pages.findIndex(p => p.special?.type === "mural"));
  }
});

test("edición: mover salta grupos enteros y las soluciones siguen al final", () => {
  let e = emptyEdits();
  const g = at("grow");
  e = stepPage(plan, e, g, 1);
  assert.equal(uids(e).indexOf(g), g + 1);
  assert.deepEqual(uids(stepPage(plan, e, g, -1)), plan.map((_, i) => i));
  e = movePages(plan, emptyEdits(), [regular.at(-1)], 0);
  assert.equal(uids(e)[0], regular.at(-1));
  assert.ok(editCounts(plan, e).moved);
  e = movePages(plan, emptyEdits(), [regular[0]], plan.length);
  assert.equal(applyEdits(plan, e).at(-1).special.type, "solutions");
  assert.equal(uids(e).at(-2), regular[0]);
  assert.deepEqual([...uids(e)].sort((a, b) => a - b), plan.map((_, i) => i));
});

test("edición: guardar y leer conserva todo; los datos dañados no rompen el libro", () => {
  const { edits } = addPages(plan, removePages(plan, emptyEdits(), [regular[1]]), [{ ...PAGE, from: "favorito", design: { seed: 3 }, figure: { name: "zorro", use: "figura" } }]);
  const work = { overrides: new Map([[4, { bump: 2 }], ["g:mural", { bump: 1 }], [6, { page: PAGE }]]), auto: new Set([4]), pins: new Set([6, "a1"]), edits };
  const back = unpackEdits(JSON.parse(JSON.stringify(packEdits(work))), d => d);
  assert.deepEqual(back, work);
  const bad = unpackEdits({ overrides: [["<x>", {}], [2, { page: { styleMode: "<svg>", seed: "z" } }]], pins: 7,
    edits: { base: 5, list: [1, 1, 99, "a7", null, 3], added: { a1: null, "<b>": PAGE } } });
  assert.deepEqual(bad.edits.list, [1, 3]);
  assert.equal(bad.overrides.get(2).page.styleMode, "sashiko");
  assert.equal(bad.overrides.size, 1);
  assert.deepEqual(uids(back.edits).length, plan.length);
  assert.doesNotThrow(() => { unpackEdits(null); applyEdits(plan, bad.edits); });
});
