// js/generators/mandalaClassic.js
// Motor "Clásico": la gramática de los mandalas que se venden en libros para colorear.
//  - Bandas concéntricas; cada banda se llena por completo con UN motivo repetido.
//  - Conteos armónicos del número base de pétalos (N/2, N, 2N, 3N, 4N): simetría exacta.
//  - Pintor de afuera hacia adentro con relleno blanco: los pétalos de cada banda nacen
//    "detrás" de la banda interior y las capas se ocultan entre sí, sin cruces de línea.
//  - Celdas cerradas de tamaño coloreable; los detalles finos respetan minCellArea.
//  - Tres niveles de trazo: contorno (grueso), detalle (medio), vestido (fino: nervios, punteados).
//  - Detalle "premium": stippling, nervaduras-cápsula, pétalo-dentro-pétalo, doble contorno en siluetas.
import { mulberry32 } from "../core/prng.js";
import { PathBuilder, coloringCullArea, coloringMinCell } from "../core/pathBuilder.js";
import { wantsComposition, composePage } from "./pageComposer.js";
import { drawMedallionWeb } from "./figureFill.js";
import { fitBandCount } from "../core/bandMetrics.js";
import { polarKit, echoPaths, echoGuard } from "./styles/common.js";
import { pageFrame, RECINTO_DOOR, RECINTO_GAP } from "./recinto.js";
import { grammarOf } from "./styles/index.js";

const TAU = Math.PI * 2;
const MIN_LINE_MM = 0.55; // por debajo, la imprenta lo reproduce gris o lo pierde

// Proporción ancho-de-celda / alto-de-banda que mejor luce cada motivo
const ASPECT = { petal: 0.75, round: 0.85, lotus: 0.8, leaf: 0.6, scallop: 1.5, heart: 1.0, beads: 1.0, triangle: 0.9, diamond: 1.2, ogee: 0.8, chevron: 1.4, voluta: 0.7, antemia: 0.9, roseta: 1.0, flame: 0.65 };

/** Motivos de banda que el motor sabe dibujar (los que una gramática puede nombrar). */
// Motivos orgánicos compartidos (nivel experto): gota con rizo, pluma, abanico y voluta. Son las
// formas que dominan las referencias de libro intrincado; se piden por peso en el nivel experto.
const ORGANIC = { gota: 1.2, pluma: 1.0, abanico: 1.0, rizo: 0.8 };
const ORGANIC_ASPECT = { gota: 0.9, pluma: 0.7, abanico: 1.1, rizo: 0.85 };
Object.assign(ASPECT, ORGANIC_ASPECT);
export const KNOWN_MOTIFS = Object.keys(ASPECT);
const MOTIFS_OK = (m) => Object.prototype.hasOwnProperty.call(ASPECT, m);

// Perfiles de estructura: cuánto pesa cada parte del disco.
export const STRUCTURES = {
  corona:     { sil: 2.4, hero: 1.6, core: null },
  equilibrio: { sil: 1.35, hero: 1.15, core: null },
  nucleo:     { sil: 1.7, hero: 1.0, core: 0.3, dropBand: true },
  heroe:      { sil: 1.2, hero: 2.8, core: null },
  aurea:      { sil: 1.618, hero: 1.0, core: null, golden: true }, // proporción áurea
  doble:      { sil: 1.8, hero: 1.4, core: 0.25, doubleRing: true }, // anillo doble decorado
};

// ---------- Variantes de núcleo ----------
// Las variantes de cada estilo viven en su gramática (styles/*.js); drawCore las dibuja.

export function generateMandalaClassic(doc, opts) {
  if (wantsComposition(opts)) return composePage(doc, opts, generateMandalaClassic);
  const {
    seed = 1,
    petals = 12,
    stroke = "#000",
    strokeWidthMm = 0.55,
    complexity = 130,
    styleMode = "floral",
    includeFrames = true,
    pageBorder = true,
    textures = true,
    outlineMode = false,
    detailSimplification = 0.5,
    spacing = 0.3,
  } = opts;

  const page = doc?.page ?? { wMm: 210, hMm: 297, marginMm: 10 };
  const marginMm = Number.isFinite(page.marginMm) ? page.marginMm : 10;
  const cx = opts.center?.x ?? opts.centerMm?.x ?? page.wMm / 2;
  const cy = opts.center?.y ?? opts.centerMm?.y ?? page.hMm / 2;
  const R = opts.radius ?? opts.radiusMm ?? (Math.min(page.wMm, page.hMm) / 2 - marginMm
    - (!pageBorder ? 2 : grammarOf(styleMode).recinto ? RECINTO_DOOR + (includeFrames ? RECINTO_GAP : 0) + 2.5 : 6)); // las puertas del recinto entran en la hoja

  const rng = mulberry32(seed >>> 0);
  const N = Math.max(4, Math.min(32, Math.round(petals)));
  const cF = Math.max(0, Math.min(1, (complexity - 20) / 300));
  const detail = !outlineMode && detailSimplification < 0.85;
  const richDetail = detail && cF > 0.35 && detailSimplification < 0.6;

  // Tres niveles de trazo más marcados: el contorno destaca, el detalle es sutil, el vestido es fino
  const mainW = Math.max(0.8, strokeWidthMm);
  const detailW = Math.max(MIN_LINE_MM, strokeWidthMm * 0.55);
  const vestW = Math.max(0.5, strokeWidthMm * 0.45);
  // Jerarquía de trazo por nivel: bandas exteriores más gruesas, interiores más finas.
  // Esto da profundidad y guía el ojo hacia el centro. El factor varía de 0.9 (interior) a 1.15 (exterior).
  // Se respetan los mínimos para no caer en "trazos finos" (< 0.5 mm) que se pierden al imprimir.
  const bandScale = (b) => 0.9 + 0.25 * (b.k / Math.max(1, B - 1));
  const mainWFor = (b) => Math.max(0.8, mainW * bandScale(b));
  const detailWFor = (b) => Math.max(MIN_LINE_MM, detailW * bandScale(b));
  const vestWFor = (b) => Math.max(0.5, vestW * bandScale(b));
  const cull = coloringCullArea(opts);
  // Los detalles interiores (pétalo dentro de pétalo, brillos, nervios cerrados) respetan la
  // celda mínima del nivel: antes sólo se aplicaba una fracción (1 mm² con «Adulto», que
  // promete 5 mm²) y quedaban celdas que no se pueden colorear con lápiz
  const minCell = Math.max(cull, coloringMinCell(opts), 2.5 * (R / 90) ** 2, 2);

  const { P, circle, C, M, L, petalShape, heartShape, ogeeShape } = polarKit(cx, cy);
  const out = [];
  // Ecos (contornos interiores de las celdas grandes): sólo en el nivel experto (simplificación
  // de detalle ≤ 0,3) y mientras se dibuja el motivo de una banda. Con simplificación ≤ 0,45
  // (nivel intermedio) sólo un eco en las celdas muy grandes.
  const echoScales = detailSimplification <= 0.3 ? [0.68, 0.38] : detailSimplification <= 0.45 ? [0.62] : null;
  let echoing = false;
  // El detalle interior que se pisaría con un eco ya dibujado se omite: salían líneas casi
  // pegadas o cruzadas (corazón, ojiva, corola, arco…)
  const guard = echoScales ? echoGuard([cx, cy]) : null;
  const emit = (pb, w, fill = "none") => {
    let p = pb.toPath({ stroke, strokeWidthMm: w, fill });
    if (!p) return;
    if (echoing && guard) {
      if (fill === "#fff") guard.cover(pb.d);
      else {
        const kept = guard.filter(pb.d);
        if (!kept) return;
        p = p.replace(pb.d, kept);
      }
    }
    out.push(p);
    if (echoing && echoScales && fill === "#fff") {
      const d = echoPaths(pb.d, { scales: echoScales, minGap: 1.7, minArea: detailSimplification <= 0.3 ? 22 : 60, minCell: Math.max(minCell * 1.3, 6.5), centre: [cx, cy], keepOut: R * 0.12 });
      if (d) guard.add(d);
      if (d) out.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${Math.max(MIN_LINE_MM, Math.round(strokeWidthMm * 0.55 * 100) / 100)}" stroke-linecap="round" stroke-linejoin="round" />`);
    }
  };
  const mainPB = () => new PathBuilder();
  const detailPB = () => new PathBuilder({ minClosedArea: minCell });

  // ---------- Reparto de bandas ----------
  // Motor «Capas»: el grosor de cada anillo lo pone el usuario. layers = [{ id, w }] de dentro afuera
  const layers = opts.layers?.length ? opts.layers : null;
  const art = opts.centerArt && opts.centerArt.href ? opts.centerArt : null;
  const artFrac = art ? Math.max(0.25, Math.min(0.6, art.scale ?? 0.42)) : 0;
  let B = outlineMode ? 3 + Math.round(cF * 1.5 + rng() * 0.6) : 4 + Math.round(cF * 2.5 + rng() * 0.8);
  const ST = STRUCTURES[opts.structure] || STRUCTURES.corona;
  if (art) B = Math.max(3, B - Math.round(artFrac * 6));
  else if (ST.dropBand && !opts.minBands) B = Math.max(3, B - 1);
  if (opts.minBands) B = Math.max(B, opts.minBands);
  if (opts.maxBands) B = Math.max(2, Math.min(B, opts.maxBands));
  if (layers) B = layers.length;
  const rCoreBase = art ? R * artFrac : Math.max(R * (0.14 + rng() * 0.04), Math.min(R * 0.32, 5.5));
  const rCore = layers ? opts.coreRadius : !art && ST.core ? Math.max(rCoreBase, R * ST.core) : rCoreBase;
  
  // Reparto de bandas: proporción áurea o estándar
  const phi = 1.618033988749895;
  const weights = Array.from({ length: B }, (_, k) => {
    let w;
    if (layers) w = layers[k].w;
    else if (ST.golden) {
      // Crecimiento áureo suavizado: cada banda es √φ ≈ 1,27× la anterior. Con φ entero
      // (1,618×) la banda más interna de un disco de 6 bandas quedaba en un 4 % del radio:
      // celdas de 2–3 mm imposibles de colorear (media 58 frente a 68 del resto)
      w = Math.pow(phi, (k - B + 1) / 2);
    } else {
      w = 0.7 + rng() * 0.5;
      if (k === B - 1) w *= ST.sil;
      if (k === B - 2) w *= ST.hero;
      if (k === 0) w *= 0.8;
    }
    return w;
  });
  const beadSlots = new Set();
  if (!layers) for (let k = 1; k < B - 2; k++) if (!beadSlots.has(k - 1) && rng() < 0.22 + spacing * 0.2) { beadSlots.add(k); weights[k] *= 0.5; }
  const wSum = weights.reduce((a, b) => a + b, 0);
  const bands = [];
  let r = rCore;
  for (let k = 0; k < B; k++) {
    const h = (R - rCore) * weights[k] / wSum;
    bands.push({ r0: r, r1: r + h, k });
    r += h;
  }

  // ---------- Elección de motivos ----------
  const grammar = grammarOf(styleMode);
  const W = grammar.motifs;
  // Motivos exclusivos del estilo: { nombre: { aspect, minH, band, silhouette, draw(ctx, b) } }
  const EX = grammar.exclusive || {};
  const aspectOf = (m) => ASPECT[m] ?? EX[m]?.aspect ?? 1;
  const expert = detailSimplification <= 0.3;
  // Sólo nivel adulto (simplificación 0,6). En experto una banda lisa es una corona enorme que la
  // puntuación experta penaliza (página de prueba: 11 puntos), así que no se aplica allí.
  // Sin respiros en la secuencia que crece: una banda lisa no sirve de etapa y dejaba la primera
  // página con un disco diminuto
  const respiroOn = !layers && !outlineMode && !Number.isFinite(opts.growth) && detailSimplification >= 0.55 && detailSimplification <= 0.65;
  const pickMotif = (exclude, h = Infinity) => {
    // Las cuentas (beads) se colocan aparte; voluta, roseta y antemia no se sortean porque su
    // simetría local no coincide con la radial: por eso ninguna gramática les da peso.
    const keys = Object.keys(W).filter(m => m !== exclude && (expert || !ORGANIC[m])
      && !(EX[m] && (EX[m].band === false || h < (EX[m].minH ?? 0) || h > (EX[m].maxH ?? Infinity) || (outlineMode && EX[m].outline === false)))
      && !(outlineMode && (m === "chevron" || m === "flame")));
    let t = draw() * keys.reduce((s, m) => s + W[m], 0);
    for (const m of keys) { t -= W[m]; if (t <= 0) return m; }
    return keys[0];
  };
  // En «Capas» cada anillo sortea por su cuenta: mover un deslizador no cambia el dibujo de los demás
  let draw = rng;
  const harmonics = (outlineMode ? [0.5, 1, 2] : [0.5, 1, 2, 3, 4, 6]).map(f => N * f).filter(n => Number.isInteger(n) && n >= 4 && n <= 128);
  const setCount = (b) => {
    const rm = (b.r0 + b.r1) / 2;
    const minArc = Math.max(4.5 * (R / 90), 3.2);
    const ok = harmonics.filter(n => TAU * rm / n >= minArc);
    const pool = ok.length ? ok : [harmonics[0]];
    b.n = fitBandCount({ r0: b.r0, r1: b.r1, candidates: pool, aspect: aspectOf(b.motif), minArea: minCell });
    b.off = -Math.PI / 2 + ((b.k % 2) ? Math.PI / b.n : 0);
  };
  let prev = null;
  for (const b of bands) {
    const h = b.r1 - b.r0;
    if (layers) { draw = mulberry32(((seed >>> 0) + 0x9E3779B1 * layers[b.k].id) >>> 0); draw(); }
    if (b.k === B - 1) {
      const drawn = grammar.silhouettes[Math.floor(draw() * grammar.silhouettes.length)];
      // La silueta pedida (el plan del libro) vale si el motor la conoce y el estilo no la veta
      const asked = opts.silhouette && (MOTIFS_OK(opts.silhouette) || EX[opts.silhouette]?.silhouette) && !grammar.banned.includes(opts.silhouette);
      b.motif = asked ? opts.silhouette : drawn;
    }
    // Cuentas sólo en bandas de 5 mm o más: en una más estrecha cada cuenta quedaba por
    // debajo de 6 mm² y pegada a los anillos (26 % de las celdas de cuentas eran diminutas)
    else if ((layers ? h < 12 && prev !== "beads" && draw() < 0.3 && bands.filter(q => q.motif === "beads").length < 2 : beadSlots.has(b.k)) && h >= 5 && !grammar.banned.includes("beads")) b.motif = "beads";
    else b.motif = pickMotif(prev, h);
    prev = b.motif;
    setCount(b);
  }
  // Cuota de firma: toda página del estilo lleva al menos `quota` bandas con motivo exclusivo
  // (como mucho la mitad de las bandas, y la silueta cuenta). Mientras falte, la banda intermedia
  // más alta que lo admita cambia de motivo. Con quota 1 se comporta como antes.
  const signed = () => bands.filter(b => EX[b.motif]).length;
  const wantSigned = grammar.quota ? Math.min(grammar.quota, Math.max(1, Math.floor(B / 2))) : 0;
  for (let guard = 0; guard < 4 && signed() < wantSigned; guard++) {
    const fits = (b) => Object.keys(EX).filter(m => EX[m].band !== false && W[m] > 0 && !(outlineMode && EX[m].outline === false) && (b.r1 - b.r0) >= (EX[m].minH ?? 0) && (b.r1 - b.r0) <= (EX[m].maxH ?? Infinity)
      && m !== bands[b.k - 1]?.motif && m !== bands[b.k + 1]?.motif);
    const target = bands.filter(b => b.k < B - 1 && !EX[b.motif] && b.motif !== "beads" && fits(b).length).sort((p, q) => (q.r1 - q.r0) - (p.r1 - p.r0))[0];
    if (!target) break;
    {
      const opts2 = fits(target);
      let t = rng() * opts2.reduce((s, m) => s + W[m], 0), pick = opts2[0];
      for (const m of opts2) { t -= W[m]; if (t <= 0) { pick = m; break; } }
      target.motif = pick;
      setCount(target);
    }
  }

  // ---------- Primitivas ----------
  // Círculo con 8 arcos Bézier (error < 0.001%): para círculos grandes (>30mm) usamos 12

  // ---------- Detalle premium: helpers ----------
  // Stippling: puntos a lo largo de una línea radial (como un "camino de hormigas")
  // Solo se activa cuando la banda es lo bastante grande para que los puntos sean coloreables
  const stipple = (pb, rStart, rEnd, a, count, dotRad) => {
    if (!textures || !richDetail) return;
    if (rEnd - rStart < 6) return; // banda demasiado estrecha para punteado
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const rr = rStart + (rEnd - rStart) * t;
      const [x, y] = P(rr, a);
      // Umbral alto: los puntos deben ser claramente coloreables (≥ 2× minCell)
      if (Math.PI * dotRad * dotRad >= minCell * 2) circle(pb, x, y, dotRad);
    }
  };
  // Nervadura-cápsula: línea cerrada muy estrecha (como una lente) que se puede colorear
  // Solo se activa con texturas (es un detalle "premium")
  const capsuleVein = (pb, rStart, rEnd, a, width) => {
    if (!textures) return;
    const h = rEnd - rStart;
    if (h < 3 || width < 0.2) return;
    // Verificar que el área de la cápsula sea suficiente para colorear
    const approxArea = h * width * 2;
    if (approxArea < minCell * 1.5) return;
    const [x0, y0] = P(rStart, a);
    const [x1, y1] = P(rEnd, a);
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    const nx = -dy / len * width, ny = dx / len * width;
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    pb.moveTo(x0, y0).quadTo(mx + nx, my + ny, x1, y1).quadTo(mx - nx, my - ny, x0, y0).close();
  };
  // Pétalo interior (pétalo-dentro-pétalo): un pétalo más pequeño dentro del principal
  const innerPetal = (pb, r0, r1, a, w, belly = 1.05, round = false) => {
    petalShape(pb, r0, r1, a, w, belly, round);
  };

  // Pétalo puntiagudo simétrico: base en r0 (±w), punta en r1
  const fitW = (step, frac) => (step / 2) * frac;
  // Contexto que reciben los motivos y núcleos exclusivos de una gramática (styles/*.js)
  // Área mínima de una celda de núcleo. La métrica de calidad cuenta como pequeña toda celda de menos
  // de 6 mm² sea cual sea el nivel, y una circunferencia aplanada en curvas mide ~2 % menos que la
  // teórica: comprobar «cabe una celda» contra el mínimo del nivel (5 mm² en adulto) daba por buenas
  // celdas de 5,9 mm². Los núcleos propios de cada estilo usan este valor.
  const minCoreCell = Math.max(minCell * 1.25, 6.5);
  const ctx = { cx, cy, R, N, B, TAU, P, M, L, C, circle, petalShape, mainPB, detailPB, emit, mainW, detailW, vestW, minCoreCell,
    mainWFor, detailWFor, vestWFor, detail, richDetail, textures, outlineMode, minCell, rng };

  // Punto decorativo entre pétalos
  const gapDots = (pb, b, rr, frac = 0.55) => {
    if (!textures || !detail || b.k === B - 1) return;
    const step = TAU / b.n;
    const rad = Math.min((b.r1 - b.r0) * 0.11, rr * step * 0.5 * (1 - frac) * 0.8);
    if (Math.PI * rad * rad < minCell * 1.2) return;
    for (let i = 0; i < b.n; i++) circle(pb, ...P(rr, b.off + (i + 0.5) * step), rad);
  };

  // ---------- Motivos (dibujan la banda completa) ----------
  const MOTIFS = {
    gota(b) {
      // Gota con rizo: pétalo de punta redonda cuya base se enrolla en una espiral corta
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.92);
      const m = mainPB(), d = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(m, b.r0 + h * 0.1, b.r1, a, w, 1.25, true);
        if (detail) { const rr = b.r0 + h * 0.35; circle(d, ...P(rr, a), Math.min(h * 0.12, w * 0.45)); }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b));
    },
    pluma(b) {
      // Pluma: pétalo estrecho y largo con nervio central y dos barbas laterales
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.55);
      const m = mainPB(), d = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(m, b.r0, b.r1, a, w, 1.15);
        if (detail) for (const sgn of [-1, 1]) capsuleVein(d, b.r0 + h * 0.2, b.r1 - h * 0.2, a + sgn * w * 0.35, w * 0.08);
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b));
    },
    abanico(b) {
      // Abanico: un lóbulo ancho por celda. Los arcos interiores son sus ecos (nivel experto)
      const step = TAU / b.n, h = b.r1 - b.r0;
      const m = mainPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        M(m, b.r0, a - step / 2);
        C(m, b.r0 + h * 0.5, a - step * 0.45, b.r1, a - step * 0.4, b.r1, a);
        C(m, b.r1, a + step * 0.4, b.r0 + h * 0.5, a + step * 0.45, b.r0, a + step / 2);
        m.close();
      }
      emit(m, mainWFor(b), "#fff");
    },
    rizo(b) {
      // Rizo: dos roscas por celda, equidistantes, cada una con su ojo. El radio lo limita la
      // distancia entre centros: sin ese tope las vecinas se montaban unas sobre otras
      const step = TAU / b.n, h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
      const m = mainPB(), d = detailPB(), rad = Math.min(h * 0.36, rm * Math.sin(step / 4) - 0.6);
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        for (const sgn of [-1, 1]) {
          const ac = a + sgn * step * 0.25;
          circle(m, ...P(rm, ac), rad);
          if (detail) circle(d, ...P(rm, ac), rad * 0.38);
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b));
    },
    petal(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.96);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(m, b.r0 - h * 0.06, b.r1, a, w);
        if (detail) {
          innerPetal(d, b.r0 + h * 0.18, b.r1 - h * 0.2, a, w * 0.52);
          if (textures) {
            capsuleVein(v, b.r0 + h * 0.28, b.r1 - h * 0.36, a, w * 0.1);
            stipple(v, b.r0 + h * 0.25, b.r1 - h * 0.3, a - w * 0.3, 3, Math.min(h * 0.04, 0.7));
            stipple(v, b.r0 + h * 0.25, b.r1 - h * 0.3, a + w * 0.3, 3, Math.min(h * 0.04, 0.7));
          }
        }
      }
      emit(m, mainWFor(b), "#fff"); gapDots(d, b, b.r1 - h * 0.22); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    round(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.94);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(m, b.r0 - h * 0.06, b.r1, a, w, 1.1, true);
        if (detail) {
          petalShape(d, b.r0 + h * 0.16, b.r1 - h * 0.2, a, w * 0.55, 1.1, true);
          if (textures) {
            stipple(v, b.r0 + h * 0.25, b.r1 - h * 0.3, a, 2, Math.min(h * 0.05, 0.8));
            capsuleVein(v, b.r0 + h * 0.3, b.r1 - h * 0.35, a - w * 0.2, w * 0.07);
            capsuleVein(v, b.r0 + h * 0.3, b.r1 - h * 0.35, a + w * 0.2, w * 0.07);
          }
        }
      }
      emit(m, mainWFor(b), "#fff"); gapDots(d, b, b.r1 - h * 0.2); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    lotus(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.98);
      const back = mainPB(), front = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(back, b.r0 - h * 0.06, b.r1, a + step / 2, w);
        petalShape(front, b.r0 - h * 0.06, b.r1 - h * 0.22, a, w * 1.02);
        if (detail) {
          petalShape(d, b.r0 + h * 0.14, b.r1 - h * 0.42, a, w * 0.5);
          if (textures) {
            capsuleVein(v, b.r0 + h * 0.2, b.r1 - h * 0.35, a, w * 0.08);
            stipple(v, b.r0 + h * 0.22, b.r1 - h * 0.32, a, 3, Math.min(h * 0.035, 0.6));
          }
        }
      }
      emit(back, mainWFor(b), "#fff"); emit(front, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    leaf(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.8);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        petalShape(m, b.r0 + h * 0.04, b.r1 - h * 0.02, a, w, 1.25);
        if (detail) {
          // Nervio central como cápsula (más grueso, siempre visible)
          capsuleVein(d, b.r0 + h * 0.12, b.r1 - h * 0.12, a, w * 0.12);
          if (textures) {
            const veins = richDetail ? 4 : 3;
            for (let vi = 1; vi <= veins; vi++) {
              const t = vi / (veins + 1), rr = b.r0 + h * (0.15 + t * 0.55);
              for (const s of [-1, 1]) {
                capsuleVein(v, rr, rr + h * 0.12, a + s * w * 0.45 * (1 - t * 0.4), w * 0.06);
              }
            }
            stipple(v, b.r0 + h * 0.2, b.r1 - h * 0.25, a, 2, Math.min(h * 0.03, 0.5));
          }
        }
      }
      emit(m, mainWFor(b), "#fff"); gapDots(d, b, (b.r0 + b.r1) / 2, 0.8); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    scallop(b) {
      const step = TAU / b.n, h = b.r1 - b.r0;
      const m = mainPB(), d = detailPB(), v = detailPB();
      const bump = (pb, rIn, rOut, a, half) => {
        M(pb, rIn, a - half);
        C(pb, rOut, a - half, rOut, a - half * 0.4, rOut, a);
        C(pb, rOut, a + half * 0.4, rOut, a + half, rIn, a + half);
      };
      for (let i = 0; i < b.n; i++) bump(m, b.r0 + h * 0.15, b.r1, b.off + i * step, step / 2);
      // Como silueta exterior cada lóbulo es grande: un solo contorno interior lo deja pobre.
      // Arcos concéntricos + pétalo central (estilo abanico), sin puntos que parezcan remaches.
      const nested = detail && b.k === B - 1 && h * 0.14 >= 2.5;
      if (nested) {
        // Los arcos nacen del anillo (no de una cuerda recta): se leen como abanico, no como letras «D»
        const ring = b.r0 + h * 0.15;
        for (let i = 0; i < b.n; i++) {
          const a = b.off + i * step;
          bump(d, ring, b.r1 - h * 0.15, a, step * 0.4);
          bump(d, ring, b.r1 - h * 0.37, a, step * 0.27);
          petalShape(d, ring, b.r1 - h * 0.55, a, step * 0.12, 1.15, true);
        }
      } else if (detail) {
        // Nace del aro, como en la silueta: cerrado con una cuerda recta, la base cortaba el aro
        for (let i = 0; i < b.n; i++) bump(d, b.r0 + h * 0.15, b.r1 - h * 0.3, b.off + i * step, step * 0.36);
        if (textures && richDetail) {
          for (let i = 0; i < b.n; i++) {
            // En el hueco entre dos lóbulos, junto al borde de fuera (más abajo caía sobre su pared común)
            const rr = b.r1 - h * 0.13, rad = Math.min(h * 0.07, rr * step * 0.08);
            if (rad > 0.7) circle(v, ...P(rr, b.off + (i + 0.5) * step), rad);
          }
          for (let i = 0; i < b.n; i++) {
            const rad = Math.min(h * 0.04, (b.r0 + h * 0.4) * step * 0.06);
            if (rad > 0.5) circle(v, ...P(b.r0 + h * 0.42, b.off + i * step), rad);
          }
        }
      }
      const disc = mainPB(); circle(disc, cx, cy, b.r0 + h * 0.15);
      emit(m, mainWFor(b), "#fff"); emit(disc, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    heart(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.92);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        heartShape(m, b.r0, b.r1, a, w);
        if (detail) {
          heartShape(d, b.r0 + h * 0.2, b.r1 - h * 0.15, a, w * 0.5);
          if (textures) {
            capsuleVein(v, b.r0 + h * 0.25, b.r1 - h * 0.3, a - w * 0.25, w * 0.06);
            capsuleVein(v, b.r0 + h * 0.25, b.r1 - h * 0.3, a + w * 0.25, w * 0.06);
            capsuleVein(v, b.r0 + h * 0.22, b.r1 - h * 0.25, a, w * 0.07);
            stipple(v, b.r0 + h * 0.3, b.r1 - h * 0.2, a - w * 0.35, 2, Math.min(h * 0.03, 0.5));
            stipple(v, b.r0 + h * 0.3, b.r1 - h * 0.2, a + w * 0.35, 2, Math.min(h * 0.03, 0.5));
          }
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    ogee(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.95);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        ogeeShape(m, b.r0 - h * 0.05, b.r1, a, w);
        if (detail) {
          ogeeShape(d, b.r0 + h * 0.12, b.r1 - h * 0.18, a, w * 0.55);
          if (textures) {
            ogeeShape(v, b.r0 + h * 0.22, b.r1 - h * 0.32, a, w * 0.3);
            stipple(v, b.r0 + h * 0.15, b.r1 - h * 0.2, a, 2, Math.min(h * 0.035, 0.6));
          }
        }
      }
      emit(m, mainWFor(b), "#fff"); gapDots(d, b, b.r1 - h * 0.25); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    triangle(b) {
      const step = TAU / b.n, h = b.r1 - b.r0;
      const m = mainPB(), d = detailPB(), v = detailPB();
      M(m, b.r0, b.off - step / 2);
      for (let i = 0; i < b.n; i++) { const a = b.off + i * step; L(m, b.r1, a); L(m, b.r0, a + step / 2); }
      m.close();
      if (detail) for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        // El lado del triángulo es una recta: a la altura t su semiancho en mm es base·(1 − t), no un
        // ángulo fijo. Con ángulo fijo, en bandas altas el triángulo interior se salía del exterior.
        const base = b.r0 * Math.sin(step / 2), rIn = b.r0 + h * 0.18;
        const gap = Math.max(1.6, base * 0.2) * Math.hypot(1, base / h); // separación entre los dos lados
        const half = base * 0.82 - gap, rTip = b.r1 - h * Math.max(0.3, (1.5 * gap) / base);
        if (half > 1.2 && rTip - rIn > 3) { M(d, rIn, a - half / rIn); L(d, rTip, a); L(d, rIn, a + half / rIn); d.close(); }
        if (textures && richDetail) {
          // Triángulo invertido del hueco, cerrado por arriba siguiendo el aro
          const top = b.r1 - h * 0.12;
          M(v, b.r0 + h * 0.5, a + step / 2);
          for (let q = -4; q <= 4; q++) L(v, top, a + step / 2 + (q / 4) * step * 0.18);
          v.close();
          stipple(v, b.r0 + h * 0.3, b.r1 - h * 0.2, a + step / 2, 2, Math.min(h * 0.04, 0.6));
        }
      }
      const ring = mainPB(); circle(ring, cx, cy, b.r1);
      emit(ring, mainWFor(b), "#fff"); emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    diamond(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        M(m, b.r0, a); L(m, rm, a - step / 2); L(m, b.r1, a); L(m, rm, a + step / 2); m.close();
        if (detail) {
          M(d, b.r0 + h * 0.2, a); L(d, rm, a - step * 0.27); L(d, b.r1 - h * 0.2, a); L(d, rm, a + step * 0.27); d.close();
          if (textures && richDetail) {
            const ri = b.r0 + h * 0.35, ro = b.r1 - h * 0.35;
            M(v, ri + (rm - ri) * 0.5, a); L(v, rm, a - step * 0.12); L(v, ro - (ro - rm) * 0.5, a); L(v, rm, a + step * 0.12); v.close();
            stipple(v, b.r0 + h * 0.3, b.r1 - h * 0.3, a, 2, Math.min(h * 0.035, 0.55));
          }
        }
      }
      const ring = mainPB(); circle(ring, cx, cy, b.r1);
      emit(ring, mainWFor(b), "#fff"); emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    chevron(b) {
      const step = TAU / b.n, h = b.r1 - b.r0;
      const m = mainPB(), d = detailPB();
      const ring = mainPB(); circle(ring, cx, cy, b.r1);
      // Dos filas de zigzag con celdas cerradas entre ellas
      for (const [lo, hi] of [[b.r0 + h * 0.1, b.r0 + h * 0.5], [b.r0 + h * 0.5, b.r1 - h * 0.1]]) {
        M(m, lo, b.off);
        for (let i = 0; i < b.n; i++) { const a = b.off + i * step; L(m, hi, a + step / 2); L(m, lo, a + step); }
      }
      if (detail && richDetail) {
        // Una línea más entre las dos, paralela a ellas (con otra pendiente las cruzaba), si cabe
        const tilt = Math.hypot(1, (h * 0.4) / (((b.r0 + b.r1) / 2) * (step / 2)));
        for (const [lo, hi] of (h * 0.2) / tilt >= 1.6 ? [[b.r0 + h * 0.3, b.r0 + h * 0.7]] : []) {
          M(d, lo, b.off);
          for (let i = 0; i < b.n; i++) { const a = b.off + i * step; L(d, hi, a + step / 2); L(d, lo, a + step); }
        }
      }
      emit(ring, mainWFor(b), "#fff"); emit(m, detailWFor(b)); emit(d, vestWFor(b));
    },
    beads(b) {
      const step = TAU / b.n, h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
      const ring = mainPB(); circle(ring, cx, cy, b.r1);
      const m = mainPB(), d = detailPB(), v = detailPB();
      // Radio: holgura de ~0,18·h con cada anillo (antes 0,14·h: hueco < 1 mm en bandas finas)
      const rad = Math.min(h * 0.32, rm * Math.sin(step / 2) * 0.8);
      for (let i = 0; i < b.n; i++) {
        const [x, y] = P(rm, b.off + i * step);
        circle(m, x, y, rad);
        if (detail && rad > 2.2) {
          // Círculo interno (brillo)
          circle(d, x, y, rad * 0.45);
          // Arco de brillo (textura de superficie)
          if (richDetail && rad > 3.5) {
            const arcR = rad * 0.65;
            const a0 = b.off + i * step - 0.4;
            const a1 = b.off + i * step + 0.4;
            const [ax, ay] = P(rm - rad * 0.15, a0);
            const [bx, by] = P(rm - rad * 0.15, a1);
            v.moveTo(ax, ay).quadTo(x - (y - ay) * 0.3, y + (x - ax) * 0.3, bx, by);
          }
        }
      }
      // La cuenta es una celda que se colorea: contorno principal, no de detalle
      emit(ring, mainWFor(b), "#fff"); emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },

    // ---------- Motivos nuevos ----------
    voluta(b) {
      // Espiral logarítmica con celdas cerradas (fiddlehead)
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.85);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        // Cuerpo: forma de espiral cerrada
        const r0 = b.r0 + h * 0.05, r1 = b.r1 - h * 0.05;
        const spiralH = r1 - r0;
        M(m, r0, a - w * 0.6);
        // Curva exterior de la espiral
        C(m, r0 + spiralH * 0.3, a - w * 0.9, r0 + spiralH * 0.7, a - w * 0.7, r1, a - w * 0.15);
        // Punta curvada hacia dentro
        C(m, r1 + spiralH * 0.05, a + w * 0.05, r1 - spiralH * 0.1, a + w * 0.35, r0 + spiralH * 0.5, a + w * 0.4);
        // Curva interior de retorno
        C(m, r0 + spiralH * 0.3, a + w * 0.35, r0 + spiralH * 0.1, a + w * 0.15, r0, a - w * 0.6);
        m.close();
        if (detail) {
          // Línea espiral interna
          const ir0 = r0 + spiralH * 0.15, ir1 = r1 - spiralH * 0.15;
          M(d, ir0, a - w * 0.3);
          C(d, ir0 + (ir1 - ir0) * 0.4, a - w * 0.5, ir0 + (ir1 - ir0) * 0.7, a - w * 0.3, ir1, a);
          // Punteado a lo largo de la espiral
          stipple(v, r0 + spiralH * 0.2, r1 - spiralH * 0.2, a - w * 0.1, 3, Math.min(h * 0.03, 0.5));
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    antemia(b) {
      // Abanico con divisiones radiales (arte griego/egipcio)
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.92);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        // Cuerpo de abanico: trapecio curvo
        M(m, b.r0 + h * 0.05, a - w * 0.7);
        C(m, b.r0 + h * 0.3, a - w * 0.95, b.r1 - h * 0.1, a - w * 0.85, b.r1 - h * 0.05, a - w * 0.5);
        L(m, b.r1 - h * 0.05, a + w * 0.5);
        C(m, b.r1 - h * 0.1, a + w * 0.85, b.r0 + h * 0.3, a + w * 0.95, b.r0 + h * 0.05, a + w * 0.7);
        m.close();
        if (detail) {
          // Divisiones radiales (3-5 líneas desde la base)
          const divs = richDetail ? 5 : 3;
          for (let di = 1; di < divs; di++) {
            const da = a - w * 0.5 + (w / divs) * di;
            capsuleVein(d, b.r0 + h * 0.12, b.r1 - h * 0.15, da, w * 0.05);
          }
          // Línea horizontal de separación
          const midR = (b.r0 + b.r1) / 2;
          const [lx, ly] = P(midR, a - w * 0.6);
          const [rx, ry] = P(midR, a + w * 0.6);
          d.moveTo(lx, ly).quadTo(...P(midR + h * 0.05, a), rx, ry);
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    roseta(b) {
      // Círculo con pétalos internos que no llegan al borde (flor vista desde arriba)
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.9);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        const rm = (b.r0 + b.r1) / 2;
        // Círculo exterior de la roseta
        circle(m, ...P(rm, a), h * 0.42);
        if (detail) {
          // Pétalos internos (5-7) que no llegan al borde del círculo
          const nPet = 5 + (richDetail ? 2 : 0);
          const petR = h * 0.42;
          const petStep = TAU / nPet;
          for (let pi = 0; pi < nPet; pi++) {
            const pa = a + pi * petStep;
            const [pcx, pcy] = P(rm, a);
            const pr0 = petR * 0.15, pr1 = petR * 0.75;
            const pw = petStep * 0.35;
            // Mini-pétalo en coordenadas absolutas
            const p0x = pcx + pr0 * Math.cos(pa), p0y = pcy + pr0 * Math.sin(pa);
            const p1x = pcx + pr1 * Math.cos(pa), p1y = pcy + pr1 * Math.sin(pa);
            const midR2 = (pr0 + pr1) / 2;
            const cp1x = pcx + midR2 * Math.cos(pa - pw), cp1y = pcy + midR2 * Math.sin(pa - pw);
            const cp2x = pcx + midR2 * Math.cos(pa + pw), cp2y = pcy + midR2 * Math.sin(pa + pw);
            d.moveTo(p0x, p0y).quadTo(cp1x, cp1y, p1x, p1y).quadTo(cp2x, cp2y, p0x, p0y).close();
          }
          // Punto central
          if (richDetail) circle(v, ...P(rm, a), petR * 0.12);
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(v, vestWFor(b));
    },
    flame(b) {
      // Forma de llama simétrica con ondulaciones laterales
      const step = TAU / b.n, h = b.r1 - b.r0, w = fitW(step, 0.7);
      const m = mainPB(), d = detailPB(), v = detailPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        // Cuerpo de la llama simétrico
        M(m, b.r0 + h * 0.05, a);
        // Lado izquierdo con ondulación
        C(m, b.r0 + h * 0.25, a - w * 0.6, b.r0 + h * 0.55, a - w * 0.7, b.r0 + h * 0.75, a - w * 0.35);
        C(m, b.r0 + h * 0.9, a - w * 0.1, b.r1 - h * 0.02, a - w * 0.05, b.r1, a);
        // Lado derecho (espejo)
        C(m, b.r1 - h * 0.02, a + w * 0.05, b.r0 + h * 0.9, a + w * 0.1, b.r0 + h * 0.75, a + w * 0.35);
        C(m, b.r0 + h * 0.55, a + w * 0.7, b.r0 + h * 0.25, a + w * 0.6, b.r0 + h * 0.05, a);
        m.close();
        if (detail) {
          // Línea interior de la llama
          const ir0 = b.r0 + h * 0.2, ir1 = b.r1 - h * 0.15;
          M(d, ir0, a);
          C(d, ir0 + (ir1 - ir0) * 0.4, a - w * 0.25, ir0 + (ir1 - ir0) * 0.7, a - w * 0.15, ir1, a);
          C(d, ir0 + (ir1 - ir0) * 0.7, a + w * 0.15, ir0 + (ir1 - ir0) * 0.4, a + w * 0.25, ir0, a);
          d.close();
        }
      }
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b));
    },
  };

  // Cuentas necesitan su propio conteo
  for (const b of bands) if (b.motif === "beads") {
    const h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
    b.n = harmonics.reduce((best, n) => Math.abs(TAU * rm / n - h) < Math.abs(TAU * rm / best - h) ? n : best, harmonics[0]);
  }

  // ---------- Pintado: de afuera hacia adentro ----------
  if (pageBorder) {
    out.push(...pageFrame(page, marginMm + mainW / 2, { mainW, detailW, includeFrames, recinto: grammar.recinto, stroke }));
  }

  const isRespiro = (b, k) => respiroOn && k > 0 && k < B - 1 && k % 3 === 1 && b.motif !== "beads" && (b.r1 - b.r0) >= 8 && (b.r1 - b.r0) <= 14; // más ancho ya no descansa: parece una página sin terminar
  let kDraw = B;
  if (Number.isFinite(opts.growth)) {
    const steps = growthSteps(bands.map(b => b.r1 / R), opts.growthStages ?? 4, bands.map((b, k) => isRespiro(b, k)));
    kDraw = steps[Math.round(Math.max(0, Math.min(1, opts.growth)) * (steps.length - 1))];
  }
  for (let k = B - 1; k >= 0; k--) {
    const b = bands[k];
    const extraRing = !layers && includeFrames && detail && k > 0 && b.motif !== "beads" && bands[k - 1].motif !== "beads" && (b.r1 - b.r0) > 9 && rng() < 0.35;
    // Aro liso entre dos bandas: la de dentro encoge para dejarle sitio (antes el aro la cruzaba).
    // También si esta banda aún no se dibuja: si no, al crecer cambiaban los anillos ya coloreados
    let ringR = 0;
    if (extraRing) {
      const inner = bands[k - 1], g = Math.max(2.4, (b.r1 - b.r0) * 0.16);
      if (inner.r1 - inner.r0 - g >= 6) ringR = inner.r1 -= g;
    }
    if (k >= kDraw) continue;
    const bandStart = out.length;
    // Respiro: una banda de cada tres queda lisa (sin motivo) para descansar la vista. Sólo adulto
    // (ver respiroOn), nunca la silueta ni el núcleo. Se salta sólo el motivo: el círculo que cierra
    // la banda por dentro (disc, más abajo) se dibuja igual, porque es la línea que la separa de la
    // banda interior; sin él la banda lisa se abría hacia los huecos entre pétalos.
    const respiro = isRespiro(b, k);
    if (respiro) b.respiro = true;
    else {
      // Un motivo que ya trae sus propios contornos interiores no lleva ecos: se duplicarían
      echoing = !EX[b.motif]?.noEcho;
      guard?.reset();
      if (MOTIFS[b.motif]) MOTIFS[b.motif](b); else EX[b.motif].draw(ctx, b);
      echoing = false;
    }
    // Punto de contraste: un anillo de puntos negros en el centro de la banda, como las referencias.
    // Sólo en experto, sólo en bandas de al menos 7 mm, y con el paso mínimo de 1,2 mm.
    // Cada anillo va donde más aire queda: en el punto medio fijo caían encima de las líneas.
    if (expert && !respiro && k < B - 1 && b.r1 - b.r0 >= 7 && !grammar.noDots && b.motif !== "zarcillo" && b.r0 > R * 0.15) {
      const dr = 0.75, step = TAU / b.n, ink = echoGuard([cx, cy]);
      for (const frag of out.slice(bandStart)) {
        const d = / d="([^"]*)"/.exec(frag)?.[1];
        if (!d) continue;
        if (frag.includes('fill="#fff"')) ink.cover(d);
        ink.add(d);
      }
      let best = null;
      for (const f of [0, 0.5]) for (let q = 1; q < 24; q++) {
        const rr = b.r0 + ((b.r1 - b.r0) * q) / 24;
        // Aire hasta el anillo interior, el exterior y las copias vecinas; dos celdas, por si alternan
        const air = Math.min(rr - b.r0, b.r1 - rr, rr * step - dr, ...[0, 1].map(i => ink.clearance(...P(rr, b.off + (i + f) * step))));
        if (!best || air > best.air + 1e-6) best = { rr, f, air };
      }
      if (best.air >= dr + 1.35) {
        const dots = mainPB();
        for (let i = 0; i < b.n; i++) circle(dots, ...P(best.rr, b.off + (i + best.f) * step), dr);
        emit(dots, 0.2, "#000");
      }
    }
    const disc = mainPB(); circle(disc, cx, cy, b.r0); emit(disc, mainW, "#fff");
    // Silueta decorada: doble contorno en la banda exterior
    if (k === B - 1 && includeFrames && detail) {
      const rim = b.r0 + Math.max(2.2, (b.r1 - b.r0) * 0.12);
      const innerRing = mainPB();
      circle(innerRing, cx, cy, rim);
      emit(innerRing, mainW, "#fff"); // tapa el arranque de los pétalos: sin relleno los cruzaba y dejaba astillas
      const again = mainPB(); circle(again, cx, cy, b.r0); emit(again, mainW, "#fff");
      // Punteado entre los dos contornos de la silueta (conteo múltiplo de N para simetría)
      if (richDetail && (b.r1 - b.r0) > 10) {
        const dotRing = detailPB();
        const dotR = b.r0 + (b.r1 - b.r0) * 0.06;
        // Múltiplo de N para mantener la simetría radial
        const dotN = N * Math.max(1, Math.round(TAU * dotR / (3 * N)));
        const dotRad = Math.min((b.r1 - b.r0) * 0.025, 0.6);
        if (Math.PI * dotRad * dotRad >= minCell * 1.5) {
          for (let di = 0; di < dotN; di++) circle(dotRing, ...P(dotR, di * TAU / dotN), dotRad);
        }
        emit(dotRing, vestW);
      }
    }
    if (ringR) { const ring = mainPB(); circle(ring, cx, cy, ringR); emit(ring, mainW, "#fff"); }
  }
  if (doc?.meta) {
    doc.meta.bands = { total: B, drawn: kDraw, reach: bands[kDraw - 1].r1 / R };
    (doc.meta.discs ??= []).push({ cx, cy, R, N, structure: opts.structure || "corona", motifs: bands.map(b => b.motif), counts: bands.map(b => b.n), radii: bands.map(b => +(b.r1 / R).toFixed(3)) });
  }

  // ---------- Núcleo: medallón con la imagen ----------
  if (art) {
    const rIn = rCore - Math.max(1.8, rCore * 0.05);
    const ring = mainPB(); circle(ring, cx, cy, rIn); emit(ring, detailW, "#fff");
    const id = `art-${(seed >>> 0).toString(36)}-${doc.defs.length}`;
    doc.defs.push(`<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${rIn - detailW / 2}" /></clipPath>`);
    const s = rIn * 2 * (art.zoom ?? 1);
    // Con fit (círculo que encierra la silueta, en píxeles de la imagen) la figura entra entera en
    // el medallón: sin él, una figura ancha llegaba al borde del cuadrado y el círculo le cortaba las puntas
    const fit = art.fit && art.fit.r > 0 && art.imgW > 0 && art.imgH > 0 ? art.fit : null;
    const k = fit ? ((art.cls ? 0.7 : 0.95) * (rIn - detailW) * (art.zoom ?? 1)) / fit.r : 0;
    const inner = fit
      ? [`<image href="${art.href}" x="${(cx - fit.x * k).toFixed(2)}" y="${(cy - fit.y * k).toFixed(2)}" width="${(art.imgW * k).toFixed(2)}" height="${(art.imgH * k).toFixed(2)}" preserveAspectRatio="none" />`]
      : [`<image href="${art.href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet" />`];
    // Una figura sola en un círculo blanco se lee como una ilustración pegada: con silueta (cls) se
    // reduce un poco y se rodea de una trama polar (rayos, anillos, pétalos), encima de la imagen
    // porque su fondo blanco es opaco; sin silueta, el medallón queda como antes
    const gaps = fit && art.cls
      ? drawMedallionWeb({ cx, cy, r: rIn - detailW / 2 - 0.3, cls: art.cls, fw: art.imgW, fh: art.imgH,
          ix: cx - fit.x * k, iy: cy - fit.y * k, iw: art.imgW * k, ih: art.imgH * k, stroke, detailW, outlineMode })
      : [];
    out.push(`<g clip-path="url(#${id})">`, ...inner, ...gaps, `</g>`);
    doc.body.push(...out);
    return doc;
  }

  // ---------- Núcleo: 4 variantes ----------
  {
    const coreVariant = grammar.cores[Math.floor(rng() * grammar.cores.length)];
    // Núcleo propio del estilo: dibuja con el contexto; si no cabe (devuelve false), núcleo común
    const own = grammar.coreDraw?.[coreVariant];
    const coreFragments = own && own(ctx, rCore) !== false ? [] : drawCore(cx, cy, rCore, N, rng, { coreVariant: own ? "flor_radiante" : coreVariant, detail, richDetail, textures, mainW, detailW, vestW, minCell, stroke });
    out.push(...coreFragments);
  }

  doc.body.push(...out);
  return doc;
}

// ---------- Variantes de núcleo ----------
// Devuelve un array de fragmentos SVG (como out.push).
export function drawCore(cx, cy, rCore, N, rng, opts) {
  const { coreVariant, detail, richDetail, mainW, detailW, vestW, minCell, stroke } = opts;
  const TAU = Math.PI * 2;
  const frags = [];
  const emit = (pb, w, fill = "none") => {
    const p = pb.toPath({ stroke, strokeWidthMm: w, fill });
    if (p) frags.push(p);
  };
  const mainPB = () => new PathBuilder();
  const detailPB = () => new PathBuilder({ minClosedArea: minCell });
  const circle = (pb, x, y, rad) => {
    const n = rad > 15 ? 12 : 8;
    const k = (4 / 3) * Math.tan(Math.PI / (2 * n)) * rad;
    pb.moveTo(x + rad, y);
    for (let i = 0; i < n; i++) {
      const a0 = (i * TAU) / n, a1 = ((i + 1) * TAU) / n;
      pb.cubicTo(x + rad * Math.cos(a0) - k * Math.sin(a0), y + rad * Math.sin(a0) + k * Math.cos(a0),
        x + rad * Math.cos(a1) + k * Math.sin(a1), y + rad * Math.sin(a1) - k * Math.cos(a1),
        x + rad * Math.cos(a1), y + rad * Math.sin(a1));
    }
    pb.close();
  };
  const P = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const Mf = (pb, rr, a) => pb.moveTo(...P(rr, a));
  const Lf = (pb, rr, a) => pb.lineTo(...P(rr, a));
  // Número de pétalos del núcleo: el mayor divisor armónico de N (N, N/2, N/3… ≥ 4) cuya
  // celda se pueda colorear. areaPerStep · paso ≈ área de una celda (aprox. medida sobre
  // la forma de cada variante). Antes el conteo no dependía del tamaño del núcleo y los
  // mandalas pequeños (núcleo de ~5 mm) salían con 41 % de celdas < 6 mm².
  const coreCount = (areaPerStep, maxN = N) => {
    const cands = [];
    for (let k = 1; N / k >= 4; k++) if (N % k === 0 && N / k <= maxN) cands.push(N / k);
    return cands.find(n => areaPerStep * (TAU / n) >= minCell * 1.3) ?? 0;
  };
  // Núcleo mínimo: un disco coloreable (y un anillo, si cabe)
  const plainCore = () => {
    const c = mainPB(); circle(c, cx, cy, rCore * 0.55); emit(c, mainW, "#fff");
    return frags;
  };

  // La flor de la vida crea lentes entre círculos: con un núcleo chico son diminutas
  const variant = coreVariant === "flor_vida" && rCore < 12 ? "flor_radiante" : coreVariant;

  if (variant === "flor_radiante") {
    // Flor radiante: 2 filas de pétalos + estambres centrales
    const nC = coreCount(0.12 * rCore * rCore, N >= 12 && N % 2 === 0 ? N / 2 : N);
    if (!nC) return plainCore();
    const step = TAU / nC, w = (step / 2) * 0.9;
    const roundCore = rng() < 0.5;
    // Fila trasera
    const back = mainPB();
    for (let i = 0; i < nC; i++) {
      const a = -Math.PI / 2 + i * step + step / 2;
      petalShapeCore(back, cx, cy, rCore * 0.25, rCore * 0.92, a, w * 0.85, 1.05, roundCore);
    }
    emit(back, mainW, "#fff");
    // Fila delantera (más corta)
    const front = mainPB(), det = detailPB();
    for (let i = 0; i < nC; i++) {
      const a = -Math.PI / 2 + i * step;
      petalShapeCore(front, cx, cy, rCore * 0.28, rCore * 0.72, a, w * 0.95, 1.1, roundCore);
      if (detail && rCore > 9) petalShapeCore(det, cx, cy, rCore * 0.38, rCore * 0.58, a, w * 0.45, 1.05, roundCore);
    }
    emit(front, mainW, "#fff"); emit(det, detailW);
    // Estambres centrales como cápsulas radiales (solo en núcleos grandes)
    if (detail && rCore > 10) {
      const v = detailPB();
      const nStam = nC;
      for (let i = 0; i < nStam; i++) {
        const a = -Math.PI / 2 + (i * TAU) / nStam;
        const [x0, y0] = P(rCore * 0.12, a);
        const [x1, y1] = P(rCore * 0.3, a);
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
        if (len > 1.5) {
          const nw = Math.max(0.2, rCore * 0.018);
          const nx = -dy / len * nw, ny = dx / len * nw;
          const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
          v.moveTo(x0, y0).quadTo(mx + nx, my + ny, x1, y1).quadTo(mx - nx, my - ny, x0, y0).close();
          circle(v, x1, y1, Math.max(rCore * 0.025, 0.7));
        }
      }
      emit(v, vestW);
    }
    // Disco central: radio mínimo para que sea coloreable
    const coreDiskR = Math.max(rCore * 0.28, 1.2);
    const c = mainPB(); circle(c, cx, cy, coreDiskR); emit(c, mainW, "#fff");
    if (detail && rCore > 9) { const c2 = detailPB(); circle(c2, cx, cy, coreDiskR * 0.5); emit(c2, detailW); }

  } else if (variant === "flor_vida") {
    // Flor de la vida: N círculos entrelazados (respeta la simetría del mandala)
    const nPetals = N >= 6 ? (N % 2 === 0 ? N / 2 : N) : N;
    const rPet = rCore * (nPetals <= 6 ? 0.42 : 0.38);
    // El aro del núcleo va primero: pintado después, su relleno blanco tapaba la flor entera
    const rim = mainPB(); circle(rim, cx, cy, rCore * 0.92); emit(rim, mainW, "#fff");
    const m = mainPB(), d = detailPB(), v = detailPB();
    for (let i = 0; i < nPetals; i++) {
      const a = (i * TAU) / nPetals;
      const [px, py] = P(rPet * 0.52, a);
      circle(m, px, py, rPet);
      if (detail && rPet > 3) circle(d, px, py, rPet * 0.6);
      if (richDetail && rPet > 5) circle(v, px, py, rPet * 0.3);
    }
    emit(m, mainW, "#fff"); emit(d, detailW); emit(v, vestW);
    const coreDiskR = Math.max(rPet * 0.52, 1.2);
    const c = mainPB(); circle(c, cx, cy, coreDiskR); emit(c, mainW, "#fff");
    if (detail && coreDiskR > 2) { const c2 = detailPB(); circle(c2, cx, cy, coreDiskR * 0.5); emit(c2, detailW); }

  } else if (variant === "espiral_aurea") {
    // Espiral áurea con celdas cerradas entre las vueltas
    const turns = 2.5 + rng() * 1.5;
    const m = mainPB(), d = detailPB();
    const steps = 200;
    const maxR = rCore * 0.85;
    const minR = Math.max(rCore * 0.08, 1.0);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * TAU - Math.PI / 2;
      const rr = minR + (maxR - minR) * Math.pow(t, 0.7);
      pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    m.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) m.lineTo(pts[i][0], pts[i][1]);
    for (let i = pts.length - 1; i >= 0; i--) {
      const t = i / steps;
      const a = t * turns * TAU - Math.PI / 2;
      const rr = (minR + (maxR - minR) * Math.pow(t, 0.7)) * 0.7;
      m.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    m.close();
    emit(m, mainW, "#fff");
    if (detail) {
      const nDiv = Math.round(turns * N);
      for (let i = 0; i < nDiv; i++) {
        const t = i / nDiv;
        const a = t * turns * TAU - Math.PI / 2;
        const rIn = (minR + (maxR - minR) * Math.pow(t, 0.7)) * 0.72;
        const rOut = minR + (maxR - minR) * Math.pow(t, 0.7);
        d.moveTo(...P(rIn, a)).lineTo(...P(rOut, a));
      }
      emit(d, detailW);
    }
    const coreDiskR = Math.max(minR * 1.2, 1.0);
    const c = mainPB(); circle(c, cx, cy, coreDiskR); emit(c, mainW, "#fff");

  } else {
    // estrella_compuesta: estrella de N puntas con estrella interna + líneas radiales
    const nC = coreCount(0.09 * rCore * rCore, N >= 8 && N % 2 === 0 ? N / 2 : N);
    if (!nC) return plainCore();
    const step = TAU / nC;
    const m = mainPB(), d = detailPB(), v = detailPB();
    const rOuter = rCore * 0.88, rInner = rCore * 0.45;
    // Con detalle rico la estrella interior cabe dentro de la exterior y cada punta se parte en dos
    // facetas; antes las dos se cruzaban y quedaban rayas sueltas
    const rOuter2 = richDetail ? rInner - Math.max(1.8, rCore * 0.1) : rCore * 0.55, rInner2 = rCore * (richDetail ? 0.2 : 0.28);
    const inner = detail && (!richDetail || rOuter2 - rInner2 > 1.5);
    // Estrella exterior
    for (let i = 0; i <= 2 * nC; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / nC;
      const rr = i % 2 ? rInner : rOuter;
      (i === 0 ? Mf : Lf)(m, rr, a);
    }
    m.close();
    // Estrella interior
    if (inner) {
      for (let i = 0; i <= 2 * nC; i++) {
        const a = -Math.PI / 2 + step / 2 + (i * Math.PI) / nC;
        const rr = i % 2 ? rInner2 : rOuter2;
        (i === 0 ? Mf : Lf)(d, rr, a);
      }
      d.close();
    }
    if (richDetail) {
      for (let i = 0; i < nC; i++) {
        const a = -Math.PI / 2 + i * step;
        v.moveTo(...P(inner ? rInner2 : 1, a)).lineTo(...P(rOuter, a));
      }
    }
    emit(m, mainW, "#fff"); emit(d, detailW); emit(v, vestW);
    const coreDiskR = Math.max(rInner2 * 0.6, 1.0);
    const c = mainPB(); circle(c, cx, cy, coreDiskR); emit(c, mainW, "#fff");
    if (detail && coreDiskR > 1.5) { const c2 = detailPB(); circle(c2, cx, cy, coreDiskR * 0.5); emit(c2, detailW); }
  }
  return frags;
}

// Helper para el núcleo: pétalo en coordenadas absolutas
function petalShapeCore(pb, cx, cy, r0, r1, a, w, belly = 1.05, round = false) {
  const P = (r, ang) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
  const h = r1 - r0;
  pb.moveTo(...P(r0, a - w));
  if (round) {
    pb.cubicTo(...P(r0 + h * 0.45, a - w * belly), ...P(r1, a - w * 0.85), ...P(r1, a));
    pb.cubicTo(...P(r1, a + w * 0.85), ...P(r0 + h * 0.45, a + w * belly), ...P(r0, a + w));
  } else {
    pb.cubicTo(...P(r0 + h * 0.45, a - w * belly), ...P(r0 + h * 0.85, a - w * 0.3), ...P(r1, a));
    pb.cubicTo(...P(r0 + h * 0.85, a + w * 0.3), ...P(r0 + h * 0.45, a + w * belly), ...P(r0, a + w));
  }
  pb.close();
}

/**
 * «Mandala que crece»: cuántas bandas se dibujan en cada etapa.
 *  radii: radio exterior de cada banda (0–1, de dentro afuera); blank: bandas lisas («respiro»).
 * Reparte el crecimiento visible, no el número de bandas: contando bandas, varios anillos finos
 * daban páginas casi iguales, y una etapa que acababa en una banda lisa repetía la anterior.
 */
export function growthSteps(radii, stages = 4, blank = []) {
  const B = radii.length;
  const inner = Array.from({ length: Math.max(0, B - 1) }, (_, i) => i + 1); // sin la última: es la etapa final
  let options = inner.filter(k => !blank[k - 1]);
  if (options.length < stages - 1) options = inner;
  if (stages < 2 || options.length < stages - 1) return Array.from({ length: Math.max(1, stages) }, (_, i) => Math.max(1, B - stages + 1 + i));
  let best = null;
  const visit = (picked, from) => {
    if (picked.length === stages - 1) {
      const r = [...picked, B].map(k => radii[k - 1]);
      let cost = 40 * Math.max(0, 0.5 - r[0]) ** 2; // la primera etapa ya debe dar para colorear
      for (let i = 1; i < r.length; i++) cost += (r[i] - r[i - 1]) ** 2;
      if (!best || cost < best.cost) best = { cost, steps: [...picked, B] };
      return;
    }
    for (let i = from; i < options.length; i++) visit([...picked, options[i]], i + 1);
  };
  visit([], 0);
  return best.steps;
}
