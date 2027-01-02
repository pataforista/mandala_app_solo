// Pruebas del motor generativo (sin DOM): `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDoc } from "../js/core/svgDoc.js";
import { renderDocToSvgString } from "../js/core/svgRender.js";
import { generateMandalaLayers, layerPlan } from "../js/generators/mandalaLayers.js";
import { generateMandalaRadial } from "../js/generators/mandalaRadial.js";
import { generateMandalaClassic } from "../js/generators/mandalaClassic.js";
import { PathBuilder, coloringCullArea } from "../js/core/pathBuilder.js";

const STYLES = ["sashiko", "floral", "geometric", "islamico", "azteca", "yantra", "celtico", "boho"];
const BASE = {
  complexity: 130, organicLevel: 0.25, strokeWidthMm: 0.55,
  includeFrames: true, pageBorder: true, kaleidoscope: true, textures: true,
  layer1Intensity: 0.85, layer2Intensity: 0.75, layer3Intensity: 0.8, layer4Intensity: 0.7,
  layer5Intensity: 0.55, layer6Intensity: 0.8, layer7Intensity: 0.65, layer8Intensity: 0.35,
};
const CENTER = { x: 105, y: 148.5 };

function render(gen, opts) {
  const doc = createDoc({ preset: "A4", seed: opts.seed });
  gen(doc, opts);
  return { doc, svg: renderDocToSvgString(doc) };
}

// --- Geometría: aplanar paths SVG (M/L/Q/C/Z absolutos) en segmentos ---
function flattenPath(d) {
  const tok = d.trim().split(/\s+/);
  const segs = [];
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    const c = tok[i++];
    if (c === "M") { cx = num(); cy = num(); sx = cx; sy = cy; }
    else if (c === "L") { const x = num(), y = num(); segs.push([cx, cy, x, y]); cx = x; cy = y; }
    else if (c === "Z") { segs.push([cx, cy, sx, sy]); cx = sx; cy = sy; }
    else if (c === "Q" || c === "C") {
      const pts = c === "Q" ? [[cx, cy], [num(), num()], [num(), num()]]
                            : [[cx, cy], [num(), num()], [num(), num()], [num(), num()]];
      let px = cx, py = cy;
      for (let k = 1; k <= 12; k++) {
        const t = k / 12;
        let p = pts.map(q => q.slice());
        while (p.length > 1) p = p.slice(1).map((q, j) => [p[j][0] + (q[0] - p[j][0]) * t, p[j][1] + (q[1] - p[j][1]) * t]);
        segs.push([px, py, p[0][0], p[0][1]]); px = p[0][0]; py = p[0][1];
      }
      cx = px; cy = py;
    } else throw new Error(`Comando SVG inesperado: ${c}`);
  }
  return segs;
}

function segmentsOf(svgFragments) {
  const segs = [];
  for (const f of svgFragments) for (const m of f.matchAll(/ d="([^"]+)"/g)) segs.push(...flattenPath(m[1]));
  return segs;
}

function distToSeg(px, py, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Fracción de vértices que, rotados 2π/n alrededor del centro, NO caen sobre ningún trazo.
function asymmetryRatio(segs, n, tol = 0.15) {
  const cell = 2, grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const s of segs) {
    const [x0, x1] = [Math.min(s[0], s[2]) - tol, Math.max(s[0], s[2]) + tol];
    const [y0, y1] = [Math.min(s[1], s[3]) - tol, Math.max(s[1], s[3]) + tol];
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++)
      for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
        const k = `${gx},${gy}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(s);
      }
  }
  const a = (2 * Math.PI) / n, cos = Math.cos(a), sin = Math.sin(a);
  let miss = 0;
  for (const [x, y] of segs) {
    const rx = CENTER.x + (x - CENTER.x) * cos - (y - CENTER.y) * sin;
    const ry = CENTER.y + (x - CENTER.x) * sin + (y - CENTER.y) * cos;
    const cand = grid.get(key(rx, ry)) || [];
    if (!cand.some(s => distToSeg(rx, ry, s) <= tol)) miss++;
  }
  return miss / Math.max(1, segs.length);
}

test("los generadores son deterministas y no emiten NaN/undefined", () => {
  for (const gen of [generateMandalaLayers, generateMandalaRadial, generateMandalaClassic]) {
    for (let s = 1; s <= 40; s++) {
      for (const petals of [3, 5, 6, 7, 10, 12, 16, 24]) {
        const opts = { ...BASE, seed: (s * 2654435761) >>> 0, petals, styleMode: STYLES[s % STYLES.length],
          complexity: 20 + (s * 37) % 300, organicLevel: (s % 5) / 4, spiroEnabled: s % 7 === 0 };
        const a = render(gen, opts).svg;
        assert.doesNotMatch(a, /NaN|Infinity|undefined|\[object/, `${gen.name} seed=${opts.seed} petals=${petals}`);
        assert.equal(render(gen, opts).svg, a, `${gen.name} no determinista seed=${opts.seed}`);
      }
    }
  }
});

test("layers: los anillos respetan la simetría de petals", () => {
  // Pétalos primos: cualquier conteo armónico (divisor o múltiplo) conserva la
  // simetría completa.
  for (const petals of [5, 7, 11, 13]) {
    for (const styleMode of STYLES) {
      for (const seed of [1, 99, 4242]) {
        for (const complexity of [40, 160, 300]) {
          const { doc } = render(generateMandalaLayers, {
            ...BASE, seed, petals, styleMode, complexity, textures: false, pageBorder: false, layer1Intensity: 0,
          });
          const ratio = asymmetryRatio(segmentsOf(doc.body), petals);
          assert.ok(ratio === 0, `asimetría ${(ratio * 100).toFixed(2)}% petals=${petals} ${styleMode} seed=${seed} c=${complexity}`);
        }
      }
    }
  }
});

test("radial: cada trazo tiene la simetría de los pétalos; sin espejo, los pétalos giran", () => {
  for (const petals of [4, 5, 6, 7, 9, 10, 12, 14]) {
    for (let seed = 1; seed <= 8; seed++) {
      // Las filas interiores pueden llevar la mitad de pétalos (armónico)
      const orders = petals % 2 === 0 ? [petals, petals / 2] : [petals];
      const draw = (kaleidoscope) => render(generateMandalaRadial, { ...BASE, seed, petals, pageBorder: false, kaleidoscope }).doc.body;
      const straight = draw(true), swirl = draw(false);
      assert.notDeepEqual(straight, swirl);
      for (const frag of [...straight, ...swirl]) {
        const segs = segmentsOf([frag]);
        assert.ok(orders.some(n => n === 2 || asymmetryRatio(segs, n) === 0), `asimétrico petals=${petals} seed=${seed}: ${frag.slice(0, 60)}`);
      }
      if (seed > 2) continue; // el espejo se compara trazo a trazo: con dos semillas por número de pétalos basta
      const mirrored = straight.map(f => segmentsOf([f]).map(([x0, y0, x1, y1]) => [2 * CENTER.x - x0, y0, 2 * CENTER.x - x1, y1]));
      straight.forEach((f, i) => {
        const segs = segmentsOf([f]);
        const miss = mirrored[i].filter((_, k) => k % 7 === 0).filter(([x, y]) => !segs.some(s => distToSeg(x, y, s) <= 0.15)).length;
        assert.equal(miss, 0, `sin espejo petals=${petals} seed=${seed}`);
      });
    }
  }
});

test("radial: con cualquier estilo del libro cada trazo conserva la simetría de los pétalos", () => {
  for (const styleMode of STYLES) for (const petals of [6, 12, 16]) for (let seed = 1; seed <= 3; seed++) {
    const { doc } = render(generateMandalaRadial, { ...BASE, seed, petals, pageBorder: false, styleMode });
    for (const frag of doc.body) {
      const segs = segmentsOf([frag]);
      assert.ok([petals, petals / 2].some(n => asymmetryRatio(segs, n) === 0), `asimétrico ${styleMode} petals=${petals} seed=${seed}: ${frag.slice(0, 60)}`);
    }
  }
});

test("los tres motores dejan toda la tinta dentro del margen de la hoja", () => {
  for (const gen of [generateMandalaClassic, generateMandalaLayers, generateMandalaRadial]) {
    for (const marginMm of [6.4, 10, 15]) {
      STYLES.forEach((styleMode, k) => {
        for (const pageBorder of [true, false]) {
          const doc = createDoc({ preset: "A4", seed: 9 + k });
          doc.page.marginMm = marginMm;
          gen(doc, { ...BASE, seed: 9 + k, petals: 12, styleMode, pageBorder, strokeWidthMm: 1.1 });
          for (const frag of doc.body) {
            const half = parseFloat(frag.match(/stroke-width="([\d.]+)"/)?.[1] ?? 0) / 2;
            for (const [x, y] of segmentsOf([frag])) {
              const free = Math.min(x, y, doc.page.wMm - x, doc.page.hMm - y) - half;
              assert.ok(free >= marginMm - 0.05, `${gen.name} ${styleMode} margen ${marginMm}: tinta a ${free.toFixed(2)} mm`);
            }
          }
        }
      });
    }
  }
});

test("capas: la intensidad es grosor; a cero el anillo desaparece y los demás ocupan su sitio", () => {
  const all = layerPlan([1, 1, 1, 1, 1, 1, 1, 1], 90, { complexity: 300 });
  const no5 = layerPlan([1, 1, 1, 1, 0, 1, 1, 1], 90, { complexity: 300 });
  assert.equal(no5.layers.some(l => l.id === 5), false);
  assert.ok(all.layers.length >= 4);
  for (const v of [0, 0.3, 1]) for (const complexity of [20, 130, 320]) {
    for (const outlineMode of [false, true]) {
      const { coreRadius, layers } = layerPlan([v, v, 1 - v, v, 0.5, v, v, 0], 90, { complexity, outlineMode });
      const sum = layers.reduce((s, l) => s + l.w, 0);
      assert.ok(layers.length >= 1);
      if (layers.length > 1) for (const l of layers) assert.ok(((90 - coreRadius) * l.w) / sum >= 8 * 0.99, `anillo ${l.id} demasiado fino`);
    }
  }
  // Desde los valores de fábrica (A4, adulto) todo deslizador cambia el reparto, al subirlo o al bajarlo
  const base = [0.85, 0.75, 0.8, 0.7, 0.55, 0.8, 0.65, 0.35], at = (v) => JSON.stringify(layerPlan(v, 89));
  base.forEach((_, i) => assert.ok([0, 1].some(v => at(base.map((x, k) => (k === i ? v : x))) !== at(base)), `la capa ${i + 1} no hace nada`));
  assert.equal(layerPlan([0, 0, 0, 0, 0, 0, 0, 0], 90).layers.length, 1, "con todo a cero queda una flor, no una hoja vacía");
});

test("capas: la foto va en su medallón y su intensidad cambia el tamaño", () => {
  const imagePoints = Array.from({ length: 200 }, (_, i) => ({ x: 0.2 + 0.12 * Math.cos(i / 31.8), y: 0.12 * Math.sin(i / 31.8) }));
  const run = (imageIntensity) => render(generateMandalaLayers, { ...BASE, seed: 3, petals: 12, styleMode: "floral", imagePoints, imageIntensity }).doc.body;
  const none = run(0), half = run(0.5), full = run(1);
  assert.equal(half.length, none.length + 2, "medallón y dibujo, encima de los anillos");
  assert.match(half.at(-2), /fill="#fff"/);
  assert.notEqual(half.at(-2), full.at(-2));
  assert.equal(asymmetryRatio(segmentsOf([full.at(-1)]), 6), 0);
});

test("PathBuilder descarta formas cerradas menores que minClosedArea", () => {
  const pb = new PathBuilder({ minClosedArea: 4 });
  pb.moveTo(0, 0).lineTo(1, 0).lineTo(1, 1).lineTo(0, 1).close();      // 1 mm²: fuera
  pb.moveTo(10, 10).lineTo(13, 10).lineTo(13, 13).lineTo(10, 13).close(); // 9 mm²: queda
  pb.moveTo(20, 20).lineTo(21, 21);                                      // abierto: queda
  assert.equal(pb.d, "M 10 10 L 13 10 L 13 13 L 10 13 Z M 20 20 L 21 21");
});

test("PathBuilder mide el área de curvas Bézier de forma exacta", () => {
  // Disco de radio 1 con 4 cúbicas (k = 4/3·tan(π/8)): área ≈ π (error < 0.03 %).
  // El muestreo poligonal anterior daba ~3.0 y descartaba este disco con umbral 3.1.
  const k = (4 / 3) * Math.tan(Math.PI / 8);
  const pb = new PathBuilder({ minClosedArea: 3.1 });
  pb.moveTo(1, 0).cubicTo(1, k, k, 1, 0, 1).cubicTo(-k, 1, -1, k, -1, 0)
    .cubicTo(-1, -k, -k, -1, 0, -1).cubicTo(k, -1, 1, -k, 1, 0).close();
  assert.ok(pb.d.endsWith("Z"), "un disco de área π no debe descartarse con umbral 3.1");
  // Semidisco con cuadrática: área exacta 4/3 (parábola y = 1 − x², base [-1, 1])
  const q = new PathBuilder({ minClosedArea: 1.3 });
  q.moveTo(-1, 0).quadTo(0, 2, 1, 0).close();
  assert.ok(q.d.endsWith("Z"), "la región parabólica mide 4/3 > 1.3");
  const q2 = new PathBuilder({ minClosedArea: 1.34 });
  q2.moveTo(-1, 0).quadTo(0, 2, 1, 0).close();
  assert.equal(q2.d, "", "y 4/3 < 1.34: se descarta");
});

test("perfil de coloreo: adulto/experto intactos, niños filtra y simplifica", () => {
  assert.equal(coloringCullArea({ minCellAreaMm2: 3, detailSimplification: 0.5 }), 0);
  assert.equal(coloringCullArea({ minCellAreaMm2: 2, detailSimplification: 0.2 }), 0);
  assert.equal(coloringCullArea({ minCellAreaMm2: 6, detailSimplification: 0.85, outlineMode: true }), 6);

  const count = (o) => {
    const { svg } = render(generateMandalaRadial, { ...BASE, seed: 7, petals: 12, ...o });
    return (svg.match(/M /g) || []).length;
  };
  const adult = count({ minCellAreaMm2: 3, detailSimplification: 0.5 });
  const kids = count({ complexity: 40, minCellAreaMm2: 6, detailSimplification: 0.85, outlineMode: true, textures: false });
  assert.ok(kids < adult * 0.6, `niños (${kids}) debería ser mucho más simple que adulto (${adult})`);
});

test("clásico: cada banda tiene simetría de orden petals (o petals/2, armónico)", () => {
  for (const petals of [5, 7, 8, 12]) {
    for (const styleMode of STYLES) {
      for (const seed of [1, 99, 4242]) {
        for (const o of [{}, { outlineMode: true, complexity: 20 }, { complexity: 300, detailSimplification: 0.2 }]) {
          const { doc } = render(generateMandalaClassic, { ...BASE, seed, petals, styleMode, pageBorder: false, ...o });
          const orders = petals % 2 === 0 ? [petals, petals / 2] : [petals];
          doc.body.forEach((frag, i) => {
            const segs = segmentsOf([frag]);
            assert.ok(orders.some(n => asymmetryRatio(segs, n) === 0),
              `fragmento ${i} asimétrico petals=${petals} ${styleMode} seed=${seed}`);
          });
        }
      }
    }
  }
});

test("clásico: todo cabe en la página y respeta el grosor mínimo de impresión", () => {
  for (const preset of ["A4", "KDP_8_5x8_5", "KDP_6x9"]) {
    for (let seed = 1; seed <= 30; seed++) {
      const doc = createDoc({ preset, seed, marginMm: 10 });
      generateMandalaClassic(doc, { ...BASE, seed, petals: 6 + (seed % 10) * 2, styleMode: STYLES[seed % STYLES.length], strokeWidthMm: 0.2 });
      const { wMm, hMm } = doc.page;
      for (const [x0, y0, x1, y1] of segmentsOf(doc.body)) {
        for (const [x, y] of [[x0, y0], [x1, y1]]) {
          assert.ok(x >= 9.9 && x <= wMm - 9.9 && y >= 9.9 && y <= hMm - 9.9, `${preset} seed=${seed}: punto fuera del margen (${x}, ${y})`);
        }
      }
      for (const m of doc.body.join("").matchAll(/stroke-width="([\d.]+)"/g)) {
        assert.ok(+m[1] >= 0.3, `${preset} seed=${seed}: línea de ${m[1]} mm, demasiado fina para imprimir`);
      }
    }
  }
});

test("espirógrafo: periodo exacto de cierre y trazo único", async () => {
  const { trochoidTurns } = await import("../js/core/geometry.js");
  assert.equal(trochoidTurns(60, 25), 5);   // 60/25 = 12/5
  assert.equal(trochoidTurns(5, 3), 3);
  assert.equal(trochoidTurns(40, 40), 1);
  assert.ok(trochoidTurns(Math.PI, 1) <= 20); // irracional: mejor aproximación acotada

  const { doc } = render(generateMandalaRadial, { ...BASE, seed: 3, petals: 12, spiroEnabled: true });
  const spiro = doc.body[doc.body.length - 1];
  const nums = spiro.match(/ d="([^"]+)"/)[1].match(/-?\d+(\.\d+)?/g).map(Number);
  const pts = [];
  for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  const [first, last] = [pts[0], pts[pts.length - 1]];
  assert.ok(Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.02, "la curva debe cerrarse");
  // Un solo recorrido: el punto inicial no reaparece a mitad del trazo
  const revisits = pts.slice(1, -1).filter(p => Math.hypot(p[0] - first[0], p[1] - first[1]) < 0.02).length;
  assert.equal(revisits, 0, "no debe volver a trazar la misma curva");
});

test("espirógrafo: lóbulos múltiplo de los pétalos y alineados con sus ejes", async () => {
  const { harmonicTrochoid } = await import("../js/core/geometry.js");
  assert.deepEqual(harmonicTrochoid(12, 60, 25), { r: 25, lobes: 12, turns: 5 }); // la figura por defecto no cambia
  for (const p of [5, 6, 7, 8, 10, 16, 24, 32]) assert.equal(harmonicTrochoid(p, 60, 25).lobes % p, 0, `${p} pétalos`);

  const spiroPts = (petals, spiroMode) => {
    const { doc } = render(generateMandalaRadial, { ...BASE, seed: 3, petals, spiroEnabled: true, spiroMode });
    const nums = doc.body[doc.body.length - 1].match(/ d="([^"]+)"/)[1].match(/-?\d+(\.\d+)?/g).map(Number);
    const pts = [];
    for (let i = 0; i < nums.length; i += 2) pts.push([nums[i] - CENTER.x, nums[i + 1] - CENTER.y]);
    return pts;
  };
  const near = (pts, [x, y]) => {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) best = Math.min(best, distToSeg(x, y, [...pts[i - 1], ...pts[i]]));
    return best;
  };
  for (const spiroMode of ["hypo", "epi"]) for (const petals of [8, 10, 12]) {
    const pts = spiroPts(petals, spiroMode);
    const a = (2 * Math.PI) / petals, sample = pts.filter((_, i) => i % 23 === 0);
    // Giro de una cuña: la curva cae sobre sí misma
    const rotErr = Math.max(...sample.map(([x, y]) => near(pts, [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])));
    // Espejo sobre el eje vertical (eje de la cuña 0, −90°): simetría de pétalo
    const mirErr = Math.max(...sample.map(([x, y]) => near(pts, [-x, y])));
    assert.ok(rotErr < 0.08, `${spiroMode}/${petals}: simetría rotacional (${rotErr.toFixed(3)} mm)`);
    assert.ok(mirErr < 0.08, `${spiroMode}/${petals}: alineado con el eje de pétalo (${mirErr.toFixed(3)} mm)`);
  }
});

test("interfaz: ningún deslizador de la página queda sin conectar", async () => {
  // «Espacio», «Densidad», «Área mínima» y «Simplificación» se veían y se movían, pero nadie los leía
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), js = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const loop = js.match(/const DETAIL_SLIDERS = \[(.*?)\]/)[1];
  for (const [, id] of html.matchAll(/<sl-range id="([^"]+)"/g)) {
    if (loop.includes(`"${id}"`)) continue;
    const name = js.match(new RegExp(`const (\\w+) = document\\.getElementById\\("${id}"\\)`))?.[1];
    const uses = js.split(`"${id}"`).length - 1 + (name ? js.split(new RegExp(`\\b${name}\\b`)).length - 1 : 0);
    assert.ok(uses >= 2 && !(name && uses === 2) || js.includes(`getElementById("${id}")?.addEventListener`), `«${id}» sólo se declara (${uses} usos)`);
  }
});
