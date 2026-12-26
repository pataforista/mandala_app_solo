// Regresiones de la revisión de motores de diciembre de 2026 (docs/REVISION_MOTORES_2026-12b.md)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { braidGap, echoGuard } from "../js/generators/styles/common.js";
import { grammarOf } from "../js/generators/styles/index.js";
import { generateMandalaClassic } from "../js/generators/mandalaClassic.js";
import { generateMandalaRadial } from "../js/generators/mandalaRadial.js";
import { levelToGeneratorOpts } from "../js/core/levels.js";
import { flattenSubpaths } from "../js/core/commercialMetrics.js";
import { createDoc, presets } from "../js/core/svgDoc.js";
import { renderDocToSvgString } from "../js/core/svgRender.js";
import { BOOK_TEXTS } from "../js/core/export.js";
import { BOOK_THEMES, BOOK_STYLES } from "../js/core/bookPlan.js";

const C = 107.95;
/** Página con un único motivo de banda; devuelve los subtrazos en mm centrados en el mandala. */
function onlyMotif(style, motif, level, bandW) {
  const g = grammarOf(style), saved = { ...g.motifs }, quota = g.quota;
  try {
    for (const k in g.motifs) delete g.motifs[k];
    g.motifs[motif] = 1; g.quota = 0;
    const doc = createDoc({ preset: "KDP_8_5x8_5", seed: 3, marginMm: 8 });
    generateMandalaClassic(doc, { ...levelToGeneratorOpts(level), includeFrames: false, pageBorder: false, seed: 9, petals: 12, styleMode: style,
      silhouette: "petal", organicLevel: 0.2, textures: false, center: { x: C, y: C }, radius: 90, coreRadius: 20, layers: [{ id: 3, w: bandW }, { id: 4, w: 25 }] });
    assert.ok(doc.meta.discs[0].motifs.includes(motif), `la banda debía ser «${motif}»`);
    return [...doc.body.join("").matchAll(/ d="([^"]+)"/g)].flatMap(m => flattenSubpaths(m[1])).map(s => s.pts.map(([x, y]) => [x - C, y - C]));
  } finally {
    for (const k in g.motifs) delete g.motifs[k];
    Object.assign(g.motifs, saved); g.quota = quota;
  }
}

test("abanico, rizo, rombo, triángulo y onda son simétricos respecto al eje vertical", () => {
  // Cada motivo en un estilo que lo admite; abanico y rizo sólo existen en experto
  for (const [style, motif, levels] of [["floral", "abanico", ["experto"]], ["floral", "rizo", ["experto"]], ["floral", "scallop", ["adulto", "experto"]],
    ["azteca", "triangle", ["adulto", "experto"]], ["geometric", "diamond", ["adulto", "experto"]], ["azteca", "chevron", ["adulto", "experto"]]]) for (const level of levels) {
    // Con el rasgo discreto (centro y longitud de cada trazo) basta: una raya suelta lo rompe
    const sig = onlyMotif(style, motif, level, 16).map(p => {
      const len = p.slice(1).reduce((t, [x, y], i) => t + Math.hypot(x - p[i][0], y - p[i][1]), 0);
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, len];
    });
    for (const [x, y, l] of sig)
      assert.ok(sig.some(([u, v, m]) => Math.abs(u + x) < 0.1 && Math.abs(v - y) < 0.1 && Math.abs(m - l) < 0.3), `${motif}/${level}: trazo sin su reflejo en (${x.toFixed(1)}, ${y.toFixed(1)})`);
  }
});

test("rizo: las roscas vecinas no se montan", () => {
  for (const w of [12, 14, 18]) {
    const circles = onlyMotif("floral", "rizo", "experto", w).map(p => {
      const n = p.length, cx = p.reduce((t, q) => t + q[0], 0) / n, cy = p.reduce((t, q) => t + q[1], 0) / n;
      const rs = p.map(q => Math.hypot(q[0] - cx, q[1] - cy));
      return { cx, cy, r: Math.max(...rs), round: Math.max(...rs) - Math.min(...rs) < 0.15 };
    }).filter(c => c.round && Math.hypot(c.cx, c.cy) > 21 && Math.hypot(c.cx, c.cy) < 20 + w); // sólo la banda, sin núcleo
    assert.ok(circles.length >= 12, "el rizo dibuja roscas");
    for (const a of circles) for (const b of circles) {
      const d = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      if (d > 1) assert.ok(d >= a.r + b.r + 0.4, `ancho ${w}: roscas a ${d.toFixed(2)} mm con radios ${a.r.toFixed(2)} y ${b.r.toFixed(2)}`);
    }
  }
});

test("los ecos quitan el detalle que pisarían, por familias completas y sin tocar lo demás", () => {
  const sq = (x, y, r) => `M ${x - r} ${y - r} L ${x + r} ${y - r} L ${x + r} ${y + r} L ${x - r} ${y + r} Z `;
  const g = echoGuard([0, 0]);
  const detail = sq(20, 0, 2) + sq(-20, 0, 2) + sq(0, 40, 2);
  assert.equal(g.filter(detail), detail, "sin ecos no toca nada");
  g.add(sq(20, 0, 2.5));
  const kept = g.filter(detail);
  assert.equal((kept.match(/M /g) || []).length, 1, "caen los dos gemelos, aunque sólo uno estorbe");
  assert.match(kept, /42/, "queda el que no estorba");
  g.cover(sq(20, 0, 5)); // un relleno blanco encima tapa el eco
  assert.equal(g.filter(detail), detail);
  g.add(sq(20, 0, 2.5)); g.reset();
  assert.equal(g.filter(detail), detail);
});

test("trenza: la distancia al eje es la real, no la vertical", () => {
  const o = { rm: 40, amp: 6, periods: 12 }, d = braidGap(o);
  assert.ok(Math.abs(d(1, 0, 6)) < 0.02, "sobre el eje es cero");
  assert.ok(d(1, 0, 0) < 6 && d(1, 0, 0) > 3, "en el centro del ojo el cabo queda más cerca por el costado que en vertical");
  assert.ok(Math.abs(d(1, 0, 0) - d(-1, 0, 0)) < 1e-6, "los dos cabos equidistan del centro");
});

test("textos: derechos en español correctos, «mandala» sin tilde en todos los títulos y sin plurales «(s)»", () => {
  assert.match(BOOK_TEXTS.es.copyrightNotice, /almacenarse .* ni transmitirse en ninguna forma ni por ningún medio/);
  assert.doesNotMatch(JSON.stringify(BOOK_THEMES), /Mándala/);
  for (const f of ["js/app.js", "index.html", "preprocesar.html"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
    assert.deepEqual(src.match(/[ }][a-záéíóú]{3,}\((?:s|es|n)\)(?=[ .:,;`<])/g) || [], [], f);
  }
});

test("Carta y 8.5×11 in son la misma hoja", () => {
  assert.deepEqual(presets.LETTER, presets.KDP_8_5x11);
});

test("el collage dibuja con el mismo motor que la página suelta (conserva espirógrafo y foto)", () => {
  const src = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("function paintDesign"), src.indexOf("function guidesPath"));
  assert.equal((body.match(/runGenerator\(/g) || []).length, 2);
});

test("motor radial: cada estilo genera un mandala distinto con la misma semilla", () => {
  const base = { ...levelToGeneratorOpts("adulto"), seed: 38, petals: 16, organicLevel: 0.2, textures: true, pageBorder: true, kaleidoscope: true };
  const svgs = new Map(BOOK_STYLES.map((st) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: base.seed, marginMm: 12 });
    generateMandalaRadial(doc, { ...base, styleMode: st });
    return [st, renderDocToSvgString(doc)];
  }));
  assert.equal(new Set(svgs.values()).size, BOOK_STYLES.length, "los 7 estilos deben producir dibujos distintos en radial");
});
