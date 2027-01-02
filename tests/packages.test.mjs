import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { unpackFigures } from "../js/core/figurePack.js";
import { checkFigure } from "../js/core/figureChecks.js";
import { FACES, inFace } from "../scripts/caras.mjs";
import { processFigure } from "../js/core/lineArt.js";
import { createDoc } from "../js/core/svgDoc.js";
import { renderDocToSvgString } from "../js/core/svgRender.js";
import { generateMandalaClassic } from "../js/generators/mandalaClassic.js";

const USES = new Set(["figura", "anillos", "medallon", "extra", "ninguno"]);
const catalog = JSON.parse(fs.readFileSync("assets/catalogo.json", "utf-8"));
const packs = catalog.map(item => ({ item, figs: unpackFigures(fs.readFileSync(item.file, "utf-8")) }));

test("catálogo: ids únicos, archivos existentes y conteo declarado = figuras reales", () => {
  assert.equal(new Set(catalog.map(c => c.id)).size, catalog.length);
  for (const { item, figs } of packs) {
    assert.equal(figs.length, item.count, `${item.id}: count ${item.count} ≠ ${figs.length}`);
    assert.ok(USES.has(item.defaultUse), `${item.id}: defaultUse inválido`);
  }
});

test("los recuentos que enseña la pantalla son los del catálogo", () => {
  const html = fs.readFileSync("index.html", "utf-8");
  for (const c of catalog) {
    assert.equal(new RegExp(`class="bookPkg" value="${c.id}">[^<]*\\((\\d+)\\)`).exec(html)?.[1], String(c.count), `${c.id}: casilla del libro`);
    const card = html.slice(0, html.indexOf(`class="btn-load-pkg" data-id="${c.id}"`));
    assert.equal(/\((\d+) (?:figuras|adornos)\)/.exec(card.slice(card.lastIndexOf("lib-name")))?.[1], String(c.count), `${c.id}: biblioteca`);
  }
});

test("paquetes: nombres únicos, usos válidos, imagen y regiones coherentes", () => {
  for (const { item, figs } of packs) {
    const names = new Set();
    for (const f of figs) {
      assert.ok(f.name && !names.has(f.name), `${item.id}: nombre vacío o repetido (${f.name})`);
      names.add(f.name);
      assert.ok(USES.has(f.use), `${item.id}/${f.name}: uso inválido ${f.use}`);
      assert.ok(f.w > 0 && f.h > 0 && f.cls.length === f.w * f.h, `${item.id}/${f.name}: dimensiones`);
      assert.ok(String(f.href).startsWith("data:image/"), `${item.id}/${f.name}: href`);
    }
  }
});

test("paquetes: una página con una figura de cada paquete se dibuja sin NaN/undefined", () => {
  for (const { item, figs } of packs) {
    const fig = figs.find(f => f.use === "figura") || figs[0];
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 7, marginMm: 10 });
    const opts = { seed: 7, styleMode: "floral", composition: "centro", frameStyle: "redondeado", complexity: 130, strokeWidthMm: 0.8, petals: 12 };
    if (fig.use === "figura") { opts.composition = "figura"; opts.figure = fig; }
    else opts.extraArt = [{ href: fig.href, w: fig.w, h: fig.h }];
    generateMandalaClassic(doc, opts);
    const svg = renderDocToSvgString(doc).replace(/data:image\/[^;]+;base64,[^"]+/g, "");
    assert.ok(!/NaN|undefined|\[object/.test(svg), `${item.id}: SVG inválido`);
  }
});

test("paquetes: todas las figuras pasan la lista de verificación (si no, se cargan pero no entran al libro)", () => {
  for (const { item, figs } of packs) {
    const bad = figs.filter(f => !checkFigure(f, f.use, f).ready).map(f => f.name);
    assert.deepEqual(bad, [], `${item.id}: no entran al libro`);
  }
});

test("conversor: el contorno de una imagen pequeña sale continuo al ampliarlo", () => {
  // Rombo gris claro sobre blanco, 220 px: su silueta es una diagonal de 1 px
  const n = 220, rgba = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
    if (Math.abs(x - 110) + Math.abs(y - 110) < 90) rgba.fill(150, (y * n + x) * 4, (y * n + x) * 4 + 3);
  const { gray, cls, w, h } = processFigure(rgba, n, n, { outLong: 1500 });
  let ink = 0, lost = 0;
  for (let i = 0; i < w * h; i++) if (cls[i] === 0) { ink++; if (gray[i] > 128) lost++; }
  assert.ok(ink > 0);
  assert.ok(lost / ink < 0.01, `se pierde el ${(100 * lost / ink).toFixed(1)} % del contorno`);
});

test("biblioteca: la página enumera cada paquete con su número real de figuras y su muestra", () => {
  const html = fs.readFileSync("index.html", "utf-8");
  assert.ok(html.includes(`<span class="menu-value">${catalog.length} paquetes</span>`), "número de paquetes");
  const rows = [...html.matchAll(/<div class="lib-row">[\s\S]*?<\/sl-button>/g)].map(m => m[0]);
  for (const { id, count } of catalog) {
    const row = rows.find(r => r.includes(`data-id="${id}"`));
    assert.ok(row?.includes(`(${count} `), `${id}: debería decir ${count}`);
    assert.ok(row.includes(`assets/miniaturas/${id}.webp`) && fs.existsSync(`assets/miniaturas/${id}.webp`), `${id}: sin muestra`);
    assert.match(html, new RegExp(`class="bookPkg" value="${id}">[^<]*\\(${count}\\)`), `${id}: casilla del libro`);
  }
});

test("caras: las figuras de lámina traen marcada la cara para que el relleno no ponga ahí mandalas al azar", () => {
  const seen = new Set();
  for (const { figs } of packs) for (const f of figs) {
    if (!FACES[f.name] || !/Gemini/.test(f.source)) continue;
    seen.add(f.name);
    let free = 0;
    for (let i = 0; i < f.cls.length; i++) if (f.cls[i] === 1 && inFace(FACES[f.name], i % f.w, (i / f.w) | 0, f.w, f.h)) free++;
    assert.equal(free, 0, `${f.name}: falta pasar scripts/caras.mjs`);
  }
  assert.deepEqual(Object.keys(FACES).filter(n => !seen.has(n)), [], "caras sin figura");
});

test("caras grandes: adornos en espejo que no tocan los rasgos ni se enciman; caras pequeñas, limpias", async () => {
  const { faceOrnaments } = await import("../js/generators/figureFill.js");
  const { distanceTransform } = await import("../js/core/lineArt.js");
  const { mulberry32 } = await import("../js/core/prng.js");
  const face = (cell, seed) => { // óvalo con dos ojos y boca, centrado en una rejilla de 200×200
    const g = 200, zone = new Uint8Array(g * g).fill(2);
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const e = Math.hypot((x - 100) / 70, (y - 100) / 70);
      if (e <= 1) zone[y * g + x] = e > 0.96 || Math.hypot(Math.abs(x - 100) - 28, y - 95) < 8 || (Math.abs(x - 100) < 14 && Math.abs(y - 125) < 2) ? 0 : 4;
    }
    const dist = distanceTransform(zone.map(z => (z === 0 ? 1 : 0)), g, g, true);
    return { list: faceOrnaments({ zone, dist, gw: g, gh: g, cell, rng: mulberry32(seed) }), dist };
  };
  for (const seed of [1, 2, 3, 4]) {
    const { list, dist } = face(0.6, seed);
    assert.ok(list.length >= 5, `sólo ${list.length} adornos`);
    list.forEach((m, i) => {
      assert.ok(dist[m.gy * 200 + m.gx] * 0.6 >= m.r + 2, "adorno demasiado cerca de un rasgo");
      assert.ok(list.some(o => Math.abs(o.gx + m.gx - 200) <= 5 && Math.abs(o.gy - m.gy) <= 4), "adorno sin pareja");
      for (const o of list.slice(i + 1)) assert.ok(Math.hypot(o.gx - m.gx, o.gy - m.gy) * 0.6 >= o.r + m.r, "adornos encimados");
    });
  }
  assert.equal(face(0.2, 1).list.length, 0, "en una cara pequeña no va nada");
});
