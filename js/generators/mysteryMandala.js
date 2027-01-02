// js/generators/mysteryMandala.js
// «Mandala misterioso»: una rejilla polar de celdas (anillos × sectores, con giro
// alterno como un rosetón) esconde una figura. Las celdas cuyo centro cae dentro de la
// figura llevan un punto pequeño; al colorearlas de oscuro aparece la silueta.
// La simetría del mandala queda intacta: sólo los puntos la rompen.
//
// Las figuras son predicados geométricos (sin imágenes ni DOM): se prueban en Node y
// el resultado es exacto y reproducible. Coordenadas de la figura: x a la derecha,
// y hacia arriba, figura dentro de [-1, 1]².
import { mulberry32 } from "../core/prng.js";
import { pageTexts } from "../core/pageTexts.js";
import { PathBuilder } from "../core/pathBuilder.js";
import { svgText, wrapLines, fitSize } from "../core/svgText.js";
import { maskTest } from "./mysteryMasks.js";
import { KAWAII_SHAPES } from "./mysteryKawaii.js";
import { ICON_SHAPES } from "./mysteryIconos.js";
import { SYMBOL_SHAPES } from "./mysterySimbolos.js";
import { INSECT_SHAPES } from "./mysteryInsectos.js";

const TAU = Math.PI * 2;

const inEllipse = (x, y, cx, cy, rx, ry, rot = 0) => {
  const c = Math.cos(rot), s = Math.sin(rot);
  const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c;
  return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
};
const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.42 : 1, a = Math.PI / 2 + (i * Math.PI) / 5;
  return [r * Math.cos(a), r * Math.sin(a) - 0.05];
});

export const MYSTERY_SHAPES = {
  corazon: { name: "corazón", test: (x, y) => { const X = x * 1.22, Y = y * 1.22 + 0.15; return (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0; } },
  estrella: { name: "estrella", test: (x, y) => inPoly(x, y, STAR) },
  mariposa: {
    name: "mariposa",
    test: (x, y) => inEllipse(x, y, -0.45, 0.32, 0.48, 0.36, -0.5) || inEllipse(x, y, 0.45, 0.32, 0.48, 0.36, 0.5)
      || inEllipse(x, y, -0.34, -0.4, 0.32, 0.3, 0.4) || inEllipse(x, y, 0.34, -0.4, 0.32, 0.3, -0.4)
      || inEllipse(x, y, 0, 0, 0.1, 0.7),
  },
  luna: { name: "luna", test: (x, y) => inEllipse(x, y, -0.05, 0, 0.92, 0.92) && !inEllipse(x, y, 0.33, 0.18, 0.78, 0.78) },
  pez: {
    name: "pez",
    test: (x, y) => (inEllipse(x, y, -0.15, 0, 0.66, 0.42) || inPoly(x, y, [[0.38, 0], [0.95, 0.45], [0.95, -0.45]]))
      && !inEllipse(x, y, -0.48, 0.08, 0.09, 0.09),
  },
  // Figuras añadidas (de 7 a 20): siluetas simples que se reconocen a la escala de la rejilla.
  arbol: { name: "árbol", test: (x, y) => inEllipse(x, y, 0, 0.22, 0.62, 0.62) || (x >= -0.14 && x <= 0.14 && y >= -0.88 && y <= -0.2) },
  flor: {
    name: "flor",
    test: (x, y) => {
      if (inEllipse(x, y, 0, 0.34, 0.16, 0.16)) return false;
      for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + (k * 2 * Math.PI) / 5; if (inEllipse(x, y, 0.36 * Math.cos(a), 0.34 + 0.36 * Math.sin(a), 0.32, 0.28, a)) return true; }
      return (x >= -0.09 && x <= 0.09 && y >= -0.95 && y <= 0.08) || inEllipse(x, y, 0.34, -0.58, 0.32, 0.16, 0.45);
    },
  },
  hoja: {
    name: "hoja",
    test: (x, y) => {
      const u = (x + y) * 0.7071, v = (y - x) * 0.7071;
      const blade = u >= -0.65 && u <= 0.92 && Math.abs(v) <= 0.62 * Math.sin(((u + 0.65) / 1.57) * Math.PI);
      const vein = Math.abs(v) < 0.05 && u > -0.3 && u < 0.55;
      const stem = Math.abs(v) < 0.08 && u >= -1.02 && u <= -0.55;
      return (blade && !vein) || stem;
    },
  },
  gota: { name: "gota", test: (x, y) => inEllipse(x, y, 0, -0.3, 0.58, 0.58) || inPoly(x, y, [[-0.5, -0.05], [0.5, -0.05], [0, 0.95]]) },
  campana: {
    name: "campana",
    test: (x, y) => inPoly(x, y, [[-0.2, 0.75], [0.2, 0.75], [0.45, 0.2], [0.55, -0.45], [0.75, -0.6], [-0.75, -0.6], [-0.55, -0.45], [-0.45, 0.2]])
      || inEllipse(x, y, 0, 0.8, 0.14, 0.1) || inEllipse(x, y, 0, -0.75, 0.16, 0.14),
  },
  ancla: {
    name: "ancla",
    test: (x, y) => {
      const ring = inEllipse(x, y, 0, 0.72, 0.28, 0.28) && !inEllipse(x, y, 0, 0.72, 0.11, 0.11);
      const shaft = x >= -0.14 && x <= 0.14 && y >= -0.78 && y <= 0.52;
      const bar = y >= 0.18 && y <= 0.40 && x >= -0.56 && x <= 0.56;
      const arc = inEllipse(x, y, 0, -0.25, 0.86, 0.62) && !inEllipse(x, y, 0, -0.25, 0.58, 0.36) && y <= -0.2;
      return ring || shaft || bar || arc;
    },
  },
  barco: {
    name: "barco",
    // Casco ancho abajo y dos velas grandes; la vela mayor cubre el centro (si no, queda un hueco)
    test: (x, y) => inPoly(x, y, [[-0.92, -0.3], [0.92, -0.3], [0.62, -0.78], [-0.62, -0.78]])
      || inPoly(x, y, [[-0.06, -0.22], [-0.06, 0.95], [0.78, -0.22]]) || inPoly(x, y, [[-0.2, -0.22], [-0.2, 0.72], [-0.72, -0.22]]),
  },
  pajaro: {
    name: "pájaro",
    test: (x, y) => inEllipse(x, y, -0.06, -0.14, 0.66, 0.46) || inEllipse(x, y, 0.44, 0.34, 0.34, 0.32)
      || inPoly(x, y, [[0.68, 0.42], [1.02, 0.3], [0.68, 0.18]]) || inPoly(x, y, [[-0.4, 0.02], [0.22, 0.12], [-0.36, 0.82]])
      || inPoly(x, y, [[-0.52, -0.02], [-1.02, 0.26], [-0.96, -0.38]]),
  },
  trebol: {
    name: "trébol",
    test: (x, y) => inEllipse(x, y, 0, 0.5, 0.33, 0.33) || inEllipse(x, y, -0.36, 0.0, 0.33, 0.33) || inEllipse(x, y, 0.36, 0.0, 0.33, 0.33)
      || inEllipse(x, y, 0, 0.12, 0.2, 0.2) || (Math.abs(x - 0.25 * (y + 0.2)) < 0.07 && y <= -0.15 && y >= -0.9),
  },
  manzana: {
    name: "manzana",
    test: (x, y) => inEllipse(x, y, -0.28, -0.1, 0.48, 0.62) || inEllipse(x, y, 0.28, -0.1, 0.48, 0.62)
      || (x >= -0.05 && x <= 0.06 && y >= 0.45 && y <= 0.82) || inEllipse(x, y, 0.28, 0.7, 0.22, 0.1, 0.5),
  },
  sol: {
    name: "sol",
    test: (x, y) => {
      if (inEllipse(x, y, 0, 0, 0.52, 0.52)) return true;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
        if (inPoly(x, y, [[0.46 * c - 0.22 * s, 0.46 * s + 0.22 * c], [1.0 * c, 1.0 * s], [0.46 * c + 0.22 * s, 0.46 * s - 0.22 * c]])) return true;
      }
      return false;
    },
  },
};
// Figuras originales de temas genéricos (comida tierna y objetos rústicos), hechas con formas simples.
Object.assign(MYSTERY_SHAPES, {
  pera: {
    name: "pera",
    test: (x, y) => inEllipse(x, y, 0, -0.34, 0.66, 0.56) || inEllipse(x, y, 0, 0.22, 0.38, 0.46)
      || (x >= -0.07 && x <= 0.07 && y >= 0.52 && y <= 0.95) || inEllipse(x, y, 0.34, 0.78, 0.3, 0.14, 0.45),
  },
  donut: { name: "dónut", test: (x, y) => inEllipse(x, y, 0, 0, 0.82, 0.82) && !inEllipse(x, y, 0, 0, 0.3, 0.3) },
  taza: {
    name: "taza",
    test: (x, y) => inPoly(x, y, [[-0.6, 0.42], [0.42, 0.42], [0.32, -0.58], [-0.5, -0.58]])
      || (inEllipse(x, y, 0.5, -0.04, 0.34, 0.3) && !inEllipse(x, y, 0.5, -0.04, 0.17, 0.14))
      || inEllipse(x, y, -0.08, -0.72, 0.85, 0.15),
  },
  magdalena: {
    name: "magdalena",
    // Base estrecha y, separada por una franja blanca, la crema en tres pisos con una cereza arriba
    test: (x, y) => inPoly(x, y, [[-0.4, -0.92], [0.4, -0.92], [0.58, -0.25], [-0.58, -0.25]])
      || (y >= -0.08 && (inEllipse(x, y, 0, 0.06, 0.82, 0.22) || inEllipse(x, y, 0, 0.36, 0.6, 0.2) || inEllipse(x, y, 0, 0.6, 0.38, 0.16)))
      || inEllipse(x, y, 0, 0.86, 0.13, 0.13),
  },
  lazo: {
    name: "lazo",
    test: (x, y) => inPoly(x, y, [[-0.02, 0.04], [-0.98, 0.64], [-0.98, -0.42]]) || inPoly(x, y, [[0.02, 0.04], [0.98, 0.64], [0.98, -0.42]])
      || inEllipse(x, y, 0, 0.02, 0.28, 0.3) || inPoly(x, y, [[-0.06, -0.05], [-0.56, -0.92], [-0.22, -0.96], [0.1, -0.1]])
      || inPoly(x, y, [[0.06, -0.05], [0.56, -0.92], [0.22, -0.96], [-0.1, -0.1]]),
  },
});
// Siluetas de boceto (mysteryMasks.js): sustituyen a las geométricas del mismo nombre.
for (const [k, name] of Object.entries({ tulipan: "tulipán", mariposa: "mariposa", pez: "pez", saturno: "Saturno", cohete: "cohete", torre_eiffel: "torre Eiffel", ubicacion: "ubicación", gota: "gota" })) MYSTERY_SHAPES[k] = { name, test: maskTest(k) };
// Siluetas kawaii (mysteryKawaii.js): redibujan las del mismo nombre y añaden el resto.
Object.assign(MYSTERY_SHAPES, KAWAII_SHAPES, ICON_SHAPES, SYMBOL_SHAPES, INSECT_SHAPES);
// Siluetas kawaii sólidas (mysteryMasks.js): contornos limpios y redondeados que no se rompen en la rejilla.
for (const k of [
  "unicornio", "pez", "ballena", "medusa", "pinguino", "conejo", "jirafa",
  "camello", "elefante", "cocodrilo", "ciervo", "oveja", "llama", "dienton", "caballo", "abeja",
  "paleta", "torre", "sirena", "girasol", "montanas", "chile", "cempasuchil", "bambu",
  "bellota", "seta", "pino", "manzana", "concha", "paraguas", "barco",
  "hoja", "tulipan", "cafe", "cereza", "cactus", "llave", "globoaero",
  "perro", "zorro", "pollito", "cerdito", "vaca", "gallo", "pato", "cangrejo", "tortuga",
  "dragon", "castillo", "bici", "coche", "tren", "faro", "helado", "pastel", "hamburguesa",
]) {
  if (MYSTERY_SHAPES[k]) MYSTERY_SHAPES[k] = { ...MYSTERY_SHAPES[k], test: maskTest(`${k}_sil`) };
}
for (const [k, name] of Object.entries({
  cebra: "cebra", bisonte: "bisonte", lagarto: "lagarto", ibis: "ibis",
  fresa: "fresa", regadera: "regadera", tetera: "tetera", nubeluna: "luna en nube",
})) {
  MYSTERY_SHAPES[k] = { name, test: maskTest(`${k}_sil`) };
}
export const MYSTERY_KEYS = Object.keys(MYSTERY_SHAPES);
/** Máximo de mandalas misteriosos por libro: uno por figura distinta. */
export const MYSTERY_MAX = MYSTERY_KEYS.length;

/**
 * Geometría de la rejilla (pura): anillos con sus celdas y si cada celda va marcada.
 * Devuelve { cx, cy, R, Rg, rCore, rings: [{ r0, r1, n, off, twist }], marked: Set("i:j"), coreMarked }
 */
export function mysteryGrid({ cx, cy, R, shape = "corazon", complexity = 130 }) {
  const test = (MYSTERY_SHAPES[shape] || MYSTERY_SHAPES.corazon).test;
  const cF = Math.max(0, Math.min(1, (complexity - 20) / 300));
  const Rg = R * 0.86;
  const rCore = Math.max(4, Rg * 0.07);
  const nR = 14 + Math.round(cF * 5); // mayor nitidez para que las siluetas kawaii se reconozcan mejor
  const t = Math.max(0.2, (Rg - rCore) / nR); // nunca ≤ 0: el bucle de sectores no terminaría
  const S = Rg * 0.74; // la figura ocupa ~74 % del disco: más grande y nítida sin saturar la rejilla
  const inside = (r, a) => test((r * Math.cos(a)) / S, -(r * Math.sin(a)) / S);
  const rings = [];
  const marked = new Set();
  for (let i = 0; i < nR; i++) {
    const r0 = rCore + i * t, r1 = r0 + t, rm = (r0 + r1) / 2;
    let n = 8;
    while ((TAU * rm) / n > t * 1.45) n *= 2;
    const step = TAU / n;
    const off = -Math.PI / 2 + (i % 2 ? step / 2 : 0);
    const twist = (i % 2 ? 1 : -1) * step * 0.22;
    rings.push({ r0, r1, n, off, twist });
    for (let j = 0; j < n; j++) if (inside(rm, off + (j + 0.5) * step + twist / 2)) marked.add(`${i}:${j}`);
  }
  return { cx, cy, R, Rg, rCore, t, rings, marked, coreMarked: inside(0, 0) };
}

/** Página completa del mandala misterioso. opts.reveal = true rellena la solución. */
export function generateMysteryMandala(doc, opts) {
  const {
    seed = 1, shape = "corazon", stroke = "#000", strokeWidthMm = 0.55, complexity = 130,
    pageBorder = true, reveal = false, instructions = true,
  } = opts;
  const page = doc.page;
  const m = Number.isFinite(page.marginMm) ? page.marginMm : 10;
  const rng = mulberry32(((seed >>> 0) ^ 0x3157E41) >>> 0);
  const mainW = Math.max(0.7, strokeWidthMm);
  const detailW = Math.max(0.5, strokeWidthMm * 0.65);
  const bottomText = instructions ? 9 : 0;
  const cx = opts.center?.x ?? page.wMm / 2;
  const cy = opts.center?.y ?? (page.hMm - bottomText) / 2;
  const R = opts.radius ?? Math.min(page.wMm - 2 * m - 12, page.hMm - 2 * m - 12 - 2 * bottomText) / 2;
  const g = mysteryGrid({ cx, cy, R, shape, complexity });
  const out = [];
  const emit = (pb, w, fill = "none", st = stroke) => { const p = pb.toPath({ stroke: st, strokeWidthMm: w, fill }); if (p) out.push(p); };
  const P = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

  if (pageBorder && !opts.radius) {
    const h = mainW / 2; // borde exterior del trazo justo en el margen
    const pb = new PathBuilder(), x0 = m + h, y0 = m + h, x1 = page.wMm - m - h, y1 = page.hMm - m - h, rc = 4;
    pb.moveTo(x0 + rc, y0).lineTo(x1 - rc, y0).quadTo(x1, y0, x1, y0 + rc).lineTo(x1, y1 - rc).quadTo(x1, y1, x1 - rc, y1)
      .lineTo(x0 + rc, y1).quadTo(x0, y1, x0, y1 - rc).lineTo(x0, y0 + rc).quadTo(x0, y0, x0 + rc, y0).close();
    emit(pb, mainW);
  }

  // ---------- Corona de pétalos (decorativa, sin puntos) ----------
  const nPet = [16, 24][Math.floor(rng() * 2)];
  const back = new PathBuilder(), front = new PathBuilder();
  const petal = (pb, r0, r1, a, w) => {
    const h = r1 - r0;
    pb.moveTo(...P(r0, a - w));
    pb.cubicTo(...P(r0 + h * 0.45, a - w * 1.1), ...P(r1, a - w * 0.85), ...P(r1, a));
    pb.cubicTo(...P(r1, a + w * 0.85), ...P(r0 + h * 0.45, a + w * 1.1), ...P(r0, a + w));
    pb.close();
  };
  const ps = TAU / nPet;
  for (let i = 0; i < nPet; i++) {
    const a = -Math.PI / 2 + i * ps;
    petal(back, g.Rg * 0.97, R, a + ps / 2, ps * 0.48);
    petal(front, g.Rg * 0.97, R * 0.95 - (R - g.Rg) * 0.2, a, ps * 0.5);
  }
  emit(back, mainW, "#fff"); emit(front, mainW, "#fff");
  const disc = new PathBuilder(); circle(disc, cx, cy, g.Rg); emit(disc, mainW, "#fff");

  // ---------- Solución: celdas marcadas rellenas ----------
  const edge = (pb, r0, a0, r1, a1, first) => {
    // Lado «radial» con giro: curva suave en coordenadas polares
    const pts = [1, 2, 3].map(k => P(r0 + ((r1 - r0) * k) / 3, a0 + ((a1 - a0) * k) / 3));
    if (first) pb.moveTo(...P(r0, a0));
    pb.cubicTo(...pts[0], ...pts[1], ...pts[2]);
  };
  const arc = (pb, r, a0, a1) => {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 6)));
    for (let k = 0; k < n; k++) {
      const s0 = a0 + ((a1 - a0) * k) / n, s1 = a0 + ((a1 - a0) * (k + 1)) / n;
      const h = (4 / 3) * Math.tan((s1 - s0) / 4) * r;
      pb.cubicTo(cx + r * Math.cos(s0) - h * Math.sin(s0), cy + r * Math.sin(s0) + h * Math.cos(s0),
        cx + r * Math.cos(s1) + h * Math.sin(s1), cy + r * Math.sin(s1) - h * Math.cos(s1),
        ...P(r, s1));
    }
  };
  if (reveal) {
    const fill = new PathBuilder();
    g.rings.forEach((ring, i) => {
      const step = TAU / ring.n;
      for (let j = 0; j < ring.n; j++) {
        if (!g.marked.has(`${i}:${j}`)) continue;
        const a = ring.off + j * step;
        edge(fill, ring.r0, a, ring.r1, a + ring.twist, true);
        arc(fill, ring.r1, a + ring.twist, a + step + ring.twist);
        // Vuelta por el otro lado radial, de afuera hacia adentro
        const pts = [2, 1, 0].map(k => P(ring.r0 + ((ring.r1 - ring.r0) * k) / 3, a + step + (ring.twist * k) / 3));
        fill.cubicTo(...pts[0], ...pts[1], ...pts[2]);
        arc(fill, ring.r0, a + step, a);
        fill.close();
      }
    });
    if (g.coreMarked) circle(fill, cx, cy, g.rCore);
    // El contorno del mismo gris cierra las rendijas entre celdas vecinas
    emit(fill, 0.2, "#4a4a4a", "#4a4a4a");
  }

  // ---------- Rejilla ----------
  const rings = new PathBuilder(), radial = new PathBuilder();
  // En la solución no se traza la rejilla: a tamaño miniatura las líneas ahogaban la figura
  if (!reveal) circle(rings, cx, cy, g.rCore);
  if (!reveal) g.rings.forEach((ring) => {
    circle(rings, cx, cy, ring.r1);
    const step = TAU / ring.n;
    for (let j = 0; j < ring.n; j++) { const a = ring.off + j * step; edge(radial, ring.r0, a, ring.r1, a + ring.twist, true); }
  });
  emit(radial, detailW); emit(rings, detailW);
  const rim = new PathBuilder(); circle(rim, cx, cy, g.Rg); emit(rim, mainW);

  // ---------- Marcas ----------
  // Punto = color oscuro (la figura); raya corta = color claro (el fondo). Todas las
  // celdas llevan marca: si sólo las de la figura la tuvieran, la silueta se vería
  // antes de colorear y se perdería la sorpresa.
  if (!reveal) {
    const dots = new PathBuilder(), dashes = new PathBuilder();
    const dr = Math.max(0.55, Math.min(0.75, g.t * 0.16));
    const dl = dr * 1.3;
    const mark = (r, a, dark) => {
      if (dark) { circle(dots, ...P(r, a), dr); return; }
      // Raya tangencial: no se confunde con los lados radiales de la celda
      const [x, y] = P(r, a), ux = -Math.sin(a), uy = Math.cos(a);
      dashes.moveTo(x - ux * dl, y - uy * dl).lineTo(x + ux * dl, y + uy * dl);
    };
    g.rings.forEach((ring, i) => {
      const step = TAU / ring.n, rm = (ring.r0 + ring.r1) / 2;
      for (let j = 0; j < ring.n; j++) mark(rm, ring.off + (j + 0.5) * step + ring.twist / 2, g.marked.has(`${i}:${j}`));
    });
    mark(0, 0, g.coreMarked);
    emit(dashes, 0.35);
    emit(dots, 0.2, stroke);
  }

  if (instructions && !opts.radius) {
    // Cortada al ancho útil: en una línea no cabía en 6×9; si ocupa dos, sube la primera
    const lines = wrapLines(pageTexts(opts.lang, opts.texts).mysteryHint, page.wMm - 2 * m - 10, 3.4);
    lines.forEach((l, i) => out.push(svgText(page.wMm / 2, page.hMm - m - 5 - (lines.length - 1 - i) * 4.4, l, { size: 3.4, italic: true })));
  }
  doc.body.push(...out);
  if (doc.meta) doc.meta.mystery = { shape, marked: g.marked.size + (g.coreMarked ? 1 : 0) };
  return doc;
}

/**
 * Página de soluciones: miniaturas resueltas de cada mandala misterioso del libro.
 * entries: [{ label, shape, seed, complexity }]
 */
export function generateMysterySolutions(doc, { entries = [], stroke = "#000", lang = "es", texts = null } = {}) {
  const page = doc.page;
  const m = Number.isFinite(page.marginMm) ? page.marginMm : 10;
  const heading = pageTexts(lang, texts).solutionsTitle;
  doc.body.push(svgText(page.wMm / 2, m + 12, heading, { size: fitSize(heading, page.wMm - 2 * m, 6), weight: "bold" }));
  if (!entries.length) return doc;
  const cols = entries.length <= 2 ? entries.length : entries.length <= 6 ? 2 : 3;
  const rows = Math.ceil(entries.length / cols);
  const top = m + 20, aw = page.wMm - 2 * m, ah = page.hMm - top - m;
  const cw = aw / cols, ch = ah / rows;
  const r = Math.min(cw, ch - 9) / 2 - 3;
  entries.forEach((e, k) => {
    const x = m + cw * (k % cols + 0.5), y = top + ch * Math.floor(k / cols) + (ch - 9) / 2;
    const sub = { page, seed: e.seed, meta: {}, defs: doc.defs, body: [] };
    generateMysteryMandala(sub, { seed: e.seed, shape: e.shape, complexity: e.complexity, center: { x, y }, radius: r,
      strokeWidthMm: 0.32, reveal: true, pageBorder: false, instructions: false, stroke });
    doc.body.push(...sub.body);
    doc.body.push(svgText(x, y + r + 7, e.label, { size: 3.6 }));
  });
  return doc;
}

function circle(pb, x, y, r) {
  const n = 8, k = (4 / 3) * Math.tan(Math.PI / (2 * n)) * r;
  pb.moveTo(x + r, y);
  for (let i = 0; i < n; i++) {
    const a0 = (i * TAU) / n, a1 = ((i + 1) * TAU) / n;
    pb.cubicTo(
      x + r * Math.cos(a0) - k * Math.sin(a0), y + r * Math.sin(a0) + k * Math.cos(a0),
      x + r * Math.cos(a1) + k * Math.sin(a1), y + r * Math.sin(a1) - k * Math.cos(a1),
      x + r * Math.cos(a1), y + r * Math.sin(a1));
  }
  pb.close();
}
