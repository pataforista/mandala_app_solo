// Textos editables del libro (js/core/bookTexts.js) y su dibujo (js/core/textPages.js)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOOK_TEXTS, TEXT_LANGS, TEXT_PAGES, countTextEdits, defaultText, pageTextEdits, resolveTexts, sanitizeTexts, setText, textOf } from "../js/core/bookTexts.js";
import { copyrightLines, drawTextPage } from "../js/core/textPages.js";
import { pageTexts } from "../js/core/pageTexts.js";
import { createDoc, presets } from "../js/core/svgDoc.js";
import { generateSpecialPage } from "../js/generators/specialPages.js";
import { CHAR_EM } from "../js/core/svgText.js";

const FIELDS = TEXT_PAGES.flatMap(p => p.fields);

test("cada campo de contenido trae su texto en los dos idiomas y cabe en su tope", () => {
  for (const f of FIELDS.filter(f => !f.source && !f.optional)) for (const lang of TEXT_LANGS) {
    const v = defaultText(f.key, lang);
    assert.ok(v && v.length <= f.max, `${lang}/${f.key}: ${v.length} de ${f.max}`);
  }
});

test("los campos y casillas que el editor refleja existen en la página", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const id of [...FIELDS.map(f => f.source), ...TEXT_PAGES.map(p => p.toggle)].filter(Boolean)) assert.ok(html.includes(`id="${id}"`), id);
});

test("se guarda sólo lo que cambia, por idioma, y vacío vuelve al original", () => {
  let e = setText({}, "welcomeTitle", "es", "Hola");
  assert.deepEqual(e, { es: { welcomeTitle: "Hola" } });
  assert.equal(textOf(e, "welcomeTitle", "en"), "Welcome");
  e = setText(e, "publisher", "en", "Mi sello"); // dato común a los dos idiomas
  assert.equal(textOf(e, "publisher", "es"), "Mi sello");
  assert.equal(countTextEdits(e, "es"), 2);
  assert.deepEqual(setText(e, "welcomeTitle", "es", "  "), { common: { publisher: "Mi sello" } });
  assert.deepEqual(setText({}, "welcomeTitle", "es", BOOK_TEXTS.es.welcomeTitle), {});
});

test("un proyecto ajeno o dañado no cuela campos, tipos ni caracteres no válidos", () => {
  assert.deepEqual(sanitizeTexts({ es: { welcomeTitle: "a\u0000b", raro: "x", reviewText: 5 }, fr: { welcomeTitle: "x" }, common: null }), { es: { welcomeTitle: "ab" } });
  for (const bad of [null, "x", 3, []]) assert.deepEqual(sanitizeTexts(bad), {});
  assert.equal(sanitizeTexts({ es: { welcomeTitle: "x".repeat(500) } }).es.welcomeTitle.length, 60);
});

test("derechos: titular, autoría y contacto sólo cuando hay datos", () => {
  const base = resolveTexts({}, "es");
  assert.equal(copyrightLines(base, { title: "T" }, 2026), `Copyright © 2026 T\n${base.copyrightNotice}`);
  const t = resolveTexts({ common: { publisher: "Sello", year: "2024", email: "a@b.c", web: "b.c" } }, "es");
  assert.equal(copyrightLines(t, { title: "T", author: "Ana" }), `Copyright © 2024 Sello\nAutoría: Ana\n${t.copyrightNotice}\nContacto: a@b.c\nb.c`);
});

// Lienzo mínimo: mide con un ancho medio de letra y apunta cada línea dibujada
function fakeCtx(w, h) {
  const drawn = [], size = () => +/([\d.]+)px/.exec(ctx.font)[1];
  const ctx = new Proxy({ canvas: { width: w, height: h }, font: "", measureText: (s) => ({ width: s.length * size() * 0.5 }),
    fillText: (s, x, y) => drawn.push({ s, x, y, size: size(), w: s.length * size() * 0.5 }) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  return { ctx, drawn };
}

test("el texto más largo que admite cada campo cabe dentro de los márgenes en todos los papeles", () => {
  const long = (n) => "palabra larguísima de prueba ".repeat(60).slice(0, n).trim(), book = Object.fromEntries(FIELDS.filter(f => f.source).map(f => [f.key, long(f.max)]));
  let edits = {};
  for (const f of FIELDS.filter(f => !f.source)) edits = setText(edits, f.key, "es", long(f.max));
  const m = 12, k = 5;
  for (const [name, { wMm, hMm }] of Object.entries(presets)) for (const kind of ["title", "copyright", "belongs", "welcome", "review", "colorTest"]) {
    const { ctx, drawn } = fakeCtx(wMm * k, hMm * k);
    drawTextPage(ctx, kind, { wMm, hMm, marginMm: m, pxPerMm: k }, { ...book, texts: resolveTexts(edits, "es") });
    assert.ok(drawn.length, `${name}/${kind}`);
    for (const l of drawn) {
      assert.ok(l.x - l.w / 2 >= m * k - 1 && l.x + l.w / 2 <= (wMm - m) * k + 1, `${name}/${kind}: ancho`);
      assert.ok(l.y - l.size >= m * k - 1 && l.y <= (hMm - m) * k + 1, `${name}/${kind}: alto (${(l.y / k).toFixed(0)} de ${hMm} mm)`);
      assert.ok(l.size / k >= 2, `${name}/${kind}: letra de ${(l.size / k).toFixed(1)} mm`);
    }
  }
});

test("capítulos, misteriosos y mural imprimen el texto del usuario, escapado y dentro de la hoja", () => {
  const own = (n) => ("Título <propio> & largo " + "x".repeat(n)).slice(0, n);
  let e = {};
  for (const k of ["chapter_floral", "solutionsTitle", "muralGuideTitle"]) e = setText(e, k, "es", own(60));
  e = setText(e, "mysteryHint", "es", "Rellena los puntos");
  const texts = pageTextEdits(e, "es"), base = { complexity: 90, strokeWidthMm: 0.8, petals: 12, styleMode: "floral", seed: 5, lang: "es", texts };
  for (const [special, want] of [[{ type: "chapter", n: 1, of: 2, title: pageTexts("es").chapterTitles.floral }, "Título &lt;propio&gt; &amp;"], [{ type: "solutions", entries: [] }, "Título &lt;propio&gt;"],
    [{ type: "mural", cols: 2, rows: 2, guide: true }, "Título &lt;propio&gt;"], [{ type: "mystery", shape: "gato", n: 1, of: 1 }, "Rellena los puntos"]]) {
    const d = createDoc({ preset: "KDP_6x9", seed: 5, marginMm: 10 });
    generateSpecialPage(d, { ...base, special });
    const tag = d.body.join("").match(/<text\b[^>]*>[^<]*<\/text>/g).find(t => t.includes(want));
    assert.ok(tag, special.type);
    const size = +/font-size="([\d.]+)"/.exec(tag)[1], len = />([^<]*)</.exec(tag)[1].replace(/&\w+;/g, "x").length;
    assert.ok(len * size * CHAR_EM <= d.page.wMm - 20 + 0.1, `${special.type}: ancho`);
  }
  assert.equal(pageTextEdits({}, "es"), null);
  assert.equal(pageTexts("en", pageTextEdits(e, "en")).solutionsTitle, "Mystery mandala solutions");
});
