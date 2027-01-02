// Pruebas del modo libro: composición de página, planificador, reglas KDP, PNG gris,
// medallón con personaje y conversión a líneas (sin DOM): `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { createDoc } from "../js/core/svgDoc.js";
import { renderDocToSvgString } from "../js/core/svgRender.js";
import { generateMandalaClassic, growthSteps } from "../js/generators/mandalaClassic.js";
import { levelToGeneratorOpts } from "../js/core/levels.js";
import { COMPOSITIONS, FRAME_STYLES, fitOf } from "../js/generators/pageComposer.js";
import { planBook, shuffleBag, BOOK_STYLES, bestSellerProfile, BOOK_THEMES, PRODUCT_PROFILES, BESTSELLER_STYLE_W } from "../js/core/bookPlan.js";
import { kdpGutterMm, kdpSafeMarginMm, bookLayout, kdpChecklist, kdpCoverDimensions } from "../js/core/kdp.js";
import { BOOK_TEXTS, BOOK_FONT } from "../js/core/export.js";
import { PATTERN_THEMES } from "../js/generators/pageComposer.js";
import { encodeGrayPng, rgbaToGray } from "../js/core/grayPng.js";
import { stampRaster, STAMP_VERSION } from "../js/core/lineArt.js";
import { imageToLineArt, processFigure } from "../js/core/lineArt.js";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";
import fs from "node:fs";
import { drawFigure } from "../js/generators/figureFill.js";
import { mulberry32 } from "../js/core/prng.js";

const BASE = { complexity: 130, strokeWidthMm: 0.55, petals: 12, styleMode: "floral", includeFrames: true, pageBorder: true, textures: true };

// Extremos de lo que realmente se dibuja: las curvas se muestrean (los puntos de
// control de una Bézier pueden quedar fuera aunque la curva no salga)
function bbox(svgParts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const f of svgParts) for (const m of f.matchAll(/ d="([^"]+)"/g)) {
    const t = m[1].trim().split(/\s+/);
    let i = 0, cx = 0, cy = 0;
    const n = () => parseFloat(t[i++]);
    while (i < t.length) {
      const c = t[i++];
      if (c === "M" || c === "L") { cx = n(); cy = n(); add(cx, cy); }
      else if (c === "Q" || c === "C") {
        const pts = [[cx, cy]];
        for (let k = 0; k < (c === "Q" ? 2 : 3); k++) pts.push([n(), n()]);
        for (let s = 1; s <= 16; s++) {
          let p = pts.map(q => q.slice());
          const u = s / 16;
          while (p.length > 1) p = p.slice(1).map((q, j) => [p[j][0] + (q[0] - p[j][0]) * u, p[j][1] + (q[1] - p[j][1]) * u]);
          add(p[0][0], p[0][1]);
        }
        [cx, cy] = pts[pts.length - 1];
      }
    }
  }
  return { x0, y0, x1, y1 };
}

test("composiciones × marcos × formatos: SVG válido, determinista y dentro del margen", () => {
  for (const preset of ["KDP_8_5x11", "KDP_8_5x8_5", "KDP_6x9"]) {
    for (const composition of COMPOSITIONS) {
      for (const frameStyle of FRAME_STYLES) {
        const opts = { ...BASE, seed: 7 + composition.length * 13 + frameStyle.length, composition, frameStyle };
        const mk = () => { const d = createDoc({ preset, seed: opts.seed, marginMm: 12 }); generateMandalaClassic(d, opts); return d; };
        const doc = mk();
        const svg = renderDocToSvgString(doc);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|\[object/, `${preset} ${composition} ${frameStyle}`);
        assert.equal(renderDocToSvgString(mk()), svg, `no determinista: ${preset} ${composition} ${frameStyle}`);
        // Los grupos de recorte deben estar balanceados
        assert.equal((svg.match(/<g /g) || []).length, (svg.match(/<\/g>/g) || []).length);
        // Sin recorte, todo lo dibujado respeta el margen (zona segura de KDP)
        if (!/clip-path/.test(svg)) {
          const b = bbox(doc.body), m = 12 - 0.01;
          const { wMm, hMm } = doc.page;
          assert.ok(b.x0 >= m && b.y0 >= m && b.x1 <= wMm - m && b.y1 <= hMm - m,
            `${preset} ${composition} ${frameStyle} se sale del margen: ${JSON.stringify(b)}`);
        }
      }
    }
  }
});

test("composición centrada con marco redondeado = diseño clásico de siempre", () => {
  const a = createDoc({ preset: "A4", seed: 5 }); generateMandalaClassic(a, { ...BASE, seed: 5 });
  const b = createDoc({ preset: "A4", seed: 5 }); generateMandalaClassic(b, { ...BASE, seed: 5, composition: "centro", frameStyle: "redondeado" });
  assert.equal(renderDocToSvgString(b), renderDocToSvgString(a));
});

test("relleno de fondo: ningún motivo invade el mandala principal", () => {
  const doc = createDoc({ preset: "KDP_8_5x11", seed: 3 });
  generateMandalaClassic(doc, { ...BASE, seed: 3, composition: "fondo" });
  // El mandala va después del relleno; el primer path del mandala es su silueta exterior.
  // Comprobación indirecta: el bbox del relleno (antes del primer path del mandala)
  // cubre la página, y el SVG contiene motivos pequeños (puntos sólidos).
  const svg = renderDocToSvgString(doc);
  assert.match(svg, /fill="#000"/, "esperaba confeti de puntos sólidos");
  assert.ok(doc.body.length > 10);
});

test("medallón con imagen del usuario: se recorta al círculo", () => {
  const doc = createDoc({ preset: "KDP_8_5x8_5", seed: 9 });
  generateMandalaClassic(doc, { ...BASE, seed: 9, centerArt: { type: "image", href: "data:image/png;base64,AAAA" } });
  const svg = renderDocToSvgString(doc);
  assert.match(svg, /<clipPath id="art-/);
  assert.match(svg, /<image href="data:image\/png;base64,AAAA"/);
});

// Personaje sintético: cuerpo negro sólido (con un ojo blanco) sobre fondo verde
function syntheticCharacter(w = 120, h = 150) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const body = ((x - 60) / 35) ** 2 + ((y - 80) / 50) ** 2 < 1;
    const eye = ((x - 60) / 5) ** 2 + ((y - 60) / 5) ** 2 < 1;
    rgba.set(body && !eye ? [10, 10, 10, 255] : eye ? [250, 250, 250, 255] : [90, 160, 80, 255], i);
  }
  return { rgba, w, h };
}

test("figura: quita el fondo, vacía la mancha negra y deja su interior para rellenar", () => {
  const { rgba, w, h } = syntheticCharacter();
  const f = processFigure(rgba, w, h, { mode: "colores", outLong: 300 });
  assert.ok(f.w <= 300 && f.h <= 300 && f.w > 0);
  const count = (c) => f.cls.reduce((a, v) => a + (v === c), 0);
  assert.ok(count(1) > f.cls.length * 0.25, "el cuerpo debía quedar como región interior");
  assert.ok(count(0) < f.cls.length * 0.25, "la mancha negra debía vaciarse a un contorno");
  assert.ok(count(3) > 0, "el ojo (región pequeña) se queda en blanco");
  // Paquete: ida y vuelta sin pérdidas
  const [back] = unpackFigures(JSON.stringify(packFigures([{ name: "x", href: "data:,", ...f }])));
  assert.deepEqual(back.cls, f.cls);
});

test("figura en la página: relleno determinista, dentro del margen y coloreable", () => {
  const { rgba, w, h } = syntheticCharacter();
  const f = processFigure(rgba, w, h, { mode: "colores", outLong: 400 });
  const figure = { ...f, href: "data:image/png;base64,AAAA" };
  const mk = () => { const d = createDoc({ preset: "KDP_8_5x11", seed: 4, marginMm: 10 }); generateMandalaClassic(d, { ...BASE, seed: 4, figure }); return d; };
  const doc = mk();
  const svg = renderDocToSvgString(doc);
  assert.equal(renderDocToSvgString(mk()), svg);
  assert.doesNotMatch(svg, /NaN|undefined/);
  assert.match(svg, /<image href="data:image\/png;base64,AAAA"/);
  const b = bbox(doc.body);
  assert.ok(b.x0 >= 9.99 && b.y0 >= 9.99 && b.x1 <= doc.page.wMm - 9.99 && b.y1 <= doc.page.hMm - 9.99);
});

test("bolsa barajada: nunca repite en páginas consecutivas y reparte parejo", () => {
  const next = shuffleBag(mulberry32(1), ["a", "b", "c"]);
  const seq = Array.from({ length: 300 }, next);
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `repetición en ${i}`);
  for (const k of ["a", "b", "c"]) assert.equal(seq.filter(x => x === k).length, 100);
});

test("plan de libro: sin estilos ni encuadres repetidos seguidos, reproducible", () => {
  const plan = planBook({ count: 60, seed: 123, images: 5 });
  assert.equal(plan.length, 60);
  assert.deepEqual(planBook({ count: 60, seed: 123, images: 5 }), plan);
  for (let i = 1; i < plan.length; i++) {
    assert.notEqual(plan[i].styleMode, plan[i - 1].styleMode);
    // «Sin marco» sí puede repetirse (ver pickFrame en bookPlan.js)
    if (plan[i].frameStyle !== "ninguno") assert.notEqual(plan[i].frameStyle, plan[i - 1].frameStyle);
  }
  assert.equal(new Set(plan.map(p => p.styleMode)).size, BOOK_STYLES.length);
  // Cada imagen elegida aparece UNA vez, repartidas (cada 12 páginas), nunca en medio mandala
  const withImg = plan.map((p, i) => [i, p]).filter(([, p]) => p.centerArt);
  assert.deepEqual(withImg.map(([i]) => i), [6, 18, 30, 42, 54]);
  assert.deepEqual(withImg.map(([, p]) => p.centerArt.imageIndex), [0, 1, 2, 3, 4]);
  for (const [, p] of withImg) assert.notEqual(p.composition, "medio");
  assert.equal(planBook({ count: 3, seed: 1, images: 9 }).filter(p => p.centerArt).length, 3);
  const prog = planBook({ count: 10, seed: 1, difficulty: "progresiva" });
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i].complexity >= prog[i - 1].complexity);
});

test("KDP: medianil por grosor, páginas pares y orden de páginas", () => {
  assert.ok(Math.abs(kdpGutterMm(24) - 9.525) < 1e-9);
  assert.ok(Math.abs(kdpGutterMm(151) - 12.7) < 1e-9);
  assert.ok(Math.abs(kdpGutterMm(828) - 22.225) < 1e-9);
  assert.equal(kdpSafeMarginMm(62), 10);
  assert.equal(kdpSafeMarginMm(242), 12.7);

  const L = bookLayout({ mandalas: 30, blankBack: true, titlePage: true, copyrightPage: true });
  assert.equal(L.length % 2, 0);
  assert.deepEqual(L.slice(0, 4).map(p => p.kind), ["title", "copyright", "mandala", "blank"]);
  // Todos los mandalas caen en página impar (derecha)
  L.forEach((p, i) => { if (p.kind === "mandala") assert.equal(i % 2, 0); });
  assert.equal(bookLayout({ mandalas: 7, blankBack: false, titlePage: true }).length, 8);

  const ok = kdpChecklist({ pages: 62, marginMm: 10, dpi: 300 });
  assert.ok(ok.every(c => c.ok));
  const bad = kdpChecklist({ pages: 200, marginMm: 10, dpi: 300 });
  assert.ok(bad.some(c => !c.ok && c.level === "error"), "margen insuficiente para 200 páginas");
});

test("PNG gris: cabecera válida, sin alfa y datos idénticos tras descomprimir", async () => {
  const w = 37, h = 11;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = (i * 37) % 256; rgba.set([v, v, v, 255], i * 4); }
  const gray = rgbaToGray(rgba, w, h);
  const png = await encodeGrayPng(gray, w, h);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const dv = new DataView(png.buffer);
  assert.equal(dv.getUint32(16), w);
  assert.equal(dv.getUint32(20), h);
  assert.equal(png[24], 8);  // bits
  assert.equal(png[25], 0);  // gris, sin alfa
  // Reconstruye las filas (filtros None/Up) y compara
  const idatLen = dv.getUint32(33);
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const f = raw[y * (w + 1)], v = raw[y * (w + 1) + 1 + x];
    out[y * w + x] = f === 2 ? (v + out[(y - 1) * w + x]) & 0xFF : v;
  }
  assert.deepEqual(out, gray);
});

test("dibujo de líneas: contorno negro conservado, motas eliminadas", () => {
  const w = 64, h = 64;
  const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  const ink = (x, y) => rgba.set([0, 0, 0, 255], (y * w + x) * 4);
  for (let i = 10; i < 54; i++) { ink(i, 10); ink(i, 53); ink(10, i); ink(53, i); } // cuadrado
  ink(30, 30); // mota aislada
  const out = imageToLineArt(rgba, w, h, { mode: "lineas", threshold: 128, thickenPx: 0, minSpeckPx: 4 });
  assert.equal(out[10 * w + 20], 0);
  assert.equal(out[30 * w + 30], 255, "la mota debía desaparecer");
  const edges = imageToLineArt(rgba, w, h, { mode: "bordes", detail: 0.5, thickenPx: 0, minSpeckPx: 4 });
  assert.ok(edges.some(v => v === 0) && edges.some(v => v === 255));
});

test("figura: clics sobre el fondo y 'sólo figura principal' quitan fondo oscuro y textos", () => {
  // Personaje claro sobre fondo oscuro rodeado de un marco crema, con una "letra" suelta abajo
  const w = 160, h = 200;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const frame = x < 15 || y < 15 || x >= w - 15 || y >= h - 15;
    const body = ((x - 80) / 35) ** 2 + ((y - 95) / 50) ** 2 < 1;
    const letter = !frame && x > 70 && x < 90 && y > 165 && y < 178;
    rgba.set(frame ? [235, 225, 200, 255] : body ? [200, 200, 200, 255] : letter ? [250, 250, 250, 255] : [30, 30, 30, 255], (y * w + x) * 4);
  }
  const noClick = processFigure(rgba, w, h, { mode: "bordes", outLong: 200 });
  const withClick = processFigure(rgba, w, h, { mode: "bordes", outLong: 200, bgSeeds: [[0.2, 0.2], [0.8, 0.8]] });
  const inside = (f) => f.cls.reduce((a, v) => a + (v === 1 || v === 3), 0) / f.cls.length;
  assert.ok(inside(withClick) < inside(noClick), "el fondo oscuro marcado con clics debía desaparecer");
  // Recortado al personaje: la caja sigue a la elipse (70×100), no al rectángulo oscuro
  assert.ok(withClick.w / withClick.h < 0.85, `relación ${withClick.w}/${withClick.h}`);
});

test("anillos de figuras: copias que no se pisan, sello de trazo grueso y centro sin figura", () => {
  const w = 120, h = 150;
  const cls = new Uint8Array(w * h).fill(2);
  for (let y = 20; y < 130; y++) for (let x = 20; x < 100; x++) cls[y * w + x] = (x === 20 || x === 99 || y === 20 || y === 129) ? 0 : 1;
  const st = stampRaster(cls, w, h, 300, 0.02);
  assert.equal(Math.max(st.w, st.h), 300);
  // La línea de 1 px original sale de ~6 px (2 % de 300)
  let run = 0, best = 0;
  for (let x = 0; x < st.w; x++) { const v = st.gray[Math.floor(st.h / 2) * st.w + x]; run = v < 128 ? run + 1 : 0; best = Math.max(best, run); }
  assert.ok(best >= 5 && best <= 8, `grosor ${best}`);

  for (const preset of ["KDP_8_5x11", "KDP_8_5x8_5", "KDP_6x9"]) {
    const doc = createDoc({ preset, seed: 2, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 2, figureRing: { href: "data:,S", centerHref: "data:,C", w: 100, h: 120 } });
    const svg = renderDocToSvgString(doc);
    const stamps = [...svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate\(([\d.]+)\)(?: scale\(-1 1\))?"><image href="data:,S" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)];
    assert.ok(stamps.length >= 6 && stamps.length <= 12 && stamps.length % 2 === 0, `${preset}: ${stamps.length} copias`);
    // Condición exacta (Wolfram): cada copia cabe en su cuña, a·h/2 ≤ d·tan(π/n),
    // y su esquina exterior no pasa del anillo que la rodea
    const [x1, y1] = [+stamps[0][1], +stamps[0][2]];
    const sw = +stamps[0][6], sh = +stamps[0][7], n = stamps.length;
    const rm = Math.hypot(x1 - doc.page.wMm / 2, y1 - doc.page.hMm / 2);
    const d = rm - sh / 2;
    assert.ok(sw / 2 <= d * Math.tan(Math.PI / n) + 1e-6, `${preset}: se pisan`);
    // Círculos centrados (un solo subpath de 8 arcos que empieza en el eje horizontal)
    const cx = doc.page.wMm / 2, cy = doc.page.hMm / 2;
    const ring = [...svg.matchAll(/<path d="(M ([\d.]+) ([\d.]+) (?:C(?: [\d.]+){6} ){8}Z)"/g)]
      .filter(m => Math.abs(+m[3] - cy) < 0.02)
      // (los círculos del mandala exterior que quedan debajo del anillo blanco no cuentan)
      .map(m => +m[2] - cx).filter(r => r > rm + sh / 2);
    const rOutLine = Math.min(...ring);
    assert.ok(Math.hypot(d + sh, sw / 2) <= rOutLine, `${preset}: la esquina sale del anillo`);
    assert.doesNotMatch(svg, /<image href="data:,C"/, "el centro es un núcleo de mandala, sin la figura");
  }
});

test("lista de verificación: fondo rectangular, derechos y alternativas", async () => {
  const { checkFigure, checklistHtml } = await import("../js/core/figureChecks.js");
  const mk = (shape) => {
    const w = 200, h = 240, cls = new Uint8Array(w * h).fill(2);
    for (let y = 10; y < 230; y++) for (let x = 10; x < 190; x++) {
      const inEl = ((x - 100) / 85) ** 2 + ((y - 120) / 105) ** 2;
      const isIn = shape === "rect" ? true : inEl < 1;
      if (!isIn) continue;
      const edge = shape === "rect" ? (x < 14 || x > 185 || y < 14 || y > 225) : inEl > 0.93;
      cls[y * w + x] = edge ? 0 : 1;
    }
    return { cls, w, h, srcLong: 900 };
  };
  const meta = { rightsConfirmed: true, source: "Smithsonian, 1902" };
  const ok = checkFigure(mk("ellipse"), "figura", meta);
  assert.ok(ok.ready, JSON.stringify(ok.checks.filter(c => !c.ok)));
  const rect = checkFigure(mk("rect"), "figura", meta);
  assert.ok(!rect.ready && rect.checks.some(c => c.level === "error" && /fondo/.test(c.msg)));
  // Sin derechos confirmados no está lista, y se sugieren fuentes de dominio público
  const noRights = checkFigure(mk("ellipse"), "figura", {});
  assert.ok(!noRights.ready);
  assert.match(checklistHtml(noRights, "figura"), /Smithsonian Open Access/);
  // Baja resolución: aviso con herramienta para ampliar
  const small = checkFigure({ ...mk("ellipse"), srcLong: 420 }, "figura", meta);
  assert.ok(small.ready && small.checks.some(c => c.level === "warn" && c.tools.some(t => t.name === "Upscayl")));
  // Sin uso elegido nunca está lista (nada entra al libro por defecto)
  assert.ok(!checkFigure(mk("ellipse"), "ninguno", meta).ready);
});

// Áreas de cada subtrayecto cerrado (curvas muestreadas, fórmula del cordón)
function closedAreas(svgParts) {
  const areas = [];
  for (const f of svgParts) for (const m of f.matchAll(/ d="([^"]+)"/g)) {
    const t = m[1].trim().split(/\s+/);
    let i = 0, pts = [], cx = 0, cy = 0;
    const n = () => parseFloat(t[i++]);
    const flush = (closed) => {
      if (closed && pts.length > 2) {
        let a = 0;
        for (let k = 0; k < pts.length; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % pts.length]; a += x0 * y1 - x1 * y0; }
        areas.push(Math.abs(a) / 2);
      }
      pts = [];
    };
    while (i < t.length) {
      const c = t[i++];
      if (c === "M") { flush(false); cx = n(); cy = n(); pts.push([cx, cy]); }
      else if (c === "L") { cx = n(); cy = n(); pts.push([cx, cy]); }
      else if (c === "Q" || c === "C") {
        const ctrl = [[cx, cy]];
        for (let k = 0; k < (c === "Q" ? 2 : 3); k++) ctrl.push([n(), n()]);
        for (let s = 1; s <= 12; s++) {
          let p = ctrl.map(q => q.slice());
          const u = s / 12;
          while (p.length > 1) p = p.slice(1).map((q, j) => [p[j][0] + (q[0] - p[j][0]) * u, p[j][1] + (q[1] - p[j][1]) * u]);
          pts.push(p[0]);
        }
        [cx, cy] = ctrl[ctrl.length - 1];
      } else if (c === "Z") flush(true);
    }
  }
  return areas;
}

test("gigante: el mandala cubre toda la hoja (sin pétalos apenas recortados ni esquinas vacías)", () => {
  for (const preset of ["KDP_8_5x8_5", "KDP_8_5x11", "KDP_6x9"]) {
    for (let seed = 1; seed <= 6; seed++) {
      const doc = createDoc({ preset, seed, marginMm: 12 });
      generateMandalaClassic(doc, { ...BASE, seed, composition: "gigante", frameStyle: "ninguno" });
      // Lo dibujado (antes del recorte) desborda la página por los cuatro lados
      const b = bbox(doc.body), { wMm, hMm } = doc.page;
      assert.ok(b.x0 < 0 && b.y0 < 0 && b.x1 > wMm && b.y1 > hMm, `${preset} semilla ${seed}: ${JSON.stringify(b)}`);
    }
  }
});

test("recortes sin marco: una línea cierra las celdas cortadas por el borde", () => {
  for (const composition of ["gigante", "esquinas", "medio"]) {
    const doc = createDoc({ preset: "KDP_8_5x8_5", seed: 3, marginMm: 12 });
    generateMandalaClassic(doc, { ...BASE, seed: 3, composition, frameStyle: "ninguno" });
    const after = doc.body.slice(doc.body.lastIndexOf("</g>") + 1).join("");
    assert.match(after, /<path[^>]+d="M [\d.]+ [\d.]+ L [\d.]+ [\d.]+ L [\d.]+ [\d.]+ L [\d.]+ [\d.]+ Z"/, composition);
  }
});

test("medio mandala: cabe a lo ancho, sólo lo corta la línea de base", () => {
  for (const preset of ["KDP_8_5x8_5", "KDP_8_5x11", "KDP_6x9"]) {
    const doc = createDoc({ preset, seed: 5, marginMm: 12 });
    generateMandalaClassic(doc, { ...BASE, seed: 5, composition: "medio", frameStyle: "redondeado" });
    // El disco principal es el último bloque de contenido dentro del recorte
    const inner = doc.body.slice(doc.body.findIndex(s => s.startsWith("<g clip-path")) + 1, doc.body.lastIndexOf("</g>"));
    const b = bbox(inner.slice(-40));
    assert.ok(b.x0 >= 12 && b.x1 <= doc.page.wMm - 12, `${preset}: ${JSON.stringify(b)}`);
  }
});

test("mini mandalas: sin celdas diminutas que se impriman como manchas negras", () => {
  for (const petals of [8, 12, 16, 24]) {
    for (let seed = 1; seed <= 8; seed++) {
      const doc = createDoc({ preset: "KDP_8_5x8_5", seed, marginMm: 12 });
      generateMandalaClassic(doc, { ...BASE, seed, petals, center: { x: 60, y: 60 }, radius: 15,
        maxBands: 2, outlineMode: true, pageBorder: false, includeFrames: false, complexity: 20, detailSimplification: 0.7 });
      const small = closedAreas(doc.body).filter(a => a < 1.2);
      assert.equal(small.length, 0, `pétalos ${petals} semilla ${seed}: ${small.length} celdas < 1.2 mm² (${small.slice(0, 4).map(a => a.toFixed(2))})`);
    }
  }
});

test("perfil «más vendidos»: centrado domina, sin medios mandalas, simetría alta", () => {
  for (const preset of ["KDP_8_5x8_5", "KDP_8_5x11"]) {
    const prof = bestSellerProfile(preset);
    const plan = planBook({ count: 60, seed: 42, ...prof });
    const n = (c) => plan.filter(p => p.composition === c).length;
    assert.equal(n("medio"), 0, preset);
    // Cuadrado: el centrado domina. Vertical: sigue siendo el encuadre más frecuente, pero
    // completa la hoja con un fondo y comparte peso con los que cubren la hoja
    if (/8_5x8_5/.test(preset)) assert.ok(n("centro") >= 0.45 * plan.length, `${preset}: centrado ${n("centro")}/60`);
    else {
      assert.ok(["fondo", "constelacion", "esquinas", "gigante"].every(c => n("centro") >= n(c)), preset);
      assert.ok(plan.filter(p => p.composition === "centro").every(p => p.background), "centrado vertical con fondo");
    }
    // Yantra tiene conteos propios (STYLE_PETALS), que incluyen 8
    assert.ok(plan.every(p => p.styleMode === "yantra" || p.petals >= 12), preset);
    assert.ok(plan.filter(p => p.styleMode === "floral").length > plan.filter(p => p.styleMode === "azteca").length, preset);
  }
});

test("trazo por página: más grueso en páginas fáciles, más fino en difíciles, nunca < 0,35 mm", async () => {
  const { strokeScaleFor, pageStrokeMm, MIN_PRINT_STROKE_MM } = await import("../js/core/bookPlan.js");
  assert.equal(strokeScaleFor(130, 130), 1);
  assert.ok(strokeScaleFor(40, 130) > 1.4, "página fácil: línea claramente más gruesa");
  assert.ok(strokeScaleFor(40, 130) <= 1.6);
  assert.ok(strokeScaleFor(260, 130) < 1 && strokeScaleFor(260, 130) >= 0.85);
  assert.equal(pageStrokeMm(0.3, 0.85), MIN_PRINT_STROKE_MM);
  assert.equal(pageStrokeMm(0.55, 1.6), 0.88);
  // Tope del aumento automático: 1,2 mm; un trazo elegido mayor se respeta
  assert.equal(pageStrokeMm(1.0, 1.6), 1.2);
  assert.equal(pageStrokeMm(1.5, 1.6), 1.5);
  assert.equal(pageStrokeMm(1.0, 0.85), 0.85);

  const prog = planBook({ count: 20, seed: 5, difficulty: "progresiva", baseComplexity: 130 });
  assert.ok(prog[0].strokeScale > prog[19].strokeScale, "progresiva: la línea se afina al avanzar");
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i].strokeScale <= prog[i - 1].strokeScale);
  const fija = planBook({ count: 10, seed: 5, difficulty: "fija", baseComplexity: 130 });
  assert.ok(fija.every(p => p.strokeScale === 1), "fija: el trazo que eligió el usuario");
});

test("nivel «trazo grueso»: páginas válidas y sin líneas finas en los encuadres del perfil", () => {
  const BOLD = { complexity: 85, strokeWidthMm: 1.0, petals: 16, includeFrames: true, pageBorder: true,
    textures: false, spacing: 0.5, densityFactor: 0.5, minCellAreaMm2: 6, detailSimplification: 0.75, organicLevel: 0.2 };
  const prof = bestSellerProfile("KDP_8_5x11");
  for (const composition of prof.compositions) for (const styleMode of ["floral", "geometric", "islamico"]) {
    const d = createDoc({ preset: "KDP_8_5x11", seed: 11, marginMm: 12 });
    generateMandalaClassic(d, { ...BOLD, seed: 11, composition, styleMode, frameStyle: "ninguno" });
    const svg = renderDocToSvgString(d);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/, `${composition} ${styleMode}`);
    const widths = [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map(m => parseFloat(m[1]));
    assert.ok(widths.length > 0);
    // Trazo principal 1 mm y detalle 0,7 mm. Los mandalas pequeños (constelación, fondo)
    // usan 0,75× a propósito para no empastarse: su detalle queda en ~0,52 mm.
    // Sólo los puntos sólidos (0,2 mm, rellenos) pueden ser más finos.
    assert.ok(Math.max(...widths) >= 0.99, `${composition} ${styleMode}: falta el trazo de 1 mm`);
    const thin = widths.filter(w => w > 0.21 && w < 0.5);
    assert.equal(thin.length, 0, `${composition} ${styleMode}: trazos finos ${thin.slice(0, 5)}`);
  }
});

// ---------- Páginas sorprendentes ----------
import { addSpecialPages, specialPageCount, GROWTH_STAGES } from "../js/core/bookPlan.js";
import { generateSpecialPage } from "../js/generators/specialPages.js";
import { mysteryGrid, MYSTERY_KEYS, generateMysteryMandala } from "../js/generators/mysteryMandala.js";
import { NATURE_KINDS } from "../js/generators/natureSymmetry.js";
import { muralGeometry } from "../js/generators/muralPage.js";

const special = (sp, extra = {}) => {
  const d = createDoc({ preset: "KDP_8_5x11", seed: 5, marginMm: 12 });
  generateSpecialPage(d, { ...BASE, seed: 5, special: sp, ...extra });
  return d;
};

test("plan con páginas sorprendentes: cuenta exacta, grupos juntos y dificultad creciente en todo el libro", () => {
  const sp = { growth: 2, mystery: 3, nature: true, mural: { cols: 3, rows: 3 } };
  const plan = addSpecialPages(planBook({ count: 30, seed: 8, difficulty: "progresiva" }), { seed: 8, ...sp, difficulty: "progresiva" });
  assert.equal(plan.length, 30 + specialPageCount(sp));
  // Cada secuencia que crece: GROWTH_STAGES páginas seguidas, etapas en orden, misma semilla
  for (const g of ["g0", "g1"]) {
    const idx = plan.map((p, i) => (p.special?.group === g ? i : -1)).filter(i => i >= 0);
    assert.equal(idx.length, GROWTH_STAGES);
    assert.equal(idx[idx.length - 1] - idx[0], GROWTH_STAGES - 1, "etapas seguidas");
    assert.deepEqual(idx.map(i => plan[i].special.stage), [0, 1, 2, 3]);
    assert.equal(new Set(idx.map(i => plan[i].seed)).size, 1);
    assert.equal(new Set(idx.map(i => plan[i].complexity)).size, 1, "la secuencia no cambia de complejidad");
  }
  assert.equal(plan[plan.length - 1].special.type, "solutions");
  assert.ok(plan[plan.length - 2 - 9].special.guide, "guía del mural antes de sus 9 hojas");
  // Dificultad creciente: nunca baja de una página a la siguiente
  const cx = plan.filter(p => p.special?.type !== "solutions").map(p => p.complexity);
  for (let i = 1; i < cx.length; i++) assert.ok(cx[i] >= cx[i - 1], `baja en ${i}: ${cx[i - 1]} → ${cx[i]}`);
  assert.ok(cx[0] <= 45 && cx[cx.length - 1] >= 150);
  // Determinista
  assert.deepEqual(addSpecialPages(planBook({ count: 30, seed: 8, difficulty: "progresiva" }), { seed: 8, ...sp, difficulty: "progresiva" }), plan);
});

test("mandala que crece: cada etapa se ve distinta de la anterior", () => {
  // Una etapa no acaba en una banda lisa (repetía la página anterior) ni suma sólo un anillo fino
  assert.deepEqual(growthSteps([0.2, 0.4, 0.44, 0.6, 0.8, 1], 4, [false, false, false, true, false, false]), [2, 3, 5, 6]);
  assert.equal(growthSteps([0.3, 0.5, 1], 4).length, 4);
  for (const styleMode of ["floral", "geometric", "sashiko"]) for (let seed = 1; seed <= 15; seed++) {
    const pages = [0, 1, 2, 3].map(stage => {
      const d = createDoc({ preset: "KDP_8_5x11", seed, marginMm: 12 });
      generateSpecialPage(d, { ...BASE, ...levelToGeneratorOpts("adulto"), seed, petals: 16, styleMode, special: { type: "grow", stage, of: 4 } });
      return d.body.filter(x => x.startsWith("<path")).join("").length;
    });
    for (let i = 1; i < 4; i++) assert.ok(pages[i] - pages[i - 1] > 700, `${styleMode} ${seed}: etapas ${i} y ${i + 1} casi iguales (${pages})`);
  }
});

test("mandala que crece: cada etapa añade anillos y conserva exactamente los interiores", () => {
  for (const seed of [1, 7, 42]) {
    const stages = [0, 1, 2, 3].map(stage => {
      const d = createDoc({ preset: "KDP_8_5x11", seed, marginMm: 12 });
      generateSpecialPage(d, { ...BASE, seed, special: { type: "grow", stage, of: 4 } });
      return d;
    });
    const drawn = stages.map(d => d.meta.bands.drawn);
    for (let i = 1; i < 4; i++) assert.ok(drawn[i] > drawn[i - 1], `seed ${seed}: ${drawn}`);
    assert.equal(drawn[3], stages[3].meta.bands.total, "la última etapa es el mandala completo");
    // El núcleo (lo último que se dibuja) es idéntico en todas las etapas
    const core = (d) => d.body.filter(x => x.startsWith("<path")).slice(-3).join("");
    for (const d of stages) assert.equal(core(d), core(stages[0]));
  }
});

test("mandala misterioso: todas las celdas llevan marca y cada figura marca una parte razonable", () => {
  for (const shape of MYSTERY_KEYS) {
    const g = mysteryGrid({ cx: 0, cy: 0, R: 90, shape, complexity: 130 });
    const cells = g.rings.reduce((s, r) => s + r.n, 0) + 1;
    const frac = (g.marked.size + (g.coreMarked ? 1 : 0)) / cells;
    assert.ok(frac > 0.06 && frac < 0.5, `${shape}: ${(frac * 100).toFixed(1)} % marcado`);
    // Celdas coloreables: anillo ≥ 3 mm de alto
    assert.ok(g.t >= 3, `${shape}: anillo de ${g.t.toFixed(2)} mm`);
    const d = createDoc({ preset: "KDP_8_5x11", seed: 2, marginMm: 12 });
    generateMysteryMandala(d, { seed: 2, shape });
    const svg = renderDocToSvgString(d);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    assert.ok(d.meta.mystery.marked > 0);
  }
  // La solución rellena celdas; el acertijo no
  const solved = special({ type: "solutions", entries: [{ label: "Página 9 · gato", shape: "gato", seed: 3, complexity: 130 }] });
  assert.match(renderDocToSvgString(solved), /fill="#4a4a4a"/);
  assert.doesNotMatch(renderDocToSvgString(special({ type: "mystery", shape: "gato" })), /fill="#4a4a4a"/);
});

test("simetrías de la naturaleza: SVG válido, nota al pie y dibujo dentro del margen", () => {
  for (const kind of NATURE_KINDS) for (const preset of ["KDP_8_5x11", "KDP_6x9", "KDP_8_5x8_5"]) {
    const d = createDoc({ preset, seed: 4, marginMm: 12 });
    generateSpecialPage(d, { ...BASE, seed: 4, special: { type: "nature", kind } });
    const svg = renderDocToSvgString(d);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/, `${kind} ${preset}`);
    assert.match(svg, /<text /, `${kind}: falta la nota`);
    const b = bbox(d.body.filter(x => x.startsWith("<path")));
    assert.ok(b.x0 >= 12 - 0.5 && b.y0 >= 12 - 0.5 && b.x1 <= d.page.wMm - 12 + 0.5 && b.y1 <= d.page.hMm - 12 + 0.5, `${kind} ${preset} sale del margen`);
  }
});

test("mural: cada hoja muestra su rectángulo exacto del diseño y la guía rotula todas", () => {
  const sp = { type: "mural", cols: 2, rows: 2 };
  const tiles = [];
  for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) tiles.push(special({ ...sp, col, row }));
  const { m, tw, th } = muralGeometry(tiles[0].page, 2, 2, BASE.strokeWidthMm);
  tiles.forEach((d, k) => {
    const svg = renderDocToSvgString(d);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    assert.match(svg, new RegExp(`<rect x="${m}" y="${m}" width="${tw}" height="${th}"`));
    const col = k % 2, row = Math.floor(k / 2);
    assert.match(svg, new RegExp(`translate\\(${(m - col * tw).toFixed(3)} ${(m - row * th).toFixed(3)}\\)`));
  });
  // Todas las hojas recortan el MISMO mural
  const inner = (d) => renderDocToSvgString(d).split(/<g transform="translate\([^)]*\)">/)[1].split("</g></g>")[0].replace(/-[a-z0-9]+-\d+\)/g, ")");
  assert.equal(inner(tiles[0]), inner(tiles[3]));
  const guide = renderDocToSvgString(special({ ...sp, guide: true }));
  for (const t of ["A1", "B1", "A2", "B2"]) assert.match(guide, new RegExp(`>${t}</text>`));
});

test("rótulos del pie de página: fuera de la franja de 6,35 mm que KDP prohíbe", () => {
  for (const sp of [{ type: "grow", stage: 1, of: 4 }, { type: "mural", cols: 2, rows: 2, col: 1, row: 1 }]) {
    const d = special(sp);
    for (const m of renderDocToSvgString(d).matchAll(/<text x="[\d.]+" y="([\d.]+)" font-family="[^"]+" font-size="([\d.]+)"/g)) {
      // Línea base + descendentes (~25 % del cuerpo) a ≥ 6,35 mm del corte inferior
      assert.ok(d.page.hMm - (parseFloat(m[1]) + parseFloat(m[2]) * 0.25) >= 6.35, `${sp.type}: rótulo a ${(d.page.hMm - parseFloat(m[1])).toFixed(2)} mm`);
    }
  }
});

test("mural: cambiar una opción de dibujo no devuelve el mural de la caché", () => {
  const a = renderDocToSvgString(special({ type: "mural", cols: 2, rows: 2, col: 0, row: 0 }, { spacing: 0.3 }));
  const b = renderDocToSvgString(special({ type: "mural", cols: 2, rows: 2, col: 0, row: 0 }, { spacing: 0.8 }));
  assert.notEqual(a, b);
});

test("girasol: la nota cita las espirales que tiene el dibujo, y son Fibonacci consecutivos", () => {
  const FIB = [8, 13, 21, 34, 55, 89];
  for (const preset of ["KDP_8_5x11", "KDP_6x9", "KDP_8_5x8_5"]) for (const complexity of [40, 130, 220]) {
    const d = createDoc({ preset, seed: 3, marginMm: 12 });
    generateSpecialPage(d, { ...BASE, seed: 3, complexity, special: { type: "nature", kind: "girasol" } });
    const [a, b] = d.meta.spirals;
    assert.ok(FIB.indexOf(b) === FIB.indexOf(a) + 1, `${preset} ${complexity}: ${a} y ${b}`);
    const svg = renderDocToSvgString(d);
    assert.match(svg, new RegExp(`en este dibujo hay ${a} y ${b}\\.`));
    assert.match(svg, new RegExp(`como ${b} y ${a + b}, aunque`), "el ejemplo real es el par siguiente");
    assert.doesNotMatch(svg, /@[a-d]/);
  }
});

test("doble cara: sin páginas en blanco salvo los reversos que se piden (hojas del mural)", () => {
  const L = bookLayout({ mandalas: 9, blankBack: false, titlePage: true });
  assert.equal(L.filter(p => p.kind === "blank").length, 0, "título + 9 = 10 páginas, ninguna en blanco");
  // Las hojas del mural (índices 7–8) conservan su reverso; el resto, no
  const M = bookLayout({ mandalas: 9, blankBack: false, titlePage: true, keepBack: [7, 8] });
  const blanks = M.map((p, i) => (p.kind === "blank" ? M[i - 1] : null)).filter(Boolean);
  assert.deepEqual(blanks.map(p => p.index), [7, 8]);
  assert.equal(M.length, 12);
  // Total impar: bookLayout rellena con una página en blanco al final. La app lo evita
  // añadiendo un mandala más; aquí se comprueba que el relleno sólo ocurre en ese caso
  const odd = bookLayout({ mandalas: 9, blankBack: false, titlePage: true, keepBack: [8] });
  assert.equal(odd[odd.length - 1].kind, "blank");
  assert.equal(bookLayout({ mandalas: 10, blankBack: false, titlePage: true, keepBack: [9] }).length % 2, 0);
  // Una hoja que se recorta nunca comparte papel con otro dibujo: si caería a la izquierda, se
  // adelanta una en blanco (la app lo evita con un mandala más)
  for (let mandalas = 4; mandalas < 14; mandalas++) for (const copyrightPage of [true, false]) {
    const keep = [mandalas - 3, mandalas - 2], D = bookLayout({ mandalas, blankBack: false, copyrightPage, keepBack: keep });
    for (const k of keep) {
      const i = D.findIndex(p => p.index === k);
      assert.equal(i % 2, 0, `hoja ${k} de ${mandalas}: página derecha`);
      assert.equal(D[i + 1].kind, "blank");
    }
  }
  // pad: false revela el total natural (impar) que la app corrige con un mandala más
  assert.equal(bookLayout({ mandalas: 8, blankBack: false, titlePage: true, copyrightPage: true, pad: false }).length % 2, 0);
  assert.equal(bookLayout({ mandalas: 8, blankBack: false, titlePage: true, pad: false }).length, 9);
});

test("muralTilePositions coincide con dónde addSpecialPages pone las hojas del mural", async () => {
  const { muralTilePositions } = await import("../js/core/bookPlan.js");
  for (const mystery of [0, 2]) for (const mural of [{ cols: 2, rows: 2 }, { cols: 3, rows: 3 }]) for (const count of [1, 5, 30]) {
    const sp = { growth: 1, mystery, nature: true, mural };
    const plan = addSpecialPages(planBook({ count, seed: 4 }), { seed: 4, ...sp });
    const real = plan.map((p, i) => (p.special?.type === "mural" && !p.special.guide ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(muralTilePositions(plan.length, sp), real);
  }
});

test("misteriosos numerados en orden de aparición, con rótulo en su página", () => {
  const plan = addSpecialPages(planBook({ count: 20, seed: 6 }), { seed: 6, mystery: 4 });
  const ms = plan.filter(p => p.special?.type === "mystery");
  assert.deepEqual(ms.map(p => p.special.n), [1, 2, 3, 4]);
  assert.ok(ms.every(p => p.special.of === 4));
  const svg = renderDocToSvgString(special(ms[1].special));
  assert.match(svg, />Misterioso 2 de 4 · solución al final</);
});

test("pesos de estilo fraccionarios (perfil «más vendidos» de la app): no rompen el plan y conservan la variedad", async () => {
  const { addSpecialPages, weightCopies } = await import("../js/core/bookPlan.js");
  // Los mismos pesos que buildBook en js/app.js. Antes Math.round(0,2) = 0 y un objeto
  // como pesos daba Array(NaN): «Invalid array length» al revisar o crear el libro.
  const w = { floral: 3, geometric: 2, islamico: 0.3, sashiko: 0.5, celtico: 0.3, azteca: 0.2, yantra: 0.2, boho: 0.5 };
  const styles = Object.keys(w), styleWeights = Object.values(w);
  assert.deepEqual(weightCopies(styles, styleWeights), weightCopies(styles, w), "lista y objeto equivalen");
  assert.ok(weightCopies(styles, styleWeights).every(n => n >= 1), "ningún estilo con peso > 0 desaparece");
  assert.deepEqual(weightCopies(["a", "b"], [2, 1]), [2, 1], "pesos enteros: sin cambios");
  const plan = planBook({ count: 50, seed: 1, styles, styleWeights, difficulty: "progresiva", baseComplexity: 110 });
  const full = addSpecialPages(plan, { seed: 1, growth: 1, mystery: 3, nature: true, mural: { cols: 3, rows: 3 }, styles, styleWeights });
  assert.ok(full.length > 50);
  const n = (s) => plan.filter(p => p.styleMode === s).length;
  assert.ok(n("floral") > n("geometric") && n("geometric") > n("azteca"));
  assert.ok(new Set(plan.map(p => p.styleMode)).size >= 4, "sigue habiendo variedad");
});

test("trazo por página: el adelgazamiento automático no baja del mínimo comercial (0,8 mm)", async () => {
  const { pageStrokeMm, COMMERCIAL_MIN_STROKE_MM } = await import("../js/core/bookPlan.js");
  assert.equal(pageStrokeMm(0.8, 0.85), COMMERCIAL_MIN_STROKE_MM, "0,8 mm no se afina a 0,68");
  assert.equal(pageStrokeMm(0.9, 0.85), 0.8);
  assert.equal(pageStrokeMm(1.1, 0.85), 0.94, "por encima del mínimo sí se afina");
  assert.equal(pageStrokeMm(0.55, 0.85), 0.55, "un trazo elegido fino no se afina más");
});

test("siluetas: repartidas por familia visual, sin repetir familia en páginas seguidas y acordes al estilo", async () => {
  const { SILHOUETTE_FAMILY, BOOK_SILHOUETTES } = await import("../js/core/bookPlan.js");
  for (const seed of [1, 2, 3]) {
    const plan = planBook({ count: 50, seed, ...bestSellerProfile("KDP_8_5x11") });
    const fam = plan.map(p => SILHOUETTE_FAMILY[p.silhouette]);
    assert.ok(plan.every(p => BOOK_SILHOUETTES.includes(p.silhouette)));
    for (let i = 1; i < fam.length; i++) assert.notEqual(fam[i], fam[i - 1], `semilla ${seed}, págs. ${i}-${i + 1}`);
    const counts = Object.values(fam.reduce((c, f) => ({ ...c, [f]: (c[f] || 0) + 1 }), {}));
    // Antes, loto y ojiva (la misma corona de puntas) sumaban 34 de 50 páginas
    assert.ok(Math.max(...counts) <= 15, `semilla ${seed}: una familia domina (${Math.max(...counts)} de 50)`);
    assert.ok(counts.length >= 4);
    // Un estilo geométrico no lleva corazones
    assert.ok(plan.filter(p => p.styleMode === "geometric").every(p => p.silhouette !== "heart"));
  }
});

test("motor clásico: respeta la silueta pedida y la cambia sin alterar el interior", () => {
  const draw = (silhouette) => {
    const doc = createDoc({ preset: "KDP_8_5x8_5", seed: 7, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 7, petals: 16, composition: "centro", silhouette });
    return doc.meta.discs[0].motifs;
  };
  // Dos siluetas que el estilo por defecto (floral) no veta
  const a = draw("heart"), b = draw("petal");
  assert.equal(a.at(-1), "heart");
  assert.equal(b.at(-1), "petal");
  assert.deepEqual(a.slice(0, -1), b.slice(0, -1), "las bandas interiores no cambian");
});

test("silueta de reemplazo: acorde al estilo y de otra familia visual", async () => {
  const { alternateSilhouette, SILHOUETTE_FAMILY } = await import("../js/core/bookPlan.js");
  for (let k = 1; k <= 8; k++) {
    const s = alternateSilhouette("geometric", "lotus", k);
    assert.notEqual(SILHOUETTE_FAMILY[s], SILHOUETTE_FAMILY.lotus);
    assert.notEqual(s, "heart");
  }
});

test("anillos: los huecos de la corona se rellenan sin tocar la silueta de las copias", () => {
  // Figura sintética: caja 100×120 con un óvalo (cls 1) y tinta (0) en su contorno; el resto es fondo (2)
  const w = 100, h = 120, cls = new Uint8Array(w * h).fill(2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = ((x - 50) / 36) ** 2 + ((y - 60) / 52) ** 2;
    if (e <= 1) cls[y * w + x] = e > 0.9 ? 0 : 1;
  }
  const ring = { href: "data:,S", centerHref: "data:,C", w, h };
  const gen = (r) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 2, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 2, figureRing: r });
    return renderDocToSvgString(doc);
  };
  const sin = gen(ring), con = gen({ ...ring, cls });
  assert.ok(con.length > sin.length, "con cls hay motivos extra en la corona");
  assert.equal(con, gen({ ...ring, cls }), "determinista");
  // Mismas copias de la figura con y sin relleno
  const copias = (svg) => (svg.match(/<image href="data:,S"/g) || []).length;
  assert.equal(copias(con), copias(sin));
});

test("medallón: una figura ancha cabe entera en el círculo (antes el clip le cortaba las puntas)", () => {
  // Óvalo muy ancho (como un dinosaurio de perfil) en una caja 200×100
  const w = 200, h = 100, cls = new Uint8Array(w * h).fill(2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = ((x - 100) / 98) ** 2 + ((y - 50) / 20) ** 2;
    if (e <= 1) cls[y * w + x] = e > 0.9 ? 0 : 1;
  }
  const doc = createDoc({ preset: "KDP_8_5x11", seed: 2, marginMm: 10 });
  generateMandalaClassic(doc, { ...BASE, seed: 2, centerArt: { type: "image", href: "data:,C", scale: 0.62, ...fitOf({ w, h, cls }) } });
  const svg = renderDocToSvgString(doc);
  const clip = svg.match(/<clipPath id="art-[^"]+"><circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
  const img = svg.match(/<image href="data:,C" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
  assert.ok(clip && img, "medallón con imagen");
  const [cx, cy, rc] = clip.slice(1).map(Number), [ix, iy, iw, ih] = img.slice(1).map(Number);
  // La punta más lejana de la silueta, ya en mm, cae dentro del círculo
  let far = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (cls[y * w + x] === 2) continue;
    far = Math.max(far, Math.hypot(ix + ((x + 0.5) / w) * iw - cx, iy + ((y + 0.5) / h) * ih - cy));
  }
  assert.ok(far <= rc, `la figura sale ${(far - rc).toFixed(2)} mm del círculo`);
  assert.ok(far >= rc * 0.6, "y no queda diminuta");
});

test("medallón: la figura central lleva una trama polar a su alrededor", () => {
  const w = 200, h = 100, cls = new Uint8Array(w * h).fill(2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = ((x - 100) / 98) ** 2 + ((y - 50) / 20) ** 2;
    if (e <= 1) cls[y * w + x] = e > 0.9 ? 0 : 1;
  }
  const gen = (extra) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 2, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 2, centerArt: { type: "image", href: "data:,C", scale: 0.5, ...extra } });
    return renderDocToSvgString(doc);
  };
  const paths = (svg) => (svg.match(/<path /g) || []).length;
  // Con silueta (fit + cls) hay trama polar; sin ella, el medallón queda como antes
  const fit = { fit: { x: 100, y: 50, r: 99 }, imgW: w, imgH: h };
  assert.ok(paths(gen({ ...fit, cls })) > paths(gen({})), "hay trama extra en el medallón");
  assert.equal(gen({ ...fit, cls }), gen({ ...fit, cls }), "determinista");
});

test("anillos: por defecto el centro es un núcleo de mandala, sin la figura; figureCenter la pone en el medallón", () => {
  const ring = { href: "data:,S", centerHref: "data:,C", w: 100, h: 120 };
  const gen = (extra) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 2, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 2, figureRing: ring, ...extra });
    return renderDocToSvgString(doc);
  };
  assert.ok(!gen({}).includes('href="data:,C"'), "sin figura en el centro");
  assert.ok(gen({ figureCenter: true }).includes('href="data:,C"'), "con figureCenter, la figura va al centro");
  assert.ok((gen({}).match(/<image href="data:,S"/g) || []).length >= 6, "las copias de la corona siguen");
});

test("anillos: el tema de la figura cambia el relleno (prehistórico: sin flores ni corazones) y se guarda en el paquete", () => {
  const w = 100, h = 120, cls = new Uint8Array(w * h).fill(2);
  for (let y = 20; y < 100; y++) for (let x = 30; x < 70; x++) cls[y * w + x] = y === 20 || y === 99 || x === 30 || x === 69 ? 0 : 1;
  const gen = (theme) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 4, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 4, figureRing: { href: "data:,S", centerHref: "data:,C", w, h, cls, theme } });
    return renderDocToSvgString(doc);
  };
  const base = gen(undefined), pre = gen("prehistorico");
  assert.notEqual(base, pre, "el tema cambia los motivos de relleno");
  assert.equal(pre, gen("prehistorico"), "determinista");
  assert.equal(gen("tema-que-no-existe"), base, "un tema desconocido no cambia nada");
  // El paquete conserva el tema
  const back = unpackFigures(packFigures([{ name: "a", href: "x", cls: new Uint8Array(4), w: 2, h: 2, theme: "prehistorico" }]));
  assert.equal(back[0].theme, "prehistorico");
});

test("ilustración extra: se mezcla en el relleno de la página sin tocar la figura ni cambiar páginas sin extras", () => {
  const w = 100, h = 120, cls = new Uint8Array(w * h).fill(2);
  for (let y = 20; y < 100; y++) for (let x = 30; x < 70; x++) cls[y * w + x] = y === 20 || y === 99 || x === 30 || x === 69 ? 0 : 1;
  const ring = { href: "data:,S", centerHref: "data:,C", w, h, cls, theme: "prehistorico" };
  const gen = (extraArt) => {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 6, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 6, figureRing: ring, extraArt });
    return renderDocToSvgString(doc);
  };
  const extra = [{ href: "data:,X", w: 80, h: 100 }];
  const con = gen(extra), sin = gen(undefined);
  const n = (svg, tag) => (svg.match(new RegExp(`<image href="${tag}"`, "g")) || []).length;
  assert.ok(n(con, "data:,X") > 0, "aparecen las ilustraciones extra");
  assert.equal(n(sin, "data:,X"), 0);
  assert.equal(con, gen(extra), "determinista");
  assert.equal(n(con, "data:,S"), n(sin, "data:,S"), "las copias de la corona no cambian");
  assert.equal(sin, gen(null), "sin extras la página es la de siempre");
  // Cada ilustración cabe en su hueco: su caja circunscrita no pasa de la mitad de la página
  for (const m of con.matchAll(/<image href="data:,X" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
    assert.ok(+m[3] > 0 && +m[4] > 0 && Math.hypot(+m[3], +m[4]) < 60, "tamaño razonable");
  }
});

test("paquetes de adornos (infantiles y naturaleza): todo es ilustración extra lista y entra en una página", async () => {
  const fs = await import("node:fs");
  for (const [file, theme] of [["assets/adornos-infantiles.json", "infantil"], ["assets/adornos-naturaleza.json", "naturaleza"]]) {
    const figs = unpackFigures(JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8")));
    assert.ok(figs.length >= 60, `${file}: ${figs.length} adornos`);
    for (const f of figs) {
      assert.equal(f.use, "extra"); assert.equal(f.theme, theme); assert.ok(f.rightsConfirmed);
      assert.ok(f.stampHref?.startsWith("data:image/png") && f.w > 0 && f.h > 0 && f.cls.length === f.w * f.h);
    }
    assert.equal(new Set(figs.map(f => f.name)).size, figs.length, "nombres únicos");
    const extraArt = figs.map(f => ({ href: f.stampHref, w: f.w, h: f.h }));
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 3, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 3, composition: "fondo", extraArt });
    assert.ok((renderDocToSvgString(doc).match(/<image href="data:image\/png/g) || []).length > 0, `${file}: aparecen en la página`);
  }
});

test("bookLayout: páginas de cortesía conservan la paridad KDP y mandalas en páginas impares", () => {
  // Con reverso en blanco (estándar KDP para colorear)
  const allOpts = {
    mandalas: 20,
    blankBack: true,
    titlePage: true,
    copyrightPage: true,
    belongsPage: true,
    welcomePage: true,
    quotePage: true,
    reviewPage: true,
  };
  const L = bookLayout(allOpts);
  assert.equal(L.length % 2, 0, "total par");
  // Todos los mandalas caen en índice par (página impar de lectura / derecha)
  L.forEach((p, i) => {
    if (p.kind === "mandala") {
      assert.equal(i % 2, 0, `mandala ${p.index} en índice impar ${i}`);
    }
  });

  // Con doble cara (blankBack = false)
  const double = bookLayout({ ...allOpts, blankBack: false });
  assert.equal(double.length % 2, 0, "total par a doble cara");
  assert.equal(double.filter(p => p.kind === "mandala").length, 20);
});

test("trama: cubre la página con un patrón continuo para todos los PATTERN_THEMES", () => {
  for (const theme of PATTERN_THEMES) {
    const doc = createDoc({ preset: "KDP_8_5x11", seed: 42, marginMm: 10 });
    generateMandalaClassic(doc, { ...BASE, seed: 42, composition: "trama", background: theme });
    const svg = renderDocToSvgString(doc);
    assert.doesNotMatch(svg, /NaN|undefined/);
    assert.ok(svg.length > 5000, `el patrón ${theme} debe generar contenido sustancial (longitud: ${svg.length})`);
    assert.ok(svg.includes("<clipPath"), "debe tener clip-path para contener la trama en el margen");
  }
});

test("temas y perfiles: estructuras completas y fuentes", () => {
  // Temas
  assert.ok(BOOK_THEMES.none && BOOK_THEMES.oceano && BOOK_THEMES.bosque);
  for (const [k, t] of Object.entries(BOOK_THEMES)) {
    assert.ok(t.name && t.description, `tema ${k} tiene nombre y descripción`);
    if (t.styles) assert.ok(Array.isArray(t.styles) && t.styles.length > 0);
  }

  // Perfiles de producto
  assert.ok(PRODUCT_PROFILES.mindful_patterns && PRODUCT_PROFILES.large_print_easy);
  for (const [k, p] of Object.entries(PRODUCT_PROFILES)) {
    assert.ok(p.name && p.description, `perfil ${k} tiene nombre y descripción`);
    assert.ok(p.strokeBase >= 0.8, `perfil ${k} trazo base comercial`);
  }

  // Traducciones
  assert.ok(BOOK_TEXTS.es && BOOK_TEXTS.en);
  for (const lang of ["es", "en"]) {
    const t = BOOK_TEXTS[lang];
    assert.ok(t.belongsTitle && t.welcomeTitle && t.welcomeText && t.reviewTitle && t.reviewText && t.defaultQuote && t.colorTestTitle);
  }
  assert.ok(BOOK_FONT.includes("Georgia"));
});

test("kdpCoverDimensions: calcula dimensiones exactas para Canva y KDP", () => {
  // Libro típico 8.5 x 11 in, 62 páginas, papel blanco
  const dims = kdpCoverDimensions({ pages: 62, trimWidthMm: 215.9, trimHeightMm: 279.4, paperType: "white" });
  assert.equal(dims.pages, 62);
  // Lomo = 62 * 0.002252 = 0.139624 in ≈ 3.55 mm
  assert.ok(Math.abs(dims.spineIn - 0.139624) < 1e-5);
  assert.ok(Math.abs(dims.spineMm - 3.546) < 0.01);
  // Ancho total = 2 * 8.5 + 0.139624 + 0.25 = 17.389624 in
  assert.ok(Math.abs(dims.totalWidthIn - 17.389624) < 1e-5);
  // Alto total = 11 + 0.25 = 11.25 in
  assert.equal(dims.totalHeightIn, 11.25);
  // Píxeles a 300 DPI
  assert.equal(dims.widthPx300, 5217);
  assert.equal(dims.heightPx300, 3375);
  // Texto en lomo no permitido con < 80 páginas
  assert.equal(dims.spineTextAllowed, false);

  // Con 100 páginas (>= 80): texto en lomo permitido
  const big = kdpCoverDimensions({ pages: 100, trimWidthMm: 215.9, trimHeightMm: 279.4 });
  assert.equal(big.spineTextAllowed, true);
});

test("sello: un dibujo con detalle fino no se funde en negro macizo", () => {
  // Rosetón de 40 pétalos en 4 anillos concéntricos (líneas de 2 px a ~6 px de distancia),
  // como un mandala importado: con el grosor fijo antiguo (1,6 %) el sello salía ~50 % negro.
  const w = 1000, h = 1000, cls = new Uint8Array(w * h).fill(2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - 500, dy = y - 500, r = Math.hypot(dx, dy);
    if (r > 480) continue;
    const a = Math.atan2(dy, dx);
    const ring = Math.abs(((r % 44) + 44) % 44 - 22) < 1.2;
    const spoke = r > 40 && Math.abs(Math.sin(a * 20)) * r < 1.6;
    if (ring || spoke) cls[y * w + x] = 0;
  }
  const ink = (st) => { let n = 0; for (const g of st.gray) if (g < 128) n++; return n / st.gray.length; };
  const st = stampRaster(cls, w, h);
  assert.ok(ink(st) <= 0.31, `sello con ${(ink(st) * 100).toFixed(0)} % de tinta`);
  // Una figura sencilla conserva el grosor completo (el afinado sólo actúa donde hace falta)
  const rect = new Uint8Array(150 * 150).fill(2);
  for (let i = 20; i < 130; i++) { rect[20 * 150 + i] = 0; rect[129 * 150 + i] = 0; rect[i * 150 + 20] = 0; rect[i * 150 + 99] = 0; }
  const thin = stampRaster(rect, 150, 150, 300, 0.02);
  let run = 0, best = 0;
  for (let x = 0; x < thin.w; x++) { const v = thin.gray[Math.floor(thin.h / 2) * thin.w + x]; run = v < 128 ? run + 1 : 0; best = Math.max(best, run); }
  assert.ok(best >= 5, `grosor ${best}`);
  assert.ok(Number.isInteger(STAMP_VERSION) && STAMP_VERSION >= 2);
});

test("rasterizado por franjas: recorte de SVG exacto y detector de manchas", async () => {
  const { cropSvg, mismatchFraction, MISMATCH_LIMIT } = await import("../js/core/export.js");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"\n width="215.9mm" height="279.4mm"\n viewBox="0 0 215.9 279.4"><path d="M0 0"/></svg>`;
  const out = cropSvg(svg, [0, 0, 215.9, 279.4], 2550, 825, 0.25, 0.5);
  assert.match(out, /width="2550" height="825" viewBox="0 69.85 215.9 69.85" preserveAspectRatio="none"/);
  assert.equal((out.match(/viewBox=/g) || []).length, 1);
  assert.equal((out.match(/ width=/g) || []).length, 1);
  assert.ok(out.endsWith("<path d=\"M0 0\"/></svg>"));
  // Control: dos páginas iguales no difieren; una mancha negra de 3 % sí
  const n = 400 * 500, a = new Uint8ClampedArray(n * 4).fill(255), b = a.slice();
  assert.equal(mismatchFraction(a, b), 0);
  for (let i = 0; i < n * 0.03; i++) { b[i * 4] = b[i * 4 + 1] = b[i * 4 + 2] = 0; }
  assert.ok(mismatchFraction(a, b) > MISMATCH_LIMIT * 10);
  // Diferencias de antialiasing (gris medio) no cuentan
  const c = a.slice(); for (let i = 0; i < n; i++) c[i * 4] = 180;
  assert.equal(mismatchFraction(a, c), 0);
});

test("mural: el tamaño se lee de los controles, se limita a 1–6 por lado y exige 2 hojas", async () => {
  const { parseMuralSize, MURAL_MAX_SIDE } = await import("../js/core/bookPlan.js");
  assert.equal(MURAL_MAX_SIDE, 6);
  assert.equal(parseMuralSize("ninguno"), null);
  assert.equal(parseMuralSize(undefined), null);
  assert.deepEqual(parseMuralSize("3x3"), { cols: 3, rows: 3 }, "valor guardado por versiones anteriores");
  assert.deepEqual(parseMuralSize("2x1"), { cols: 2, rows: 1 });
  assert.deepEqual(parseMuralSize("custom", "4", "2"), { cols: 4, rows: 2 });
  assert.deepEqual(parseMuralSize("custom", 9, 0), { cols: 6, rows: 1 }, "fuera de rango: se limita");
  assert.equal(parseMuralSize("custom", "1", "1"), null, "una sola hoja no es un mural");
  assert.equal(parseMuralSize("custom", "", "3"), null, "casilla vacía");
  assert.equal(parseMuralSize("custom", "abc", "3"), null);
});

test("mural: cada tamaño da cols×filas hojas más la guía, rotuladas sin repetir y dentro del margen", async () => {
  const { parseMuralSize } = await import("../js/core/bookPlan.js");
  const { tileName } = await import("../js/generators/muralPage.js");
  const { inkBounds } = await import("../js/core/commercialMetrics.js");
  for (const [cols, rows] of [[2, 1], [1, 2], [3, 2], [2, 3], [4, 4], [6, 6]]) {
    const m = parseMuralSize("custom", cols, rows);
    assert.deepEqual(m, { cols, rows });
    // El plan: hojas + 1 guía
    const sp = { mural: m };
    const plan = addSpecialPages(planBook({ count: 8, seed: 3, difficulty: "mixta" }), { seed: 3, ...sp, difficulty: "mixta" });
    assert.equal(plan.length, 8 + specialPageCount(sp));
    const tiles = plan.filter(p => p.special?.type === "mural" && !p.special.guide);
    assert.equal(tiles.length, cols * rows, `${cols}×${rows}: hojas`);
    assert.equal(plan.filter(p => p.special?.guide).length, 1);
    assert.equal(new Set(tiles.map(p => tileName(p.special.col, p.special.row))).size, cols * rows, "rótulos únicos");
    // La hoja de la esquina opuesta: sin NaN y con la tinta dentro del margen de 12 mm. La guía no
    // se mide así: su miniatura va en un grupo escalado y recortado, y inkBounds no aplica ese
    // recorte (mediría el ancho de la página aunque la miniatura quepa).
    const d = special({ type: "mural", cols, rows, col: cols - 1, row: rows - 1 });
    const svg = renderDocToSvgString(d);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    const bnd = inkBounds(svg);
    assert.ok(bnd.x0 >= 12 - 0.5 && bnd.y0 >= 12 - 0.5 && bnd.x1 <= d.page.wMm - 12 + 0.5 && bnd.y1 <= d.page.hMm - 12 + 0.5, `${cols}×${rows}: la hoja sale del margen`);
    assert.doesNotMatch(renderDocToSvgString(special({ type: "mural", cols, rows, guide: true })), /NaN|Infinity|undefined/);
    // La guía rotula todas las hojas
    const guide = renderDocToSvgString(special({ type: "mural", cols, rows, guide: true }));
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) assert.match(guide, new RegExp(`>${tileName(c, r)}</text>`), `${cols}×${rows}: falta ${tileName(c, r)} en la guía`);
  }
});

test("mandala misterioso: 41 figuras, la lista del libro coincide con la del dibujo y todas tienen nombre en es y en", async () => {
  const { MYSTERY_ORDER } = await import("../js/core/bookPlan.js");
  const { PAGE_TEXTS } = await import("../js/core/pageTexts.js");
  assert.equal(MYSTERY_KEYS.length, 181);
  assert.deepEqual([...MYSTERY_ORDER].sort(), [...MYSTERY_KEYS].sort());
  for (const k of MYSTERY_KEYS) for (const lang of ["es", "en"]) assert.ok(PAGE_TEXTS[lang].shapes[k], `${lang}: falta el nombre de «${k}»`);
  // Un libro con 35 misteriosos usa las 35 figuras, sin repetir
  const plan = addSpecialPages(planBook({ count: 40, seed: 9 }), { seed: 9, mystery: 35 });
  const used = plan.filter(p => p.special?.type === "mystery").map(p => p.special.shape);
  assert.equal(new Set(used).size, 35);
});

test("figura en la página: la cara (clase 3) queda libre y el resto de la figura no se vacía", () => {
  // Cuadrado con un contorno y, dentro, una «cara» sin línea que la separe del cuerpo
  const w = 300, h = 300, cls = new Uint8Array(w * h).fill(2);
  const face = (x, y) => x >= 100 && x < 200 && y >= 60 && y < 140;
  for (let y = 10; y < 290; y++) for (let x = 10; x < 290; x++) cls[y * w + x] = x < 14 || y < 14 || x >= 286 || y >= 286 ? 0 : face(x, y) ? 3 : 1;
  const A = { x0: 0, y0: 0, x1: 200, y1: 200 }, k = (200 / 300) * 0.98, f0 = 2;
  const run = (c) => {
    const minis = [];
    const parts = drawFigure({ figure: { href: "data:,", cls: c, w, h }, A, seed: 5, density: 0.3, fillOutside: false, sub: (x, y, r) => { minis.push([x, y, r]); return []; } });
    return { minis, parts };
  };
  const { minis, parts } = run(cls);
  const X0 = f0 + 100 * k, X1 = f0 + 200 * k, Y0 = f0 + 60 * k, Y1 = f0 + 140 * k;
  for (const [x, y, r] of minis) assert.ok(Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Y0 - y, 0, y - Y1)) >= r, "un mandala pisa la cara");
  let n = 0;
  for (const p of parts) for (const m of p.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)) { n++; assert.ok(!(+m[1] > X0 && +m[1] < X1 && +m[2] > Y0 && +m[2] < Y1), "un adorno pisa la cara"); }
  assert.ok(n > 20 && minis.length > 5, "el cuerpo debía seguir decorado");
  // Los paquetes traen la cara marcada
  const fox = unpackFigures(fs.readFileSync("assets/figuras-animales.json", "utf8")).find(f => f.name === "zorro");
  assert.ok(fox.cls.reduce((a, v) => a + (v === 3), 0) > fox.cls.length * 0.008);
});

test("organización del libro: especiales separadas, del estilo de su capítulo, y naturaleza entre capítulos", async () => {
  const { BOOK_THEMES, chapterLayout, insertChapterDividers } = await import("../js/core/bookPlan.js");
  const prof = bestSellerProfile("KDP_8_5x11");
  for (const [key, t] of Object.entries(BOOK_THEMES)) for (const count of [30, 50]) for (const seed of [1, 2, 3]) {
    const styles = t.styles ?? prof.styles, styleWeights = t.styles ? t.styleWeights : prof.styleWeights;
    const chapters = chapterLayout(count, styles, styleWeights), id = `${key}, ${count} páginas, semilla ${seed}`;
    const plan = insertChapterDividers(addSpecialPages(planBook({ ...prof, count, seed, styles, styleWeights, chapters }),
      { seed, growth: 1, mystery: 3, nature: true, mural: { cols: 3, rows: 3 }, styles, styleWeights }), seed);
    let ch = null;
    plan.forEach((p, i) => {
      const type = p.special?.type, before = plan[i - 1]?.special?.type;
      if (type === "chapter") ch = chapters[p.special.n - 1];
      if (type === "grow" || type === "mystery") {
        assert.ok(!ch || ch.styles.includes(p.styleMode), `${id}: ${p.styleMode} en «${ch?.title}»`);
        if (before !== type) assert.ok(!before || before === "chapter", `${id}: ${type} pegada a ${before}`);
      }
      if (ch && before === "nature" && type !== "nature") assert.equal(type, "chapter", `${id}: la naturaleza parte un capítulo`);
    });
  }
});

// 3 de cada 4 por sorteo, y algo más: a los estilos geométricos no les va el redondeado
test("marcos del perfil recomendado: domina «sin marco» y uno visible no se repite seguido", () => {
  for (const preset of ["KDP_8_5x11", "KDP_8_5x8_5"]) for (const seed of [1, 2, 3, 4]) {
    const f = planBook({ count: 60, seed, ...bestSellerProfile(preset) }).map(p => p.frameStyle);
    const share = f.filter(x => x === "ninguno").length / f.length;
    assert.ok(share >= 0.65 && share <= 0.92, `${preset} ${seed}: ${Math.round(share * 100)} % sin marco`);
    for (let i = 1; i < f.length; i++) assert.ok(f[i] === "ninguno" || f[i] !== f[i - 1]);
  }
});

test("KDP: máximo de páginas según el formato y el papel", async () => {
  const { kdpMaxPages } = await import("../js/core/kdp.js");
  assert.equal(kdpMaxPages(215.9, 279.4), 590);
  assert.equal(kdpMaxPages(215.9, 279.4, "cream"), 550);
  assert.equal(kdpMaxPages(152.4, 228.6), 828);
  assert.equal(kdpMaxPages(203.2, 254, "cream"), 776);
  assert.equal(kdpMaxPages(215.9, 215.9), 590);
  assert.equal(kdpMaxPages(210, 297), 780);
  assert.ok(kdpChecklist({ pages: 600, marginMm: 25, maxPages: 590 }).some(c => !c.ok));
});

test("KDP: ninguna línea impresa baja de 0,3 mm ni letra de 7 pt, tampoco en la guía reducida del mural", async () => {
  const { KDP_MIN_LINE_MM, KDP_MIN_FONT_MM } = await import("../js/core/kdp.js");
  for (const preset of ["KDP_8_5x11", "KDP_6x9"]) for (const mural of [{ cols: 3, rows: 3 }, { cols: 6, rows: 6 }]) {
    const seed = 3, plan = addSpecialPages(planBook({ count: 12, seed, ...bestSellerProfile(preset) }), { seed, growth: 1, mystery: 2, nature: true, mural });
    for (const p of plan) {
      const d = createDoc({ preset, seed: p.seed, marginMm: 10 }), o = { ...BASE, ...levelToGeneratorOpts("adulto"), ...p, strokeWidthMm: 0.35 };
      if (p.special) generateSpecialPage(d, o); else generateMandalaClassic(d, o);
      let scale = 1;
      for (const part of d.body) {
        const s = /<g transform="translate[^"]*scale\(([\d.]+)\)/.exec(part);
        if (s) scale = +s[1];
        // Los puntos macizos (relleno negro, ≥ 0,5 mm de ancho) no son líneas: su borde no cuenta
        if (!/fill="#000" stroke="#000"/.test(part)) for (const m of part.matchAll(/ stroke-width="([\d.]+)"/g)) assert.ok(m[1] * scale >= KDP_MIN_LINE_MM - 1e-3, `${preset} ${p.special?.type ?? p.composition}: línea de ${(m[1] * scale).toFixed(2)} mm`);
        for (const m of part.matchAll(/ font-size="([\d.]+)"/g)) assert.ok(+m[1] >= KDP_MIN_FONT_MM, `${p.special?.type}: letra de ${m[1]} mm`);
        if (part.startsWith("</g></g>")) scale = 1;
      }
    }
  }
});

test("mandala que crece: la primera página ya tiene tamaño y nada de lo dibujado cambia después", () => {
  for (const styleMode of ["floral", "sashiko", "azteca"]) for (let seed = 1; seed <= 15; seed++) {
    const S = [0, 1, 2, 3].map(stage => {
      const d = createDoc({ preset: "KDP_8_5x11", seed, marginMm: 12 });
      generateSpecialPage(d, { ...BASE, ...levelToGeneratorOpts("adulto"), seed, petals: 16, styleMode, special: { type: "grow", stage, of: 4 } });
      return { reach: d.meta.bands.reach, paths: d.body.filter(x => x.startsWith("<path")) };
    });
    assert.ok(S[0].reach >= 0.37, `${styleMode} ${seed}: ${S[0].reach}`);
    for (let i = 1; i < 4; i++) { const now = new Set(S[i].paths); assert.ok(S[i - 1].paths.every(x => now.has(x)), `${styleMode} ${seed}: cambia en la etapa ${i + 1}`); }
  }
});

test("KDP: páginas en blanco seguidas y normas del título", async () => {
  const { blankRun, kdpTitleIssues } = await import("../js/core/kdp.js");
  const { BOOK_THEMES } = await import("../js/core/bookPlan.js");
  assert.equal(blankRun([{ kind: "title" }, { kind: "blank" }, { kind: "blank" }, { kind: "mandala" }]), 2);
  assert.equal(blankRun(bookLayout({ mandalas: 30 })), 1);
  for (const t of Object.values(BOOK_THEMES)) if (t.titlePreset) assert.deepEqual(kdpTitleIssues(t.titlePreset), []);
  assert.deepEqual(kdpTitleIssues({ title: "Mandalas para gente libre", subtitle: "Freedom" }), []);
  assert.equal(kdpTitleIssues({ title: "El libro más vendido" }).length, 1);
  assert.equal(kdpTitleIssues({ title: "Mandalas", subtitle: "x".repeat(200) }).length, 1);
});

test("figuras ocultas por tema: sólo salen las del tema y todas existen", async () => {
  const { MYSTERY_THEMES } = await import("../js/core/mysteryThemes.js");
  for (const [theme, keys] of Object.entries(MYSTERY_THEMES)) {
    for (const k of keys) assert.ok(MYSTERY_KEYS.includes(k), `${theme}: no existe «${k}»`);
    const plan = addSpecialPages(planBook({ count: 12, seed: 4 }), { seed: 4, mystery: 5, mysteryTheme: theme });
    const used = plan.filter(p => p.special?.type === "mystery").map(p => p.special.shape);
    assert.equal(new Set(used).size, 5, theme);
    assert.ok(used.every(k => keys.includes(k)), theme);
  }
  // Ninguna figura queda fuera de todos los temas
  const themed = new Set(Object.values(MYSTERY_THEMES).flat());
  assert.deepEqual(MYSTERY_KEYS.filter(k => !themed.has(k)), []);
});

test("soluciones: se reparten en páginas de 12 y ninguna miniatura cuelga el dibujo", async () => {
  const { specialPageCount, muralTilePositions } = await import("../js/core/bookPlan.js");
  const sp = { mystery: 41, mural: { cols: 2, rows: 2 } };
  const plan = addSpecialPages(planBook({ count: 20, seed: 2 }), { seed: 2, ...sp });
  assert.equal(plan.filter(p => p.special?.type === "solutions").length, 4);
  assert.equal(plan.length, 20 + specialPageCount(sp));
  assert.deepEqual(muralTilePositions(plan.length, sp), plan.map((p, i) => (p.special?.type === "mural" && !p.special.guide ? i : -1)).filter(i => i >= 0));
  // Radio diminuto o negativo: la rejilla debe terminar
  assert.ok(mysteryGrid({ cx: 0, cy: 0, R: 1, shape: "gato" }).rings.length > 0);
});

test("serie: volúmenes consecutivos no repiten figura y no dependen de la semilla", () => {
  const vol = (mysteryVolume, seed, mysteryTheme = "tarot") => addSpecialPages(planBook({ count: 12, seed }), { seed, mystery: 5, mysteryTheme, mysteryVolume })
    .filter(p => p.special?.type === "mystery").map(p => p.special.shape).sort();
  const all = [1, 2, 3, 4].flatMap(v => vol(v, v * 7));
  assert.equal(new Set(all).size, 20);
  assert.deepEqual(vol(2, 1), vol(2, 999));
});
