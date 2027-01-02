// js/generators/mandalaRadial.js
// Motor "Radial": una flor. Filas de pétalos largos que nacen en el centro y se tapan unas a otras,
// sin los anillos concéntricos del motor clásico.
//  - Pintor de afuera hacia adentro con relleno blanco: ninguna línea cruza a otra.
//  - Todos los pétalos de una fila son el mismo contorno girado: simetría exacta.
//  - El detalle interior se calcula sobre el ancho real del pétalo y sólo se dibuja si queda una
//    celda que se pueda colorear.
//  - «Simetría» desactivada: los pétalos giran en remolino (se conserva la rotación, no el espejo).
import { mulberry32 } from "../core/prng.js";
import { PathBuilder, coloringMinCell } from "../core/pathBuilder.js";
import { clamp, lerp, trochoidTurns, harmonicTrochoid } from "../core/geometry.js";
import { polarKit, TAU } from "./styles/common.js";
import { pageFrame } from "./recinto.js";
import { drawCore } from "./mandalaClassic.js";

const MIN_LINE_MM = 0.55;

// Perfil de un pétalo: u^a·(1−u)^b (u = 0 base, 1 punta). b alto afila la punta; b bajo la redondea.
// kite: rombo de lados rectos. decor: adornos que le sientan bien, por orden de sorteo.
const FLOWERS = {
  loto:     { weight: 3,   a: 0.7, b: [1.15, 0.7], decor: ["eco", "gota", "escamas"] },
  dalia:    { weight: 2,   a: 0.8, b: [0.6, 0.34], decor: ["eco", "gota", "perlas"] },
  hojas:    { weight: 2,   a: 0.7, b: [1.0, 0.75], decor: ["nervios", "nervios", "eco"] },
  estrella: { weight: 1.5, kite: 0.62, decor: ["eco", "eco", "nervios"] },
  sol:      { weight: 1.5, a: 0.6, b: [1.7, 1.15], alternate: 0.8, decor: ["eco", "gota"] },
  encaje:   { weight: 1.5, a: 0.9, b: [0.45, 0.28], decor: ["escamas", "perlas", "eco"], pearls: true },
};

// Cada estilo del libro tiene su propia familia de flores, adorno, núcleo y crecimiento.
// Así el motor radial deja de dibujar la misma flor sin importar el estilo elegido.
const STYLE_RADIAL = {
  sashiko:   { flowers: ["encaje", "dalia"],        decor: ["escamas", "perlas"],      core: "flor_radiante",      grow: 1.0,  beads: true,  coreScale: 0.19 },
  floral:    { flowers: ["loto", "hojas", "dalia"], decor: ["nervios", "gota", "eco"], core: "flor_radiante",      grow: 1.12, beads: true,  coreScale: 0.16 },
  geometric: { flowers: ["estrella"],               decor: ["eco", "nervios"],         core: "estrella_compuesta", grow: 1.0,  beads: false, coreScale: 0.24 },
  islamico:  { flowers: ["estrella", "loto"],       decor: ["escamas", "eco"],         core: "estrella_compuesta", grow: 1.16, beads: true,  coreScale: 0.24 },
  azteca:    { flowers: ["sol"],                    decor: ["escamas", "nervios"],     core: "estrella_compuesta", grow: 1.24, beads: false, coreScale: 0.19 },
  yantra:    { flowers: ["loto", "estrella"],       decor: ["eco", "gota"],            core: "estrella_compuesta", grow: 1.04, beads: false, coreScale: 0.25 },
  boho:      { flowers: ["hojas", "loto"],          decor: ["gota", "nervios"],      core: "flor_radiante",      grow: 1.1,  beads: true,  coreScale: 0.19 },
  celtico:   { flowers: ["encaje", "hojas"],        decor: ["escamas", "perlas", "eco"], core: "flor_radiante",    grow: 1.14, beads: true,  coreScale: 0.21 },
};

export function generateMandalaRadial(doc, opts) {
  const {
    seed = 1, petals = 12, stroke = "#000", strokeWidthMm = 0.6, complexity = 120, organicLevel = 0.25,
    styleMode = "floral",
    includeFrames = true, pageBorder = true, kaleidoscope = true, textures = true,
    outlineMode = false, detailSimplification = 0.5, spacing = 0.3,
    spiroEnabled = false, spiroR = 60, spiror = 25, spiroDistance = 14, spiroResolution = 500, spiroMode = "hypo",
  } = opts;
  const page = doc.page;
  const marginMm = Number.isFinite(page.marginMm) ? page.marginMm : 10;
  const { x: cx, y: cy } = opts.center ?? opts.centerMm ?? { x: page.wMm / 2, y: page.hMm / 2 };
  const R = opts.radius ?? opts.radiusMm ?? Math.min(page.wMm, page.hMm) / 2 - marginMm - (pageBorder ? 6 : 2);
  const styleCfg = STYLE_RADIAL[styleMode] ?? null;
  const rng = mulberry32((seed >>> 0) ^ 0x7261 ^ (styleCfg ? styleMode.charCodeAt(0) * 97 : 0));
  const N = clamp(Math.round(petals), 3, 48);
  const cF = clamp((complexity - 20) / 300, 0, 1);
  const k = R / 90; // tamaño respecto a una página completa (collage y portadillas son menores)

  const mainW = Math.max(0.85, strokeWidthMm);
  // En niveles imprimibles (≥ 0,7 mm), el detalle conserva jerarquía visual sin bajar del umbral
  // de imprenta que se pierde o sale gris en papel de KDP.
  const detailW = Math.max(strokeWidthMm >= 0.7 ? 0.7 : MIN_LINE_MM, strokeWidthMm * 0.74);
  const minCell = Math.max(coloringMinCell(opts), 3.5);
  const detail = !outlineMode && detailSimplification < 0.85;
  const rich = detail && detailSimplification <= 0.45;
  const expert = detail && detailSimplification <= 0.3; // más filas y pétalos trabajados hasta su base visible

  const kit = polarKit(cx, cy), { circle } = kit;
  const twist = kaleidoscope ? 0 : (rng() < 0.5 ? -1 : 1) * 0.55;
  const P = (r, a) => kit.P(r, a + twist * (r / R));
  const out = [];
  const emit = (pb, w, fill = "none") => { const p = pb.toPath({ stroke, strokeWidthMm: w, fill }); if (p) out.push(p); };
  const line = (pts, pb, close = false) => { pts.forEach((p, i) => (i ? pb.lineTo(...p) : pb.moveTo(...p))); if (close) pb.close(); };
  const disc = (r, w = mainW) => { const pb = new PathBuilder(); circle(pb, cx, cy, r); emit(pb, w, "#fff"); };

  if (pageBorder) out.push(...pageFrame(page, marginMm + mainW / 2, { mainW, detailW, includeFrames, stroke }));

  // ---------- Aro exterior («marcos interiores») ----------
  let rTop = R - mainW / 2;
  if (includeFrames) {
    const h = Math.max(5.2, 6.0 * k);
    disc(rTop);
    disc(rTop - h);
    if (!styleCfg || styleCfg.beads) {
      const beads = new PathBuilder({ minClosedArea: minCell });
      const rad = Math.max(1.2, h / 2 - 1.1), rm = rTop - h / 2;
      const n = N * Math.max(1, Math.floor((TAU * rm) / (rad * 2 + 2.2) / N));
      for (let i = 0; i < n; i++) circle(beads, ...P(rm, -Math.PI / 2 + ((i + 0.5) * TAU) / n - twist * (rm / R)), rad);
      emit(beads, detailW);
    } else {
      // Aro doble geométrico para estilos sin perlas
      disc(rTop - h * 0.5, detailW);
    }
    rTop -= h;
  }

  // ---------- Filas de pétalos ----------
  const pool = styleCfg ? styleCfg.flowers : Object.keys(FLOWERS);
  let t = rng() * pool.reduce((s, x) => s + FLOWERS[x].weight, 0);
  const flower = FLOWERS[pool.find(x => (t -= FLOWERS[x].weight) <= 0) ?? pool[0] ?? "loto"];
  const decorPool = styleCfg ? styleCfg.decor : flower.decor;
  const org = clamp(organicLevel, 0, 1);
  const tipB = flower.b ? lerp(flower.b[0], flower.b[1], org) : 0;
  const rCore = Math.max(R * (spiroEnabled ? 0.44 : (styleCfg?.coreScale ?? 0.16)), 7);
  const gapMin = lerp(outlineMode ? 18 : 16, outlineMode ? 12 : 9.0, cF) * Math.max(0.65, k) * lerp(0.9, 1.3, clamp(spacing, 0, 1)) * (expert ? 0.95 : 1); // más aire = menos filas
  const rows = clamp(Math.round((rTop - rCore) / gapMin), 1, 8);
  const grow = styleCfg ? styleCfg.grow : (rng() < 0.5 ? 1 : 1.12); // filas iguales, o más anchas hacia fuera
  const w = Array.from({ length: rows }, (_, i) => grow ** i), sum = w.reduce((a, b) => a + b, 0);
  const tips = []; // radio de la punta de cada fila, de dentro afuera
  w.reduce((r, x) => { const q = r + ((rTop - rCore) * x) / sum; tips.push(q); return q; }, rCore);

  const profile = (u) => (flower.kite ? Math.min(u / flower.kite, (1 - u) / (1 - flower.kite)) : u ** flower.a * (1 - u) ** tipB);
  // En experto las costillas y escamas empiezan un tramo más abajo; en los rayos del sol no caben
  const first = expert && flower !== FLOWERS.sol ? -1 : 0;
  const uPeak = flower.kite ?? flower.a / (flower.a + tipB), peak = profile(uPeak);
  const counts = [0.5, 1, 2, 3].map(f => N * f).filter(n => Number.isInteger(n) && (n >= 5 || n === N));
  let prevN = 0, shift = false;

  for (let i = rows - 1; i >= 0; i--) {
    const rTip = tips[i], rIn = i ? tips[i - 1] : rCore, gap = rTip - rIn;
    // Pétalos por fila: el conteo armónico cuyo ancho visible se acerca más al alto visible
    const width = (n) => (TAU * (rIn + gap * 0.3)) / n;
    const n = counts.reduce((b, x) => (Math.abs(Math.log(width(x) / clamp(gap * 1.25, 8 * Math.max(0.7, k), 26))) < Math.abs(Math.log(width(b) / clamp(gap * 1.25, 8 * Math.max(0.7, k), 26))) ? x : b));
    // Cada fila asoma por los huecos de la anterior
    shift = n === prevN ? !shift : false;
    prevN = n;
    const step = TAU / n, off = -Math.PI / 2 + (shift ? step / 2 : 0);
    const base = Math.max(rCore * 0.8, rTip - Math.max(gap * 2.6, 24 * k));
    // Semiancho en radianes a un radio dado. De su punto más ancho hacia dentro, cada pétalo comparte
    // pared con el vecino: separados, dejaban entre ambos una rendija que no se puede colorear.
    const maxHalf = step / 2;
    const halfAt = (r, tip = rTip) => {
      const u = clamp((r - base) / (tip - base), 0, 1);
      return u <= uPeak ? maxHalf : Math.min(maxHalf, (profile(u) / peak) * maxHalf);
    };
    const outline = (pb, a, r0, r1, scale, tip = rTip) => {
      const S = 26, L = [], Rr = [];
      for (let s = 0; s <= S; s++) {
        // Más puntos cerca de la punta, que es donde se curva
        const r = r0 + (r1 - r0) * Math.sin((s / S) * (Math.PI / 2));
        const h = scale * halfAt(base + ((r - r0) / (r1 - r0)) * (tip - base), tip);
        L.push(P(r, a - h)); Rr.push(P(r, a + h));
      }
      line([...L, ...Rr.reverse()], pb, true);
    };

    // Eco del pétalo a `inset` mm de su borde. Devuelve el radio de su punta (pb null: sólo mide).
    // La punta se busca con el contorno paralelo (en un pétalo afilado queda muy por debajo) y el
    // perfil se estira hasta ella, para que conserve la forma del pétalo.
    const echo = (pb, a, r0, tip, inset) => {
      let top = tip - inset;
      while (top > r0 && halfAt(top, tip) * top < inset) top -= 0.25;
      if (pb && top > r0) {
        const mid = rIn + (top - rIn) * 0.3;
        outline(pb, a, r0, top, Math.max(0.1, 1 - inset / (halfAt(mid, tip) * mid)), tip);
      }
      return top;
    };

    const pet = new PathBuilder(), fine = new PathBuilder({ minClosedArea: minCell }), open = new PathBuilder();
    const drawn = decorPool[Math.floor(rng() * decorPool.length)];
    const decor = textures ? drawn : "eco"; // sin texturas: sólo el contorno interior
    const short = flower.alternate && n % 2 === 0 && i === rows - 1;
    for (let j = 0; j < n; j++) {
      const a = off + j * step, tip = short && j % 2 ? rIn + gap * flower.alternate : rTip;
      outline(pet, a, base, tip, 1, tip);
      const arc = 2 * maxHalf * (rIn + gap * 0.3); // ancho visible en mm
      if (!detail || arc < 7.5 || gap < 7.5) continue;
      const g = tip - rIn;
      if (decor === "eco" || decor === "gota") {
        const inset = Math.max(2.1, Math.min(g, arc) * 0.18);
        // Sin sitio para el eco no se dibuja nada: quedaría pegado al borde
        const top = echo(null, a, base, tip, inset);
        if (top - rIn < 6 || halfAt(rIn + (top - rIn) * 0.25, tip) * rIn - inset < 1.9) continue;
        echo(fine, a, base, tip, inset);
        // Segundo eco: en experto, siempre que quede una celda ancha dentro
        const wide = halfAt(rIn + g * 0.3, tip) * (rIn + g * 0.3) - inset * 2.2;
        if (rich && decor === "eco" && (expert ? wide > 2 && top - rIn > 7 : arc > 15 && g > 14)) echo(fine, a, base, tip, inset * 2.2);
        // Gota dentro del eco, con aire a los lados
        const rd = rIn + (top - rIn) * 0.35;
        const rad = Math.min((halfAt(rd, tip) * rd - inset) * 0.52, (top - rIn) * 0.15);
        if (decor === "gota" && Math.PI * rad * rad >= minCell) circle(fine, ...P(rd, a), rad);
      } else if (decor === "nervios") {
        // Nervio central y costillas que llegan al borde: cada tramo es una celda cerrada
        // En experto el nervio nace en la base, bajo la fila de dentro: si no, empezaba en el aire
        const r0 = expert ? base : rIn - g * 0.35, end = tip - Math.max(2.5, g * 0.15);
        line([P(r0, a), P((r0 + end) / 2, a), P(tip, a)], open);
        const ribs = clamp(Math.floor((end - rIn) / (expert ? 6.2 : rich ? 5.2 : 6.8)), 1, 5);
        for (let q = first; q < ribs; q++) {
          const r = rIn + ((end - rIn) * q) / ribs, up = Math.min(tip - 1.5, r + (end - rIn) / ribs * 0.72), h = halfAt(up, tip);
          if (h * up < (expert ? 3.8 : 3.0)) continue;
          for (const s of [-1, 1]) line([P(r, a), P(r + (up - r) * 0.35, a + s * h * 0.5), P(up, a + s * h)], open);
        }
      } else if (decor === "escamas") {
        // Arcos de borde a borde
        const m = clamp(Math.floor(g / (expert ? 6.2 : rich ? 5.2 : 6.6)), 1, 4);
        for (let q = first; q < m; q++) {
          const r = rIn + (g * (q + 0.35)) / (m + 0.35), h = halfAt(r, tip), bulge = Math.min(g / m * 0.42, h * r * 0.55);
          if (h * r < (expert ? 3.6 : 2.6) || r + bulge > tip - 2.0) continue;
          line(Array.from({ length: 13 }, (_, s) => { const v = s / 6 - 1; return P(r + bulge * (1 - v * v), a + v * h); }), open);
        }
      } else {
        // Perlas en fila, cada vez menores hacia la punta
        let r = rIn + g * 0.12;
        for (let q = 0; q < 4; q++) {
          const rad = Math.min(g * 0.15, halfAt(r + g * 0.12, tip) * r * 0.42) * (1 - q * 0.12);
          if (Math.PI * rad * rad < minCell || r + 2 * rad > tip - 2.0) break;
          circle(fine, ...P(r + rad, a), rad);
          r += 2 * rad + 1.8;
        }
      }
    }
    // Perlas entre las puntas de la fila exterior
    if (flower.pearls && i === rows - 1 && !outlineMode) {
      const rad = Math.min(2.6 * k, (TAU * rTip) / n * 0.12), rp = rTip - rad - (includeFrames ? 1.5 : 0.4);
      if (Math.PI * rad * rad >= minCell) for (let j = 0; j < n; j++) circle(fine, ...P(rp, off + (j + 0.5) * step), rad);
    }
    emit(pet, lerp(mainW * 0.98, mainW * 1.12, rTip / R), "#fff");
    emit(fine, detailW);
    emit(open, detailW);
  }

  // ---------- Centro ----------
  disc(rCore);
  if (!spiroEnabled) {
    const variant = styleCfg?.core ?? (flower.kite ? "estrella_compuesta" : "flor_radiante");
    out.push(...drawCore(cx, cy, rCore * 0.96, Math.max(4, N), rng, { coreVariant: variant, detail, richDetail: rich, textures: false, mainW, detailW, vestW: detailW, minCell, stroke }));
  } else {
    // Espirógrafo: en su propio medallón, sin nada debajo. Lóbulos múltiplo de los pétalos y
    // alineados con ellos; periodo exacto, para no trazar dos veces la misma línea.
    const h = harmonicTrochoid(N, spiroR, spiror), d = (spiroDistance * h.r) / spiror, epi = spiroMode === "epi";
    const reach = (epi ? spiroR + h.r : Math.abs(spiroR - h.r)) + d, fit = (rCore - Math.max(2, mainW * 2)) / reach;
    const pb = new PathBuilder();
    addTrochoid(pb, cx, cy, spiroR * fit, h.r * fit, d * fit, spiroResolution, epi, -Math.PI / 2 - (epi ? Math.PI / h.lobes : 0));
    emit(pb, detailW);
  }

  doc.body.push(...out);
  return doc;
}

/** Hipotrocoide o epitrocoide de una sola pasada, muestreado para que la cuerda no se separe más de 0,04 mm. */
function addTrochoid(pb, cx, cy, R, r, d, minSteps, epi, rot) {
  const span = TAU * trochoidTurns(R, r), c = epi ? R + r : R - r, k = c / r;
  const h = Math.sqrt((8 * 0.04) / Math.max(Math.abs(c) + Math.abs(d) * k * k, 1e-6));
  const steps = Math.min(40000, Math.max(minSteps, Math.ceil(span / h)));
  const cosR = Math.cos(rot), sinR = Math.sin(rot);
  for (let i = 0; i <= steps; i++) {
    const t = (i * span) / steps;
    const x = c * Math.cos(t) + (epi ? -d : d) * Math.cos(k * t), y = c * Math.sin(t) - d * Math.sin(k * t);
    const X = cx + x * cosR - y * sinR, Y = cy + x * sinR + y * cosR;
    if (i) pb.lineTo(X, Y); else pb.moveTo(X, Y);
  }
}
