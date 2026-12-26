// js/generators/mandalaLayers.js
// Motor "Capas": ocho anillos que el usuario gradúa uno a uno, y una foto opcional en el centro.
// Dibuja con los motivos del motor clásico, así que cada estilo conserva su carácter.
//  - Capa 1: el núcleo. Capas 2–8: anillos de dentro afuera; el último visible es la silueta.
//  - La intensidad es el grosor; a cero el anillo desaparece y los demás ocupan su sitio.
//  - Ningún anillo baja del grosor que se puede colorear: si no caben todos, sobra el de menor intensidad.
import { PathBuilder } from "../core/pathBuilder.js";
import { clamp, lerp } from "../core/geometry.js";
import { generateMandalaClassic } from "./mandalaClassic.js";
import { polarKit } from "./styles/common.js";
import { grammarOf } from "./styles/index.js";
import { RECINTO_DOOR, RECINTO_GAP } from "./recinto.js";

const LAYERS = 8;

/** Reparto de los anillos: { coreRadius, layers: [{ id, w }] } para un disco de radio R. */
export function layerPlan(intensities, R, { complexity = 130, outlineMode = false, detailSimplification = 0.5, spacing = 0.3, strokeWidthMm = 0.55 } = {}) {
  const I = Array.from({ length: LAYERS }, (_, i) => clamp(Number(intensities[i]) || 0, 0, 1));
  const cF = clamp((complexity - 20) / 300, 0, 1);
  const coreRadius = Math.max(R * lerp(0.11, 0.28, I[0]), Math.min(7, R * 0.3));
  // En experto caben todos los anillos: con más de 9 mm se perdía uno y quedaba tan sencillo como adulto
  const hMin = (outlineMode ? lerp(15, 11.5, cF) : (detailSimplification <= 0.3 ? 8.2 : lerp(12, 10.5, cF)) + 4 * Math.max(0, strokeWidthMm - 0.6)) * Math.max(0.5, R / 90) * lerp(1, 1.5, clamp((spacing - 0.3) / 0.7, 0, 1)); // más aire = menos anillos
  const room = R - coreRadius;
  let on = I.slice(1).map((v, i) => ({ id: i + 2, v })).filter(l => l.v >= 0.05);
  if (!on.length) on = [{ id: 2, v: 1 }];
  // Si no caben todos con el grosor mínimo, desaparece el de menor intensidad
  const fits = Math.max(1, Math.floor(room / hMin + 1e-6));
  while (on.length > fits) on.splice(on.indexOf(on.reduce((a, b) => (b.v < a.v ? b : a))), 1);
  // Cada anillo recibe el mínimo y el sobrante se reparte por intensidad; al cuadrado, para que el
  // deslizador se note. Los de fuera pesan algo más: es donde caben las formas grandes.
  const share = on.map((l, k) => l.v ** 2 * (0.8 + 0.08 * l.id) * (k === on.length - 1 ? 1.5 : 1)), sum = share.reduce((a, b) => a + b, 0);
  const spare = Math.max(0, room - on.length * hMin);
  return { coreRadius, layers: on.map((l, k) => ({ id: l.id, w: hMin + (spare * share[k]) / sum })) };
}

export function generateMandalaLayers(doc, opts) {
  const { styleMode = "sashiko", strokeWidthMm = 0.6, pageBorder = true, includeFrames = true, imagePoints = null, imageScale = 1, imageIntensity = 1, imageMirror = true, stroke = "#000" } = opts;
  const page = doc.page, margin = Number.isFinite(page.marginMm) ? page.marginMm : 10;
  const center = opts.center ?? opts.centerMm ?? { x: page.wMm / 2, y: page.hMm / 2 };
  const R = opts.radius ?? opts.radiusMm ?? Math.min(page.wMm, page.hMm) / 2 - margin
    - (!pageBorder ? 2 : grammarOf(styleMode).recinto ? RECINTO_DOOR + (includeFrames ? RECINTO_GAP : 0) + 2.5 : 6);
  const plan = layerPlan(Array.from({ length: LAYERS }, (_, i) => opts[`layer${i + 1}Intensity`] ?? 0.6), R, opts);
  // center y radius explícitos: página sola, sin compositor. Sin silueta ni estructura del libro.
  generateMandalaClassic(doc, { ...opts, styleMode, center, radius: R, ...plan, structure: undefined, silhouette: undefined, centerArt: null });

  if (imagePoints?.length && imageIntensity > 0.05) {
    drawPhoto(doc, { center, R, points: imagePoints, petals: opts.petals ?? 12, scale: imageScale, share: imageIntensity, mirror: imageMirror, stroke, w: Math.max(0.55, strokeWidthMm * 0.75), mainW: Math.max(0.8, strokeWidthMm) });
  }
  return doc;
}

// Foto en caleidoscopio: un gajo de sus bordes, repetido alrededor de un medallón blanco propio.
// Cada copia se queda en su gajo, así que las líneas no se cruzan entre copias.
function drawPhoto(doc, { center, R, points, petals, scale, share, mirror, stroke, w, mainW }) {
  const rPhoto = R * lerp(0.25, 0.8, clamp(share, 0, 1));
  const n = [6, 8, 5, 7, 9, 10].find(d => petals % d === 0) ?? petals;
  const half = Math.PI / n, size = 2 * rPhoto * scale;
  const chains = linkPoints(points.map(p => ({ x: p.x * size, y: p.y * size })), 0.022 * size);
  const { P, circle } = polarKit(center.x, center.y);
  const ring = new PathBuilder();
  circle(ring, center.x, center.y, rPhoto);
  const pb = new PathBuilder();
  const inside = (p) => { const r = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x); return r < rPhoto - mainW && r > rPhoto * 0.04 && (mirror ? a >= 0 && a <= half : Math.abs(a) <= half); };
  for (const chain of chains) {
    // Trozos de la línea que caen en el gajo; los muy cortos son ruido de la foto
    let run = [];
    const flush = () => {
      const len = run.reduce((s, p, i) => (i ? s + Math.hypot(p.x - run[i - 1].x, p.y - run[i - 1].y) : 0), 0);
      if (len >= 3) for (let i = 0; i < n; i++) for (const s of mirror ? [1, -1] : [1]) {
        run.forEach((p, k) => { const q = P(Math.hypot(p.x, p.y), s * Math.atan2(p.y, p.x) + (i * 2 * Math.PI) / n - Math.PI / 2); if (k) pb.lineTo(...q); else pb.moveTo(...q); });
      }
      run = [];
    };
    for (const p of chain) if (inside(p)) run.push(p); else flush();
    flush();
  }
  doc.body.push(ring.toPath({ stroke, strokeWidthMm: mainW, fill: "#fff" }));
  const d = pb.toPath({ stroke, strokeWidthMm: w });
  if (d) doc.body.push(d);
}

/** Une puntos sueltos de borde en líneas: cada uno con su vecino libre más cercano a menos de `reach`. */
export function linkPoints(points, reach) {
  const grid = new Map(), key = (x, y) => `${Math.floor(x / reach)},${Math.floor(y / reach)}`;
  points.forEach((p, i) => { const k = key(p.x, p.y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const used = new Uint8Array(points.length);
  const next = (p) => {
    const gx = Math.floor(p.x / reach), gy = Math.floor(p.y / reach);
    let best = -1, bd = reach;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of grid.get(`${gx + a},${gy + b}`) || []) {
      if (used[i]) continue;
      const d = Math.hypot(points[i].x - p.x, points[i].y - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const chains = [];
  points.forEach((p, i) => {
    if (used[i]) return;
    used[i] = 1;
    const chain = [p];
    for (const add of ["push", "unshift"]) for (let q = p, j; (j = next(q)) >= 0;) { used[j] = 1; q = points[j]; chain[add](q); }
    if (chain.length > 1) chains.push(chain);
  });
  return chains;
}
