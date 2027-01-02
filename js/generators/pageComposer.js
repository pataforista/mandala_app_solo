// js/generators/pageComposer.js
// Composición de página: dónde vive el mandala y qué ocupa el resto de la hoja.
// Un libro con 30 discos centrados sobre papel vacío se siente como una fotocopia
// repetida; los libros comerciales alternan encuadres (fondo lleno, constelación de
// mandalas pequeños, cuartos de mandala en las esquinas, recortes a sangre interior).
//
// El relleno usa empaquetado voraz de círculos: en cada paso se elige el punto con
// más espacio libre y se coloca un motivo que cabe ahí. Se adapta a cualquier formato
// (6×9, 8.5×11, cuadrado) sin reglas por tamaño, y garantiza que ningún motivo toque
// al mandala ni a otro motivo: todas las celdas quedan cerradas y coloreables.
import { mulberry32 } from "../core/prng.js";
import { PathBuilder } from "../core/pathBuilder.js";
import { drawFigure, drawRingGaps } from "./figureFill.js";
import { enclosingCircle } from "../core/geometry.js";
import { recintoPaths, RECINTO_DOOR } from "./recinto.js";
import { MOTIFS, THEME_MOTIFS, drawMotif, motifVocabulary } from "./motifs.js";

const TAU = Math.PI * 2;

export const COMPOSITIONS = ["centro", "fondo", "constelacion", "esquinas", "gigante", "medio", "trama"];
// "figura" (imagen del usuario rellena de mandalas) sólo existe si opts.figure trae datos
// Marcos: redondeado, doble con rombos, festón hacia fuera, sin marco y cuatro nuevos:
//   cordón (dos líneas con rombos entre ambas), ondas (línea sinusoidal), gotas (festón hacia
//   dentro) y esquinas (sólo ornamentos en las cuatro esquinas, la hoja queda abierta).
export const FRAME_STYLES = ["redondeado", "doble", "feston", "ninguno", "cordon", "ondas", "gotas", "esquinas", "recinto"];

// Motivos de relleno que mejor acompañan cada estilo del mandala
// Nuevos: butterfly, feather, shell, bird, crown — más variedad visual
export const FILLERS = {
  floral:    { daisy: 3, heart: 2, leaf: 2, star: 0.5, sun: 1, butterfly: 1.5, feather: 1, shell: 0.8 },
  geometric: { daisy: 1, heart: 0.3, leaf: 0.5, star: 3, sun: 2, shell: 1.5, crown: 1 },
  islamico:  { daisy: 2, heart: 0.5, leaf: 1, star: 3, sun: 1, crown: 1.5, shell: 1 },
  sashiko:   { daisy: 2, heart: 1, leaf: 1, star: 1, sun: 2, feather: 1.5, shell: 1 },
  azteca:    { daisy: 1, heart: 0.3, leaf: 1, star: 2, sun: 3, crown: 2, shell: 1.5 },
  yantra:    { daisy: 3, heart: 0.5, leaf: 1, star: 1.5, sun: 2, shell: 1, crown: 0.8 },
  boho:      { daisy: 2, heart: 0.3, leaf: 2, star: 2, sun: 2, feather: 3, butterfly: 1 },
  celtico:   { daisy: 2, heart: 2, leaf: 3, star: 0.5, sun: 1, feather: 2, butterfly: 1 },
};

// Temas de fondo. Antes todos los fondos esparcían las mismas 5 figuras y las páginas
// decoradas se veían iguales. Temas sueltos: qué figuras se esparcen. Temas de patrón
// (sólo «fondo decorado»): una trama que cubre la hoja y da otra textura a la página.
export const SCATTER_THEMES = {
  jardin: null, // las figuras del estilo (FILLERS): el fondo de siempre
  cielo:  { star: 3, sun: 2, crescent: 2.5 },
  hojas:  { leaf: 3, tulip: 2, drop: 1.5 },
  dulce:  { heart: 3, clover: 2, drop: 1.5, daisy: 1 },
  estrellas: { star: 4, sun: 2, crescent: 1.5, butterfly: 1 },
  vinas: { leaf: 3, tulip: 2, feather: 1.5, drop: 1 },
  // Temas de libro y de paquete: su vocabulario está en motifs.js
  ...THEME_MOTIFS,
};
// Tema de una figura (campo «theme» de los paquetes) → fondo que la acompaña
/** Pesos de relleno de un tema (de fondo, de libro o de figura); null si no hay uno propio. */
export function scatterWeights(...keys) {
  for (const k of keys) {
    if (!k) continue;
    const w = SCATTER_THEMES[k] || motifVocabulary(k);
    if (w) return w;
  }
  return null;
}
/**
 * Cada página con fondo temático usa una selección distinta de sus motivos (y otras
 * proporciones): con la mezcla completa en todas, las páginas se veían como la misma
 * tela recortada. Generador propio: no altera el resto del sorteo de la página.
 */
export function varyWeights(W, seed) {
  const rng = mulberry32(((seed >>> 0) ^ 0x7E3A11CE) >>> 0);
  const kinds = Object.keys(W);
  const keep = Math.max(3, kinds.length - Math.floor(kinds.length / 3));
  const order = kinds.map(k => [k, rng()]).sort((a, b) => a[1] - b[1]).map(([k]) => k).slice(0, keep);
  return Object.fromEntries(order.map(k => [k, W[k] * (0.6 + rng() * 0.8)]));
}
// Con cinco tramas, un libro de 100 páginas repetía cada una unas once veces
export const PATTERN_THEMES = ["escamas", "flor_vida", "sol", "ondas", "mosaico", "panal", "abanicos", "cuatrifolio", "octogonos", "picos", "cupula", "girasol", "hojarasca", "ogivas", "plumaje", "triangulos"];
export const BACKGROUNDS = [...Object.keys(SCATTER_THEMES), ...PATTERN_THEMES];

/**
 * ¿Necesita esta llamada al generador el compositor de página?
 * El collage (centro/radio explícitos) y las llamadas internas dibujan sólo el disco.
 */
export function wantsComposition(opts) {
  if (opts._inner || opts.center || opts.centerMm || opts.radius || opts.radiusMm) return false;
  if (opts.figure || opts.figureRing) return true;
  if (opts.background) return true; // centrado que completa la hoja con un fondo
  const c = opts.composition ?? "centro";
  const f = opts.frameStyle ?? "redondeado";
  return c !== "centro" || f !== "redondeado";
}

/**
 * Dibuja la página completa: marco + mandala principal + elementos secundarios.
 * drawMandala(doc, opts) dibuja un disco con opts.center/opts.radius (generador clásico).
 */
// Círculo que encierra la silueta (si hay cls) para que la figura quepa entera en un medallón redondo
export function fitOf(f) {
  const fit = f.cls ? enclosingCircle(f.cls, f.w, f.h) : null;
  return fit ? { fit, imgW: f.w, imgH: f.h, cls: f.cls } : {};
}

// «Ilustración extra»: dibujos hechos a mano (palmera, helecho, nido, huella…) que se mezclan con los motivos
// vectoriales del relleno. Sólo en huecos de radio ≥ EXTRA_MIN_R: a menos tamaño su trazo quedaría más fino que lo
// imprimible. Se encaja la caja entera en el círculo del hueco (su fondo blanco no pisa a los vecinos).
export const EXTRA_MIN_R = 7;
export const EXTRA_SHARE = 0.55;
export function extraImage(art, x, y, r, flip) {
  const k = (2 * r * 0.98) / Math.hypot(art.w, art.h), w = art.w * k, h = art.h * k;
  const tf = flip ? ` transform="translate(${(2 * x).toFixed(2)} 0) scale(-1 1)"` : "";
  return `<image href="${art.href}" x="${(x - w / 2).toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none"${tf} />`;
}

export function composePage(doc, opts, drawMandala) {
  const {
    seed = 1, stroke = "#000", strokeWidthMm = 0.55, pageBorder = true, includeFrames = true,
    composition = "centro", frameStyle = "redondeado", styleMode = "floral",
    spacing = 0.3, outlineMode = false, complexity = 130,
  } = opts;
  const page = doc.page;
  const mainW = Math.max(0.3, strokeWidthMm);
  // Línea del marco desplazada medio trazo hacia dentro: así el borde exterior de la tinta
  // queda justo en el margen (KDP no admite tinta en el medianil ni a < 6,35 mm del corte)
  const m = (Number.isFinite(page.marginMm) ? page.marginMm : 10) + mainW / 2;
  const rng = mulberry32(((seed >>> 0) ^ 0x51ED270B) >>> 0);
  const detailW = Math.max(0.3, strokeWidthMm * 0.7);
  const style = pageBorder ? frameStyle : "ninguno";

  // ---------- Marco ----------
  const frameItems = [];
  const emit = (arr, pb, w, fill = "none") => { const p = pb.toPath({ stroke, strokeWidthMm: w, fill }); if (p) arr.push(p); };
  const rect = (pb, x0, y0, x1, y1, rc) => {
    if (rc <= 0) { pb.moveTo(x0, y0).lineTo(x1, y0).lineTo(x1, y1).lineTo(x0, y1).close(); return; }
    pb.moveTo(x0 + rc, y0).lineTo(x1 - rc, y0).quadTo(x1, y0, x1, y0 + rc).lineTo(x1, y1 - rc).quadTo(x1, y1, x1 - rc, y1)
      .lineTo(x0 + rc, y1).quadTo(x0, y1, x0, y1 - rc).lineTo(x0, y0 + rc).quadTo(x0, y0, x0 + rc, y0).close();
  };
  let inset = 0; // distancia del margen al borde interior del marco
  if (style === "redondeado") {
    const pb = new PathBuilder(); rect(pb, m, m, page.wMm - m, page.hMm - m, 4); emit(frameItems, pb, mainW);
    if (includeFrames) { const p2 = new PathBuilder(); rect(p2, m + 2.5, m + 2.5, page.wMm - m - 2.5, page.hMm - m - 2.5, 2.4); emit(frameItems, p2, detailW); }
    inset = includeFrames ? 2.5 : 0;
  } else if (style === "doble") {
    const pb = new PathBuilder(); rect(pb, m, m, page.wMm - m, page.hMm - m, 0); emit(frameItems, pb, mainW);
    const p2 = new PathBuilder(); rect(p2, m + 3, m + 3, page.wMm - m - 3, page.hMm - m - 3, 0); emit(frameItems, p2, mainW);
    // Rombos en las esquinas, entre las dos líneas
    const d = new PathBuilder();
    for (const [x, y] of [[m + 1.5, m + 1.5], [page.wMm - m - 1.5, m + 1.5], [page.wMm - m - 1.5, page.hMm - m - 1.5], [m + 1.5, page.hMm - m - 1.5]]) {
      d.moveTo(x, y - 1.5).lineTo(x + 1.5, y).lineTo(x, y + 1.5).lineTo(x - 1.5, y).close();
    }
    emit(frameItems, d, detailW, stroke);
    inset = 3;
  } else if (style === "recinto") {
    // Recinto cuadrado con cuatro puertas en T (el mismo dibujo que el del yantra)
    const { outline, inner } = recintoPaths(page, m, { includeFrames });
    emit(frameItems, outline, mainW); if (includeFrames) emit(frameItems, inner, detailW);
    inset = RECINTO_DOOR + (includeFrames ? 2.5 : 0);
  } else if (style === "cordon") {
    // Dos líneas de trazo fino separadas 3 mm, con un rombo cada 3 mm entre ambas (como un cordón)
    const pb = new PathBuilder(); rect(pb, m, m, page.wMm - m, page.hMm - m, 2); emit(frameItems, pb, mainW);
    const x0 = m + 3, y0 = m + 3, x1 = page.wMm - m - 3, y1 = page.hMm - m - 3;
    const p2 = new PathBuilder(); rect(p2, x0, y0, x1, y1, 1); emit(frameItems, p2, detailW);
    const d = new PathBuilder(), rhomb = (x, y) => { d.moveTo(x, y - 0.55).lineTo(x + 0.55, y).lineTo(x, y + 0.55).lineTo(x - 0.55, y).close(); };
    const mid = m + 1.5;
    for (let x = m + 4.5; x <= page.wMm - m - 4.5; x += 3) { rhomb(x, mid); rhomb(x, page.hMm - mid); }
    for (let y = m + 4.5; y <= page.hMm - m - 4.5; y += 3) { rhomb(mid, y); rhomb(page.wMm - mid, y); }
    emit(frameItems, d, detailW, stroke);
    inset = 3;
  } else if (style === "ondas") {
    // Línea sinusoidal a lo largo de los cuatro lados, amplitud 1,4 mm, periodo 6 mm
    const amp = 1.4, per = 6, base = m + amp;
    const x0 = base, y0 = base, x1 = page.wMm - base, y1 = page.hMm - base;
    const pb = new PathBuilder(); pb.moveTo(x0, y0);
    const wave = (ax, ay, bx, by, nx, ny) => {
      const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len * 4));
      for (let i = 1; i <= n; i++) {
        const t = i / n, ph = Math.sin((2 * Math.PI * (len * t)) / per) * amp;
        pb.lineTo(ax + (bx - ax) * t + nx * ph, ay + (by - ay) * t + ny * ph);
      }
    };
    wave(x0, y0, x1, y0, 0, -1); wave(x1, y0, x1, y1, 1, 0); wave(x1, y1, x0, y1, 0, 1); wave(x0, y1, x0, y0, -1, 0);
    pb.close(); emit(frameItems, pb, mainW);
    inset = amp + 1;
  } else if (style === "gotas") {
    // Festón hacia dentro: arcos que bajan desde el rectángulo exterior, sin salir del margen
    const bump = 3.2, x0 = m, y0 = m, x1 = page.wMm - m, y1 = page.hMm - m;
    const pb = new PathBuilder(); pb.moveTo(x0, y0);
    const side = (ax, ay, bx, by, nx, ny) => {
      const len = Math.hypot(bx - ax, by - ay), n = Math.max(3, Math.round(len / (bump * 2)));
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
        const px = ax + (bx - ax) * tm + nx * bump, py = ay + (by - ay) * tm + ny * bump;
        pb.quadTo(px, py, ax + (bx - ax) * t1, ay + (by - ay) * t1);
      }
    };
    // Normales hacia dentro de la hoja (el festón usa las de fuera)
    side(x0, y0, x1, y0, 0, 1); side(x1, y0, x1, y1, -1, 0); side(x1, y1, x0, y1, 0, -1); side(x0, y1, x0, y0, 1, 0);
    pb.close(); emit(frameItems, pb, mainW);
    inset = bump + 1;
  } else if (style === "esquinas") {
    // Sólo ornamentos en las cuatro esquinas: un cuarto de flor cerrado. La hoja queda abierta.
    const L = 15, r0 = 5, cs = [[m, m, 0], [page.wMm - m, m, 1], [page.wMm - m, page.hMm - m, 2], [m, page.hMm - m, 3]];
    const pb = new PathBuilder(), veins = new PathBuilder();
    for (const [x, y, q] of cs) {
      const at = (r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)], a0 = (q * Math.PI) / 2, st = Math.PI / 6, kq = 1 / Math.cos(st / 2);
      pb.moveTo(x, y).lineTo(...at(r0, a0));
      for (let i = 0; i < 3; i++) pb.quadTo(...at(r0 * kq, a0 + (i + 0.5) * st), ...at(r0, a0 + (i + 1) * st));
      pb.close();
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * st, mid = a + st / 2; // pétalo: dos lados y punta
        pb.moveTo(...at(r0, a)).lineTo(...at(L * 0.72, a)).quadTo(...at(L * 0.9, a + st * 0.12), ...at(L, mid)).quadTo(...at(L * 0.9, a + st * 0.88), ...at(L * 0.72, a + st)).lineTo(...at(r0, a + st));
        veins.moveTo(...at(r0 + 2.2, mid)).lineTo(...at(L * 0.72, mid));
      }
    }
    emit(frameItems, pb, mainW); emit(frameItems, veins, detailW);
    inset = 2;
  } else if (style === "feston") {
    // Festones hacia afuera sobre un rectángulo interior; nunca salen del margen
    const bump = 4.5, x0 = m + bump, y0 = m + bump, x1 = page.wMm - m - bump, y1 = page.hMm - m - bump;
    const pb = new PathBuilder();
    const side = (ax, ay, bx, by, nx, ny) => {
      const len = Math.hypot(bx - ax, by - ay), n = Math.max(3, Math.round(len / (bump * 2)));
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
        const px = ax + (bx - ax) * tm + nx * bump, py = ay + (by - ay) * tm + ny * bump; // control en el margen: la curva queda dentro
        pb.quadTo(px, py, ax + (bx - ax) * t1, ay + (by - ay) * t1);
      }
    };
    pb.moveTo(x0, y0);
    side(x0, y0, x1, y0, 0, -1); side(x1, y0, x1, y1, 1, 0); side(x1, y1, x0, y1, 0, 1); side(x0, y1, x0, y0, -1, 0);
    pb.close();
    emit(frameItems, pb, mainW);
    if (includeFrames) { const p2 = new PathBuilder(); rect(p2, x0 + 2, y0 + 2, x1 - 2, y1 - 2, 0); emit(frameItems, p2, detailW); }
    inset = bump + (includeFrames ? 2 : 0);
  }

  // Área de contenido (y de recorte) dentro del marco
  const gap = 1.6 + spacing * 3;
  // Sin marco: holgura para las curvas de los motivos. Nunca menor que gap, porque el
  // recorte y la línea que cierra la trama se dibujan a «gap» por fuera del área útil
  const pad = style === "ninguno" ? Math.max(2, gap) : inset + gap;
  const A = { x0: m + pad, y0: m + pad, x1: page.wMm - m - pad, y1: page.hMm - m - pad };
  const aw = A.x1 - A.x0, ah = A.y1 - A.y0;
  const acx = (A.x0 + A.x1) / 2, acy = (A.y0 + A.y1) / 2;
  const maxR = Math.min(aw, ah) / 2;

  const sub = (x, y, r, extra = {}) => {
    const tmp = { page: doc.page, seed: doc.seed, meta: doc.meta, defs: doc.defs, body: [] };
    drawMandala(tmp, { ...opts, center: { x, y }, radius: r, pageBorder: false, _inner: true, ...extra });
    return tmp.body;
  };
  // Los mandalas pequeños llevan menos bandas y trazo fino: si no, se ven como manchas
  const miniOpts = (i, r = 20) => ({
    seed: ((seed >>> 0) + 7919 * (i + 1)) >>> 0,
    petals: [6, 8, 10, 12][Math.floor(rng() * 4)],
    complexity: 20,
    includeFrames: false,
    outlineMode: outlineMode || r < 30,
    maxBands: r < 16 ? 2 : r < 24 ? 3 : r < 32 ? 4 : undefined,
    detailSimplification: 0.7,
    strokeWidthMm: Math.max(0.3, strokeWidthMm * 0.75),
    centerArt: null,
    structure: undefined, // los mandalas pequeños usan la estructura clásica
    // Con la silueta de la página, todos los pequeños eran copias del grande: cada uno sortea la suya
    silhouette: undefined,
  });

  // ---------- Mandala(s) estructurales ----------
  const obstacles = [];  // círculos que el relleno no debe invadir
  const content = [];
  let clip = false;
  let fill = null;       // { minis: bool } si la composición rellena el espacio libre
  let fillPattern = null; // { kind, cx, cy, halo } trama de fondo («fondo decorado»)

  // «figura» y «anillos» sólo existen con su imagen; sin ella (estado guardado o enlace viejo)
  // se dibuja el mandala centrado en vez de fallar
  const mode = opts.figure ? "figura" : opts.figureRing ? "anillos"
    : (composition === "figura" || composition === "anillos") ? "centro" : composition;
  switch (mode) {
    case "anillos": {
      // Mandala con un anillo de la figura repetida: bandas clásicas por fuera, copias
      // grandes de la figura en medio (en espejo alterno) y la figura entera en el
      // medallón. Copias grandes y trazo grueso (versión "sello"): se pueden colorear.
      const ring = opts.figureRing;
      const R = maxR * 0.97;
      const rOut = R * (0.76 + rng() * 0.04);
      content.push(...sub(acx, acy, R, { maxBands: 3, centerArt: null }));
      const band = new PathBuilder();
      circle(band, acx, acy, rOut);
      emitTo(content, band, mainW, "#fff");
      const lineIn = rOut - Math.max(1.6, R * 0.025);
      const inner = new PathBuilder();
      circle(inner, acx, acy, lineIn);
      emitTo(content, inner, detailW);

      // Geometría exacta (resuelta con Wolfram): copia de alto h y ancho a·h, borde
      // interior a distancia d del centro. Cabe si
      //   a·h/2 ≤ d·tan(π/n)              (no invade la cuña de su vecina)
      //   (d + h)² + (a·h/2)² ≤ rExt²      (su esquina exterior no sale del anillo)
      // y el alto máximo es min(hTan, hIn):
      //   hTan = 2·rExt·t / √(4at + 4t² + a²(1+t²)),  t = tan(π/n)
      //   hIn  = 2·(√((4+a²)·rExt² − a²·rIn²) − 2·rIn) / (4+a²)
      // Se elige el n (6–12, par) que cubre más área n·a·h² sin bajar de un tamaño coloreable.
      const a = ring.w / ring.h;
      const rExt = lineIn - Math.max(1.2, R * 0.015), rInMin = R * 0.3;
      const hIn = (2 * (Math.sqrt((4 + a * a) * rExt * rExt - a * a * rInMin * rInMin) - 2 * rInMin)) / (4 + a * a);
      // Criterio: copias GRANDES primero (se colorean mejor). Se añaden copias sólo si
      // no encogen más de un 5 % respecto a la más grande posible; entre esas, la que
      // más área cubre (n·a·h²). Ej. figura alta (a = 0.6): 8 copias del mismo tamaño que 6.
      const cands = [6, 8, 10, 12].map(n => {
        const t = Math.tan(Math.PI / n);
        const hTan = (2 * rExt * t) / Math.sqrt(4 * a * t + 4 * t * t + a * a * (1 + t * t));
        const h = Math.min(hTan, hIn) * 0.94; // 6 % de holgura: las copias no se tocan
        return { n, h, t, cover: n * a * h * h };
      });
      const hMax = Math.max(...cands.map(c => c.h));
      const best = cands.filter(c => c.h >= hMax * 0.95).reduce((x, y) => (y.cover > x.cover ? y : x));
      const { n, h: sh, t } = best;
      const sw = a * sh;
      // Entre la posición más baja permitida y la que toca el anillo exterior: al medio
      const dMin = Math.max(rInMin, sw / (2 * t));
      const dMax = Math.sqrt(rExt * rExt - (sw / 2) ** 2) - sh;
      const d = Math.max(dMin, (dMin + dMax) / 2);
      const rm = d + sh / 2;
      const mirror = rng() < 0.6;
      for (let i = 0; i < n; i++) {
        const ang = (360 * i) / n;
        const x = acx + rm * Math.sin((ang * Math.PI) / 180), y = acy - rm * Math.cos((ang * Math.PI) / 180);
        const flip = mirror && i % 2 ? " scale(-1 1)" : "";
        content.push(`<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(2)})${flip}"><image href="${ring.href}" x="${(-sw / 2).toFixed(2)}" y="${(-sh / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sh.toFixed(2)}" preserveAspectRatio="none" /></g>`);
      }
      const rIn = d;
      // Huecos blancos entre copias y alrededor del medallón (si la figura trae su silueta cls)
      if (ring.cls) {
        content.push(...drawRingGaps({ cx: acx, cy: acy, rLo: d - Math.max(1.5, R * 0.02), rHi: rExt, n, rm, sw, sh, mirror,
          cls: ring.cls, fw: ring.w, fh: ring.h, seed, styleMode, outlineMode, stroke, mainW, detailW, weights: opts.motifs || SCATTER_THEMES[opts.background] || scatterWeights(opts.motifTheme, ring.theme), extraArt: opts.extraArt }));
      }
      // Mandala interior: núcleo propio del mandala. La figura sólo va al centro con opts.figureCenter
      // (una figura sola en un círculo se lee como una ilustración pegada, no como parte del mandala)
      const ri = rIn - Math.max(1.5, R * 0.02);
      content.push(...sub(acx, acy, ri, { maxBands: 2, centerArt: ring.centerHref && opts.figureCenter ? { type: "image", href: ring.centerHref, scale: 0.62, ...fitOf(ring) } : null }));
      obstacles.push({ x: acx, y: acy, r: R });
      fill = { minis: false };
      break;
    }
    case "figura": {
      const fw = scatterWeights(opts.motifTheme, opts.background, opts.figure.theme);
      content.push(...drawFigure({
        figure: opts.figure, A, seed, styleMode, outlineMode, stroke, mainW, detailW,
        weights: opts.motifs || (fw ? varyWeights(fw, seed) : null),
        fillInside: opts.figureFillInside ?? true, fillOutside: opts.figureFillOutside ?? true,
        density: opts.figureDensity ?? 0.3,
        sub: (x, y, r, i) => sub(x, y, r, miniOpts(i, r)),
      }));
      break;
    }
    case "fondo": {
      const rR = 0.88 + rng() * 0.05;
      if (PATTERN_THEMES.includes(opts.background)) {
        // Trama de fondo: el mandala algo menor deja ver más trama; un halo blanco con
        // contorno lo separa y cierra las celdas de la trama que lo rodean
        const R = maxR * (rR - 0.08);
        const halo = R + gap * 1.5;
        // Variante de la trama (tamaño de celda y ángulo): dos páginas con la misma
        // trama no salen idénticas
        fillPattern = { kind: opts.background, cx: acx, cy: acy, halo, variant: rng() };
        content.push(...sub(acx, acy, R));
        clip = true;
        break;
      }
      const R = maxR * rR;
      content.push(...sub(acx, acy, R));
      obstacles.push({ x: acx, y: acy, r: R });
      fill = { minis: false };
      break;
    }
    case "constelacion": {
      // opts.mainScale (mural): mandala principal más grande y centrado. El sorteo se
      // consume igual, para no alterar las páginas normales con la misma semilla.
      const rR = 0.7 + rng() * 0.08;
      const R = maxR * (opts.mainScale ?? rR);
      // En hojas verticales el mandala sube un poco y deja aire abajo para los pequeños
      const rOy = ah > aw * 1.15 ? -(ah / 2 - R) * (0.25 + rng() * 0.35) : 0;
      const oy = opts.mainScale ? 0 : rOy;
      content.push(...sub(acx, acy + oy, R));
      obstacles.push({ x: acx, y: acy + oy, r: R });
      fill = { minis: true };
      break;
    }
    case "esquinas": {
      // Cada mandala de esquina queda ENTERO dentro del área útil (centro a rq del borde, radio rq):
      // antes se centraba en la esquina y el recorte dejaba astillas junto al marco. Además no
      // puede pisar el disco central: su centro debe estar a R + rq del centro de la hoja.
      const R = maxR * 0.8;
      const dMax = Math.hypot(aw / 2, ah / 2) - R;
      let rq = Math.min(aw, ah) * 0.42;
      rq = Math.min(rq, aw / 2, ah / 2);
      // Reduce el radio hasta que el mandala de esquina no choque con el central ni salga del área
      while (rq > 12 && Math.hypot(aw / 2 - rq, ah / 2 - rq) < R + rq + gap) rq -= 0.5;
      if (rq > 12 && dMax > 0) {
        let i = 0;
        for (const [x, y] of [[A.x0 + rq, A.y0 + rq], [A.x1 - rq, A.y0 + rq], [A.x1 - rq, A.y1 - rq], [A.x0 + rq, A.y1 - rq]]) {
          content.push(...sub(x, y, rq, { ...miniOpts(i++, rq), seed: ((seed >>> 0) + 104729) >>> 0, complexity, outlineMode, strokeWidthMm, detailSimplification: opts.detailSimplification ?? 0.5 }));
          obstacles.push({ x, y, r: rq });
        }
      }
      content.push(...sub(acx, acy, R));
      obstacles.push({ x: acx, y: acy, r: R });
      clip = true;
      fill = { minis: false };
      break;
    }
    case "gigante": {
      // Recorte interior: el mandala desborda el marco y la página parece un acercamiento.
      // El radio supera la semidiagonal: el diseño cubre también las esquinas. Con un
      // radio menor sólo se recortaban las puntas de los pétalos exteriores y la página
      // parecía un mandala mal encuadrado, con esquinas vacías.
      const ox = aw * (rng() - 0.5) * 0.08, oy = ah * (rng() - 0.5) * 0.08;
      const R = Math.hypot(aw / 2 + Math.abs(ox), ah / 2 + Math.abs(oy)) * (1.04 + rng() * 0.12);
      content.push(...sub(acx + ox, acy + oy, R));
      clip = true;
      break;
    }
    case "medio": {
      // Medio mandala que nace del borde inferior (o superior): un amanecer.
      // Cabe a lo ancho (sólo lo corta la línea de base); si además se cortaba por los
      // lados, quedaba un fragmento sin forma reconocible.
      const top = rng() < 0.3;
      const y = top ? A.y0 : A.y1;
      const R = Math.min(aw * 0.48, ah * 0.62);
      content.push(...sub(acx, y, R));
      obstacles.push({ x: acx, y, r: R });
      clip = true;
      fill = { minis: true };
      break;
    }
    case "trama": {
      // Trama de página completa: un patrón continuo cubre toda la página sin centro focal.
      // Usa los PATTERN_THEMES (escamas, flor_vida, sol, ondas, mosaico) para crear una
      // textura uniforme tipo papel tapiz. Sin mandala central, solo el patrón.
      const patternKind = opts.background && PATTERN_THEMES.includes(opts.background)
        ? opts.background
        : PATTERN_THEMES[Math.floor(rng() * PATTERN_THEMES.length)];
      // Los rayos del «sol» convergen: sin nada en medio, el centro era una mancha negra
      const hub = patternKind === "sol" ? maxR * 0.3 : 0;
      fillPattern = { kind: patternKind, cx: acx, cy: acy, halo: hub && hub + gap, variant: rng() };
      if (hub) content.push(...sub(acx, acy, hub, miniOpts(0, hub)));
      clip = true;
      break;
    }
    default: {
      const R = maxR * 0.98; // el disco ocupa casi todo el espacio disponible
      // Hoja vertical (8.5×11, A4…): un disco deja franjas vacías arriba y abajo y la página
      // queda a medio llenar (~60 %). Con un tema de fondo, las franjas se completan
      const tall = ah > aw * 1.15 || aw > ah * 1.15;
      if (opts.background && tall) {
        if (PATTERN_THEMES.includes(opts.background)) {
          fillPattern = { kind: opts.background, cx: acx, cy: acy, halo: R + gap * 1.5, variant: rng() };
          clip = true;
        } else fill = { minis: false };
      }
      content.push(...sub(acx, acy, R));
      obstacles.push({ x: acx, y: acy, r: R });
    }
  }

  // ---------- Relleno del espacio libre ----------
  // motifs: los que el plan del libro repartió a esta página (motifDealer)
  const theme = opts.motifs || SCATTER_THEMES[opts.background] || scatterWeights(opts.motifTheme, opts.figureRing?.theme) || null;
  const fillItems = fill ? packFill({ A, obstacles, rng, gap, minis: fill.minis, style: styleMode, theme,
    outlineMode, stroke, mainW, detailW, sub, miniOpts, extraArt: opts.extraArt }) : [];
  if (fillPattern) fillItems.push(...drawPattern({ ...fillPattern, A, gap, stroke, mainW, detailW, outlineMode }));

  // ---------- Ensamblado ----------
  // El relleno va detrás: si un motivo roza el mandala, el blanco del mandala lo tapa.
  const body = [...fillItems, ...content];
  if (clip) {
    const id = `frameclip-${(seed >>> 0).toString(36)}-${doc.defs.length}`;
    doc.defs.push(`<clipPath id="${id}"><rect x="${A.x0 - gap + 0.01}" y="${A.y0 - gap + 0.01}" width="${aw + 2 * gap - 0.02}" height="${ah + 2 * gap - 0.02}" /></clipPath>`);
    doc.body.push(`<g clip-path="url(#${id})">`, ...body, `</g>`);
    // Sin marco, el recorte dejaba celdas abiertas en el borde: una línea las cierra
    if (style === "ninguno") {
      const pb = new PathBuilder();
      rect(pb, A.x0 - gap, A.y0 - gap, A.x1 + gap, A.y1 + gap, 0);
      emit(frameItems, pb, mainW);
    }
  } else {
    doc.body.push(...body);
  }
  doc.body.push(...frameItems);
  return doc;
}

function emitTo(arr, pb, w, fill = "none", stroke = "#000") {
  const p = pb.toPath({ stroke, strokeWidthMm: w, fill });
  if (p) arr.push(p);
}

// ---------- Empaquetado voraz de círculos ----------
function packFill({ A, obstacles, rng, gap, minis, style, theme = null, outlineMode, stroke, mainW, detailW, sub, miniOpts, extraArt = null }) {
  const step = 2;
  const pts = [];
  for (let y = A.y0 + step / 2; y < A.y1; y += step) {
    for (let x = A.x0 + step / 2; x < A.x1; x += step) {
      const jx = x + (rng() - 0.5) * step * 0.8, jy = y + (rng() - 0.5) * step * 0.8;
      // Distancia al borde del área (para motivos dentro del marco)
      let a = Math.min(jx - A.x0, A.x1 - jx, jy - A.y0, A.y1 - jy);
      for (const o of obstacles) a = Math.min(a, Math.hypot(jx - o.x, jy - o.y) - o.r - gap);
      pts.push({ x: jx, y: jy, a });
    }
  }
  const W = theme || FILLERS[style] || FILLERS.floral;
  const kinds = Object.keys(W);
  const pickKind = () => { let t = rng() * kinds.reduce((s, k) => s + W[k], 0); for (const k of kinds) { t -= W[k]; if (t <= 0) return k; } return kinds[0]; };

  const out = [];
  const main = new PathBuilder(), detail = new PathBuilder(), dots = new PathBuilder();
  const maxMini = minis ? 28 : 14; // mandalas de relleno más grandes
  const dotMin = outlineMode ? 3.2 : 1.6; // por debajo, confeti que estorba al colorear
  let miniCount = 0;
  for (let guard = 0; guard < 600; guard++) {
    let best = null, bestScore = 0;
    for (const p of pts) {
      if (p.a <= dotMin) continue;
      const s = Math.min(p.a, maxMini) * (0.8 + rng() * 0.4);
      if (s > bestScore) { bestScore = s; best = p; }
    }
    if (!best) break;
    // Radio del motivo: un poco de variedad para que no parezca una rejilla
    // 0.97: los puntos de control de las curvas sobresalen ~1 % del radio
    const r = Math.min(best.a, maxMini) * (minis ? 0.97 : 0.75 + rng() * 0.22);
    const rot = rng() * TAU;
    if (minis && r >= 13 && miniCount < 14) {
      out.push(...sub(best.x, best.y, r, miniOpts(miniCount++, r)));
    } else if (extraArt?.length && r >= EXTRA_MIN_R && rng() < EXTRA_SHARE) {
      out.push(extraImage(extraArt[Math.floor(rng() * extraArt.length)], best.x, best.y, r, rng() < 0.5));
    } else if (r >= 5.0) {
      const kind = pickKind();
      // Figuras con «arriba» casi derechas: cabeza abajo se leen como un error
      const up = UPRIGHT[kind];
      drawFiller(kind, main, detail, best.x, best.y, r, up === undefined ? rot : up + (rot - Math.PI) * 0.12, rng, !outlineMode);
    } else if (r >= 3.0) {
      // El sorteo es el mismo con o sin tema: el tema sólo cambia la figura pequeña
      const small = rng() < 0.5 ? "ring" : (rng() < 0.5 ? "heart" : "star");
      drawFiller(theme && small !== "ring" ? (theme.star ? "star" : theme.heart ? "heart" : theme.egg ? "egg" : "drop") : small, main, detail, best.x, best.y, r, rot, rng, false);
    } else {
      circle(dots, best.x, best.y, Math.max(0.55, r * 0.5));
    }
    const ob = { x: best.x, y: best.y, r };
    for (const p of pts) if (p.a > 0) p.a = Math.min(p.a, Math.hypot(p.x - ob.x, p.y - ob.y) - ob.r - gap);
  }
  const push = (pb, w, fill) => { const p = pb.toPath({ stroke, strokeWidthMm: w, fill }); if (p) out.push(p); };
  push(main, mainW, "#fff");
  push(detail, detailW, "none");
  push(dots, 0.2, stroke); // puntos sólidos: decoran sin crear celdas diminutas
  return out;
}

export function circle(pb, x, y, rad) {
  const n = 8, k = (4 / 3) * Math.tan(Math.PI / (2 * n)) * rad;
  pb.moveTo(x + rad, y);
  for (let i = 0; i < n; i++) {
    const a0 = (i * TAU) / n, a1 = ((i + 1) * TAU) / n;
    pb.cubicTo(x + rad * Math.cos(a0) - k * Math.sin(a0), y + rad * Math.sin(a0) + k * Math.cos(a0),
      x + rad * Math.cos(a1) + k * Math.sin(a1), y + rad * Math.sin(a1) - k * Math.cos(a1),
      x + rad * Math.cos(a1), y + rad * Math.sin(a1));
  }
  pb.close();
}

// Giro base de las figuras que tienen un «arriba» (el pájaro está dibujado con la cabeza en +v)
export const UPRIGHT = { tulip: 0, drop: 0, crown: 0, shell: 0, butterfly: 0, bird: Math.PI, palm: 0, fern: 0, egg: 0, mushroom: 0, acorn: 0, pine: 0, flame: 0, gem: 0, lotus: 0, ankh: 0, pyramid: 0, scarab: 0, nopal: 0, chili: 0, orchid: 0, fan: 0, lantern: 0, cloud: 0, seigaiha: 0, ...Object.fromEntries(Object.keys(MOTIFS).map(k => [k, 0])) };

// Motivos en coordenadas locales (u, v) ∈ [-1, 1], escalados a r y girados rot
export function drawFiller(kind, main, detail, x, y, r, rot, rng, withDetail) {
  // Formas con partes finas: si el motivo es pequeño, sus celdas no se podrían colorear; se sustituyen
  if ((kind === "palm" || kind === "fern") && r < 7.5) kind = "leaf";
  else if (kind === "footprint" && r < 5) kind = "leaf";
  else if (kind === "pterosaur" && r < 4.5) kind = "leaf";
  else if (kind === "snowflake" && r < 7) kind = "star"; // las ramas no se podrían colorear
  else if (kind === "ankh" && r < 5.5) kind = "drop";
  else if (kind === "lotus" && r < 5) kind = "tulip";
  else if (kind === "scarab" && r < 5.5) kind = "gem";
  else if (kind === "orchid" && r < 5) kind = "clover";
  else if (kind === "marigold" && r < 4.5) kind = "daisy";
  else if (kind === "nopal" && r < 5) kind = "leaf";
  else if ((kind === "fan" || kind === "lantern" || kind === "seigaiha") && r < 5) kind = "cloud";
  if (MOTIFS[kind] && r < MOTIFS[kind].min) kind = MOTIFS[kind].alt;
  const c = Math.cos(rot), s = Math.sin(rot);
  const T = (u, v) => [x + r * (u * c - v * s), y + r * (u * s + v * c)];
  const M = (pb, u, v) => pb.moveTo(...T(u, v));
  const L = (pb, u, v) => pb.lineTo(...T(u, v));
  const Q = (pb, u1, v1, u, v) => pb.quadTo(...T(u1, v1), ...T(u, v));
  const C = (pb, u1, v1, u2, v2, u, v) => pb.cubicTo(...T(u1, v1), ...T(u2, v2), ...T(u, v));
  const big = withDetail && r > 7;

  if (MOTIFS[kind]) {
    drawMotif(MOTIFS[kind], main, detail, { M, L, Q, C, O: (pb, u, v, k) => circle(pb, ...T(u, v), r * k) }, withDetail && r > 7.5);
  } else if (kind === "daisy") {
    const n = 5 + Math.floor(rng() * 4), rc = 0.3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, w = Math.PI / n * 0.95;
      const p = (rr, aa) => [rr * Math.cos(aa), rr * Math.sin(aa)];
      M(main, ...p(rc * 0.9, a - w * 0.8));
      C(main, ...p(0.85, a - w * 1.25), ...p(1.02, a - w * 0.5), ...p(1.0, a));
      C(main, ...p(1.02, a + w * 0.5), ...p(0.85, a + w * 1.25), ...p(rc * 0.9, a + w * 0.8));
      main.close();
      if (big) { M(detail, ...p(rc + 0.12, a)); L(detail, ...p(0.72, a)); }
    }
    circle(main, x, y, r * rc);
    if (big) circle(detail, x, y, r * rc * 0.45);
  } else if (kind === "heart") {
    M(main, 0, 0.85);
    C(main, -0.55, 0.45, -1.0, 0.05, -0.92, -0.42);
    C(main, -0.82, -0.95, -0.15, -0.95, 0, -0.45);
    C(main, 0.15, -0.95, 0.82, -0.95, 0.92, -0.42);
    C(main, 1.0, 0.05, 0.55, 0.45, 0, 0.85);
    main.close();
    if (big) {
      M(detail, 0, 0.5);
      C(detail, -0.32, 0.26, -0.6, 0.02, -0.55, -0.27);
      C(detail, -0.48, -0.58, -0.1, -0.58, 0, -0.22);
      C(detail, 0.1, -0.58, 0.48, -0.58, 0.55, -0.27);
      C(detail, 0.6, 0.02, 0.32, 0.26, 0, 0.5);
      detail.close();
    }
  } else if (kind === "star") {
    const n = 5, ri = 0.45;
    for (let i = 0; i <= 2 * n; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? ri : 0.98;
      (i === 0 ? M : L)(main, rr * Math.cos(a), rr * Math.sin(a));
    }
    main.close();
    if (big) {
      for (let i = 0; i <= 2 * n; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? ri * 0.5 : 0.5;
        (i === 0 ? M : L)(detail, rr * Math.cos(a), rr * Math.sin(a));
      }
      detail.close();
    }
  } else if (kind === "sun") {
    const n = 8 + 2 * Math.floor(rng() * 3), ri = 0.55;
    for (let i = 0; i <= 2 * n; i++) {
      const a = (i * Math.PI) / n, rr = i % 2 ? ri : 0.98;
      (i === 0 ? M : L)(main, rr * Math.cos(a), rr * Math.sin(a));
    }
    main.close();
    circle(main, x, y, r * ri * 0.82);
    if (big) circle(detail, x, y, r * ri * 0.42);
  } else if (kind === "leaf") {
    // Hoja lanceolada con nervio central (y nervaduras si hay sitio)
    M(main, 0, 0.98);
    C(main, -0.72, 0.45, -0.62, -0.45, 0, -0.98);
    C(main, 0.62, -0.45, 0.72, 0.45, 0, 0.98);
    main.close();
    if (big) {
      M(detail, 0, 0.8); L(detail, 0, -0.72);
      for (const t of [0.35, -0.05, -0.4]) for (const sd of [-1, 1]) { M(detail, 0, t); L(detail, sd * 0.32, t - 0.28); }
    }
  } else if (kind === "egg") {
    // Huevo con grieta en zigzag
    M(main, 0, -0.95);
    C(main, 0.72, -0.95, 0.82, 0.2, 0.5, 0.7);
    C(main, 0.3, 1.0, -0.3, 1.0, -0.5, 0.7);
    C(main, -0.82, 0.2, -0.72, -0.95, 0, -0.95);
    main.close();
    if (big) {
      M(detail, -0.74, 0.05);
      for (const [u, v] of [[-0.4, -0.22], [-0.05, 0.08], [0.3, -0.22], [0.72, 0.05]]) L(detail, u, v);
    }
  } else if (kind === "palm") {
    // Palmera: tronco curvo y cinco frondas en abanico, caídas hacia los lados
    const lf = (bx, by, tx, ty, wid) => {
      const dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy) || 1, nx = (-dy / d) * wid * 2, ny = (dx / d) * wid * 2, mx = (bx + tx) / 2, my = (by + ty) / 2;
      M(main, bx, by); Q(main, mx + nx, my + ny, tx, ty); Q(main, mx - nx, my - ny, bx, by); main.close();
      if (big) { M(detail, bx, by); L(detail, tx, ty); }
    };
    M(main, -0.1, 0.98); C(main, -0.06, 0.5, -0.12, 0.1, -0.05, -0.25); L(main, 0.06, -0.25); C(main, 0.12, 0.1, 0.06, 0.5, 0.1, 0.98); main.close();
    for (const a of [-78, -40, 0, 40, 78]) {
      const t = (a * Math.PI) / 180, drop = 0.3 * (Math.abs(a) / 78);
      lf(0, -0.25, 0.8 * Math.sin(t), -0.25 - 0.8 * Math.cos(t) + drop, 0.17);
    }
  } else if (kind === "fern") {
    // Helecho: tallo curvo con cuatro pares de pinnas
    const sx = (t) => 0.1 * Math.sin(2.2 * t), sy = (t) => 0.95 - 1.9 * t;
    M(main, sx(0), sy(0));
    for (let i = 1; i <= 10; i++) L(main, sx(i / 10), sy(i / 10));
    for (const t of [0.22, 0.42, 0.62, 0.82]) for (const sd of [-1, 1]) {
      const bx = sx(t), by = sy(t), len = 0.62 * (1 - 0.55 * t), a = (60 * Math.PI) / 180, tx = bx + sd * len * Math.sin(a), ty = by - len * Math.cos(a);
      const dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy), nx = (-dy / d) * 0.26, ny = (dx / d) * 0.26;
      M(main, bx, by); Q(main, (bx + tx) / 2 + nx, (by + ty) / 2 + ny, tx, ty); Q(main, (bx + tx) / 2 - nx, (by + ty) / 2 - ny, bx, by); main.close();
    }
  } else if (kind === "footprint") {
    // Huella de dinosaurio de tres dedos
    const toe = (a) => {
      const t = (a * Math.PI) / 180, bx = 0, by = 0.3, tx = Math.sin(t) * 0.95, ty = 0.3 - Math.cos(t) * 0.95;
      const dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy), nx = (-dy / d) * 0.3, ny = (dx / d) * 0.3;
      M(main, bx, by); Q(main, (bx + tx) / 2 + nx, (by + ty) / 2 + ny, tx, ty); Q(main, (bx + tx) / 2 - nx, (by + ty) / 2 - ny, bx, by); main.close();
    };
    for (const a of [-36, 0, 36]) toe(a);
    M(main, 0.33, 0.55); C(main, 0.33, 0.95, -0.33, 0.95, -0.33, 0.55); C(main, -0.33, 0.28, 0.33, 0.28, 0.33, 0.55); main.close();
  } else if (kind === "pterosaur") {
    // Pterosaurio visto desde arriba: alas membranosas con borde festoneado y cola corta
    const half = [[0.1, -0.65], [0.14, -0.28], [0.62, -0.48], [1.0, -0.08], [0.72, -0.02], [0.58, 0.14], [0.4, 0.02], [0.22, 0.2], [0.14, 0.5]];
    M(main, 0, -0.92);
    for (const [u, v] of half) L(main, u, v);
    L(main, 0, 0.95);
    for (const [u, v] of [...half].reverse()) L(main, -u, v);
    main.close();
    if (big) { M(detail, 0.14, -0.28); L(detail, 1.0, -0.08); M(detail, 0.14, -0.28); L(detail, 0.72, -0.02); M(detail, -0.14, -0.28); L(detail, -1.0, -0.08); M(detail, -0.14, -0.28); L(detail, -0.72, -0.02); }
  } else if (kind === "crescent") {
    // Luna creciente: arco exterior y arco interior desplazado
    M(main, 0.15, -0.95);
    C(main, -1.15, -0.95, -1.15, 0.95, 0.15, 0.95);
    C(main, -0.55, 0.62, -0.55, -0.62, 0.15, -0.95);
    main.close();
    if (big && r > 13) { const [sx, sy] = T(0.45, -0.35); circle(detail, sx, sy, r * 0.13); } // si no, celda < 6 mm²
  } else if (kind === "drop") {
    // Gota con punta arriba y gota interior
    const drop = (pb, k, dy) => {
      M(pb, 0, -0.98 * k + dy);
      C(pb, 0.35 * k, -0.5 * k + dy, 0.8 * k, 0.0 + dy, 0.62 * k, 0.48 * k + dy);
      C(pb, 0.45 * k, 0.98 * k + dy, -0.45 * k, 0.98 * k + dy, -0.62 * k, 0.48 * k + dy);
      C(pb, -0.8 * k, 0.0 + dy, -0.35 * k, -0.5 * k + dy, 0, -0.98 * k + dy);
      pb.close();
    };
    drop(main, 1, 0);
    if (big) drop(detail, 0.45, 0.25);
  } else if (kind === "tulip") {
    // Tulipán: copa con tres puntas
    M(main, -0.6, -0.15);
    C(main, -0.65, 0.5, -0.32, 0.9, 0, 0.9);
    C(main, 0.32, 0.9, 0.65, 0.5, 0.6, -0.15);
    L(main, 0.36, -0.85); L(main, 0.15, -0.3); L(main, 0, -0.95); L(main, -0.15, -0.3); L(main, -0.36, -0.85);
    main.close();
    if (big) { M(detail, 0, 0.7); C(detail, -0.25, 0.4, -0.2, 0.05, 0, -0.3); C(detail, 0.2, 0.05, 0.25, 0.4, 0, 0.7); detail.close(); }
  } else if (kind === "clover") {
    // Trébol de cuatro hojas en corazón, sin cruces de línea
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4, p = (u, v) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
      M(main, ...p(0.12, 0));
      C(main, ...p(0.35, -0.55), ...p(1.0, -0.55), ...p(0.92, -0.08));
      C(main, ...p(0.9, 0.02), ...p(0.86, 0.02), ...p(0.88, 0.08));
      C(main, ...p(1.0, 0.55), ...p(0.35, 0.55), ...p(0.12, 0));
      main.close();
    }
  } else if (kind === "butterfly") {
    // Mariposa (cabeza en v = -0.45): cuerpo-cápsula y cuatro alas que nacen de su borde,
    // sin líneas que lo crucen; manchas redondas en las alas si hay sitio.
    M(main, -0.07, -0.4); C(main, -0.07, -0.52, 0.07, -0.52, 0.07, -0.4);
    L(main, 0.07, 0.5); C(main, 0.07, 0.62, -0.07, 0.62, -0.07, 0.5);
    main.close();
    for (const sd of [-1, 1]) {
      M(main, sd * 0.07, -0.28);
      C(main, sd * 0.35, -0.78, sd * 1.0, -0.88, sd * 0.95, -0.38);
      C(main, sd * 0.92, -0.06, sd * 0.5, 0.02, sd * 0.07, 0.02);
      M(main, sd * 0.07, 0.06);
      C(main, sd * 0.55, 0.0, sd * 0.88, 0.3, sd * 0.72, 0.6);
      C(main, sd * 0.56, 0.86, sd * 0.2, 0.72, sd * 0.07, 0.42);
      M(main, sd * 0.03, -0.49); Q(main, sd * 0.15, -0.76, sd * 0.3, -0.86);
      if (big) {
        circle(detail, ...T(sd * 0.56, -0.42), r * 0.16);
        circle(detail, ...T(sd * 0.47, 0.38), r * 0.13);
      }
    }
  } else if (kind === "feather") {
    // Pluma: raquis central con barbas laterales
    M(main, 0, 0.95);
    C(main, -0.15, 0.7, -0.25, 0.3, -0.2, -0.2);
    C(main, -0.15, -0.6, -0.05, -0.85, 0, -0.95);
    C(main, 0.05, -0.85, 0.15, -0.6, 0.2, -0.2);
    C(main, 0.25, 0.3, 0.15, 0.7, 0, 0.95);
    main.close();
    if (big) {
      // Raquis central
      M(detail, 0, 0.85); L(detail, 0, -0.85);
      // Barbas laterales: cortas y lejos de la punta, para no salirse del contorno
      for (const t of [0.55, 0.25, -0.05, -0.3]) {
        M(detail, 0, t); L(detail, -0.13, t - 0.12);
        M(detail, 0, t); L(detail, 0.13, t - 0.12);
      }
    }
  } else if (kind === "shell") {
    // Vieira (v hacia abajo = bisagra): abanico con orejas; las costillas nacen de la bisagra
    // y terminan justo sobre el contorno, para que cada gajo quede cerrado.
    const dome = [[-0.88, 0.12], [-0.95, -0.55], [-0.45, -0.92], [0, -0.92], [0.45, -0.92], [0.95, -0.55], [0.88, 0.12]];
    const hinge = [0, 0.58];
    M(main, ...dome[0]);
    C(main, ...dome[1], ...dome[2], ...dome[3]);
    C(main, ...dome[4], ...dome[5], ...dome[6]);
    L(main, 0.22, 0.58); L(main, 0.42, 0.88); L(main, -0.42, 0.88); L(main, -0.22, 0.58);
    main.close();
    M(main, -0.22, 0.58); L(main, 0.22, 0.58);
    if (big) {
      const bez = (q0, q1, q2, q3, t) => q0.map((_, k) => (1 - t) ** 3 * q0[k] + 3 * (1 - t) ** 2 * t * q1[k] + 3 * (1 - t) * t * t * q2[k] + t ** 3 * q3[k]);
      for (const [seg, t] of [[0, 0.3], [0, 0.7], [1, 0.3], [1, 0.7]]) {
        const q = seg ? dome.slice(3, 7) : dome.slice(0, 4);
        M(detail, ...hinge); L(detail, ...bez(...q, t));
      }
      M(detail, ...hinge); L(detail, ...dome[3]);
    }
  } else if (kind === "bird") {
    // Pájaro estilizado: cuerpo, alas y cola
    // Cuerpo
    M(main, 0, 0.4);
    C(main, -0.3, 0.3, -0.4, 0, -0.3, -0.3);
    C(main, -0.2, -0.5, 0.2, -0.5, 0.3, -0.3);
    C(main, 0.4, 0, 0.3, 0.3, 0, 0.4);
    main.close();
    // Cabeza
    circle(main, ...T(0.25, 0.35), r * 0.15);
    if (big) {
      // Alas extendidas
      M(detail, -0.2, 0.1);
      C(detail, -0.6, 0.3, -0.9, 0.1, -0.85, -0.1);
      C(detail, -0.8, -0.2, -0.5, -0.1, -0.2, 0);
      M(detail, 0.2, 0.1);
      C(detail, 0.6, 0.3, 0.9, 0.1, 0.85, -0.1);
      C(detail, 0.8, -0.2, 0.5, -0.1, 0.2, 0);
      // Cola
      M(detail, -0.25, -0.4); L(detail, -0.4, -0.7);
      M(detail, 0, -0.45); L(detail, 0, -0.75);
      M(detail, 0.25, -0.4); L(detail, 0.4, -0.7);
    }
  } else if (kind === "crown") {
    // Corona (v hacia abajo = base): tres puntas con bola, una sola banda (dos líneas paralelas
    // juntas dejaban una franja imposible de colorear) y una joya central si hay sitio.
    M(main, -0.7, 0.5); L(main, -0.7, -0.05); L(main, -0.85, -0.6); L(main, -0.38, -0.18);
    L(main, 0, -0.75); L(main, 0.38, -0.18); L(main, 0.85, -0.6); L(main, 0.7, -0.05); L(main, 0.7, 0.5);
    main.close();
    M(main, -0.7, 0.15); L(main, 0.7, 0.15);
    for (const [ux, uy] of [[-0.85, -0.6], [0, -0.75], [0.85, -0.6]]) circle(main, ...T(ux, uy - 0.1), r * 0.1);
    if (big) circle(detail, ...T(0, 0.33), r * 0.11);
  } else if (kind === "fish") {
    // Pez: cuerpo y cola en un solo contorno; agalla si hay sitio
    M(main, 0.95, 0);
    C(main, 0.55, -0.62, -0.2, -0.6, -0.5, -0.08);
    L(main, -0.95, -0.55); Q(main, -0.72, 0, -0.95, 0.55); L(main, -0.5, 0.08);
    C(main, -0.2, 0.6, 0.55, 0.62, 0.95, 0);
    main.close();
    if (big) { M(detail, 0.3, -0.36); Q(detail, 0.14, 0, 0.3, 0.36); }
    if (big && r > 16) circle(detail, ...T(0.62, -0.12), r * 0.09); // ojo: celda ≥ 6 mm²
  } else if (kind === "starfish") {
    // Estrella de mar: cinco brazos redondeados; nervio en cada brazo si hay sitio
    const n = 5, P = (rr, a) => [rr * Math.cos(a), rr * Math.sin(a)];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * TAU) / n, h = Math.PI / n;
      if (i === 0) M(main, ...P(0.42, a - h));
      Q(main, ...P(0.58, a - h * 0.45), ...P(0.84, a - 0.13));
      Q(main, ...P(1.04, a), ...P(0.84, a + 0.13));
      Q(main, ...P(0.58, a + h * 0.45), ...P(0.42, a + h));
    }
    main.close();
    if (big) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * TAU) / n; M(detail, 0, 0); L(detail, ...P(0.72, a)); }
  } else if (kind === "bubble") {
    // Burbujas: tres círculos que no se tocan
    circle(main, ...T(-0.25, 0.25), r * 0.62);
    // Las burbujas menores sólo si su celda se puede colorear (≥ 6 mm²)
    if (r >= 5) circle(main, ...T(0.47, -0.45), r * 0.32);
    if (r >= 9) circle(main, ...T(0.62, 0.42), r * 0.2);
    if (big) { const [hx, hy] = T(-0.25, 0.25); circle(detail, hx, hy, r * 0.3); }
  } else if (kind === "planet") {
    // Planeta con anillo inclinado
    circle(main, x, y, r * 0.58);
    const ring = (rx, ry) => { const n = 28; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; (i ? L : M)(main, rx * Math.cos(a) * 0.94 + ry * Math.sin(a) * 0.34, -rx * Math.cos(a) * 0.34 + ry * Math.sin(a) * 0.94); } main.close(); };
    ring(0.98, 0.3);
  } else if (kind === "gem") {
    // Gema tallada: mesa, corona y pabellón
    M(main, -0.5, -0.8); L(main, 0.5, -0.8); L(main, 0.95, -0.25); L(main, 0, 0.95); L(main, -0.95, -0.25);
    main.close();
    // Facetas sólo arriba: líneas que convergen en la punta dejaban cuñas sin espacio para colorear
    if (big) { M(detail, -0.95, -0.25); L(detail, 0.95, -0.25); M(detail, -0.5, -0.8); L(detail, -0.3, -0.25); M(detail, 0.5, -0.8); L(detail, 0.3, -0.25); }
  } else if (kind === "flame") {
    // Llama con dos lenguas y llama interior
    M(main, 0, 0.95);
    C(main, -0.8, 0.9, -0.8, 0, -0.35, -0.45);
    C(main, -0.3, -0.15, -0.15, -0.1, -0.1, -0.15);
    C(main, -0.2, -0.55, 0.05, -0.8, 0.2, -0.98);
    C(main, 0.2, -0.6, 0.45, -0.5, 0.5, -0.25);
    C(main, 0.85, 0.2, 0.75, 0.9, 0, 0.95);
    main.close();
    if (big) { M(detail, 0, 0.72); C(detail, -0.4, 0.66, -0.35, 0.2, 0, -0.1); C(detail, 0.35, 0.2, 0.4, 0.66, 0, 0.72); detail.close(); }
  } else if (kind === "mushroom") {
    // Seta: sombrero y pie separados por una línea; motas si hay sitio
    M(main, -0.95, 0.05); C(main, -0.95, -0.9, 0.95, -0.9, 0.95, 0.05);
    L(main, 0.3, 0.05); L(main, 0.32, 0.8); Q(main, 0, 0.98, -0.32, 0.8); L(main, -0.3, 0.05);
    main.close();
    M(main, -0.3, 0.05); L(main, 0.3, 0.05);
    if (big && r > 12) for (const [u, v] of [[-0.45, -0.3], [0.1, -0.5], [0.5, -0.2]]) circle(detail, ...T(u, v), r * 0.12);
  } else if (kind === "acorn") {
    // Bellota: fruto y caperuza
    // Un solo contorno y una línea de separación (dos contornos superpuestos dejaban
    // líneas dobles: celdas de ancho cero)
    M(main, -0.72, -0.15); C(main, -0.72, -0.78, 0.72, -0.78, 0.72, -0.15); L(main, 0.55, -0.15);
    C(main, 0.6, 0.5, 0.2, 0.9, 0, 0.98); C(main, -0.2, 0.9, -0.6, 0.5, -0.55, -0.15);
    main.close();
    M(main, -0.55, -0.15); L(main, 0.55, -0.15);
  } else if (kind === "snowflake") {
    // Copo de nieve: seis brazos con ramas, en un solo contorno
    const P = (rr, deg) => { const a = (deg * Math.PI) / 180; return [rr * Math.sin(a), -rr * Math.cos(a)]; };
    for (let i = 0; i < 6; i++) {
      const a = i * 60;
      const pts = [[0.32, a - 30], [0.55, a - 9], [0.8, a - 20], [0.72, a - 6], [0.98, a], [0.72, a + 6], [0.8, a + 20], [0.55, a + 9]];
      pts.forEach(([rr, d], k) => (i === 0 && k === 0 ? M : L)(main, ...P(rr, d)));
    }
    main.close();
    if (big) circle(detail, x, y, r * 0.18);
  } else if (kind === "pine") {
    // Pino de tres pisos con tronco
    const half = [[0.45, -0.45], [0.25, -0.45], [0.65, 0.05], [0.4, 0.05], [0.85, 0.6], [0.2, 0.6], [0.2, 0.95]];
    M(main, 0, -0.98);
    for (const [u, v] of half) L(main, u, v);
    for (const [u, v] of [...half].reverse()) L(main, -u, v);
    main.close();
    if (big) { M(detail, -0.25, -0.45); L(detail, 0.25, -0.45); M(detail, -0.4, 0.05); L(detail, 0.4, 0.05); }
  } else if (kind === "ankh") {
    // Cruz ansada: contorno y ojo del asa
    M(main, -0.1, 0.02); C(main, -0.75, -0.3, -0.6, -0.98, 0, -0.98); C(main, 0.6, -0.98, 0.75, -0.3, 0.1, 0.02);
    L(main, 0.72, -0.06); L(main, 0.72, 0.36); L(main, 0.15, 0.28); L(main, 0.26, 0.98); L(main, -0.26, 0.98); L(main, -0.15, 0.28); L(main, -0.72, 0.36); L(main, -0.72, -0.06); main.close();
    M(main, 0, -0.18); C(main, -0.38, -0.42, -0.32, -0.74, 0, -0.74); C(main, 0.32, -0.74, 0.38, -0.42, 0, -0.18); main.close();
  } else if (kind === "lotus") {
    // Loto de perfil: pétalo central y dos parejas que asoman detrás
    M(main, 0, 0.7); C(main, -0.42, 0.3, -0.36, -0.4, 0, -0.9); C(main, 0.36, -0.4, 0.42, 0.3, 0, 0.7); main.close();
    for (const sd of [-1, 1]) {
      M(main, sd * 0.26, -0.3); Q(main, sd * 0.42, -0.6, sd * 0.62, -0.72); C(main, sd * 0.78, -0.1, sd * 0.5, 0.45, 0, 0.7);
      M(main, sd * 0.68, -0.2); Q(main, sd * 0.84, -0.3, sd * 0.99, -0.26); C(main, sd * 0.96, 0.3, sd * 0.55, 0.68, 0, 0.7);
    }
    if (big) { M(detail, 0, 0.4); L(detail, 0, -0.5); }
  } else if (kind === "pyramid") {
    // Pirámide con su cara en sombra
    M(main, -0.1, -0.8); L(main, 0.95, 0.75); L(main, -0.95, 0.75); main.close();
    M(main, -0.1, -0.8); L(main, 0.3, 0.75);
    if (big) { M(detail, -0.38, -0.29); L(detail, 0.03, -0.29); M(detail, -0.66, 0.23); L(detail, 0.17, 0.23); }
  } else if (kind === "scarab") {
    // Escarabajo: cabeza, tórax y élitros, con tres pares de patas
    M(main, -0.52, -0.2); C(main, -0.62, 0.5, -0.35, 0.95, 0, 0.95); C(main, 0.35, 0.95, 0.62, 0.5, 0.52, -0.2);
    C(main, 0.45, -0.62, 0.2, -0.66, 0, -0.66); C(main, -0.2, -0.66, -0.45, -0.62, -0.52, -0.2); main.close();
    M(main, -0.52, -0.2); Q(main, 0, -0.02, 0.52, -0.2); M(main, 0, -0.11); L(main, 0, 0.95);
    M(main, -0.27, -0.64); C(main, -0.24, -1.02, 0.24, -1.02, 0.27, -0.64);
    for (const sd of [-1, 1]) { M(main, sd * 0.5, -0.35); Q(main, sd * 0.85, -0.45, sd * 0.8, -0.85); M(main, sd * 0.56, 0.15); L(main, sd * 0.92, 0.1); M(main, sd * 0.5, 0.5); Q(main, sd * 0.85, 0.55, sd * 0.8, 0.92); }
  } else if (kind === "marigold") {
    // Cempasúchil: dos coronas onduladas y botón
    const crown = (R, n, k) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, p = (q, t) => [q * Math.cos(t), q * Math.sin(t)]; if (!i) M(main, ...p(R, a)); C(main, ...p(R * k, a), ...p(R * k, b), ...p(R, b)); } main.close(); };
    crown(0.78, 9, 1.3); crown(0.44, 7, 1.36);
    if (big) circle(detail, x, y, r * 0.2);
  } else if (kind === "nopal") {
    // Nopal: penca grande y dos pencas que nacen de ella
    const pad = (u, v, a, b, t) => { const c = Math.cos(t), s = Math.sin(t), k = 0.5523, p = (X, Y) => [u + X * c - Y * s, v + X * s + Y * c]; M(main, ...p(a, 0)); C(main, ...p(a, b * k), ...p(a * k, b), ...p(0, b)); C(main, ...p(-a * k, b), ...p(-a, b * k), ...p(-a, 0)); C(main, ...p(-a, -b * k), ...p(-a * k, -b), ...p(0, -b)); C(main, ...p(a * k, -b), ...p(a, -b * k), ...p(a, 0)); main.close(); };
    pad(0, 0.46, 0.43, 0.5, 0); pad(-0.46, -0.4, 0.3, 0.45, -0.5); pad(0.46, -0.4, 0.3, 0.45, 0.5);
    if (big) for (const [u, v] of [[0, 0.3], [-0.14, 0.6], [0.16, 0.58], [-0.48, -0.42], [0.48, -0.42]]) { M(detail, u - 0.05, v - 0.05); L(detail, u + 0.05, v + 0.05); M(detail, u + 0.05, v - 0.05); L(detail, u - 0.05, v + 0.05); }
  } else if (kind === "chili") {
    // Chile: fruto curvo, cáliz y rabillo
    M(main, -0.42, -0.42); C(main, -0.62, 0.3, -0.2, 0.9, 0.72, 0.92); C(main, 0.34, 0.6, 0.36, 0.1, 0.34, -0.42); main.close();
    M(main, -0.42, -0.42); C(main, -0.38, -0.8, 0.3, -0.8, 0.34, -0.42);
    M(main, -0.02, -0.7); Q(main, 0, -0.9, 0.18, -0.98);
    if (big) { M(detail, -0.2, -0.15); Q(detail, -0.2, 0.3, 0.1, 0.58); }
  } else if (kind === "coffee") {
    // Grano de café con su surco
    M(main, 0, -0.95); C(main, 0.86, -0.95, 0.86, 0.95, 0, 0.95); C(main, -0.86, 0.95, -0.86, -0.95, 0, -0.95); main.close();
    M(main, 0, -0.95); C(main, -0.42, -0.3, 0.42, 0.3, 0, 0.95);
  } else if (kind === "orchid") {
    // Orquídea: sépalo, dos pétalos anchos, labelo y columna
    M(main, -0.16, -0.12); C(main, -0.4, -0.5, -0.2, -0.85, 0, -0.98); C(main, 0.2, -0.85, 0.4, -0.5, 0.16, -0.12); main.close();
    for (const sd of [-1, 1]) { M(main, sd * 0.16, -0.12); C(main, sd * 0.45, -0.62, sd * 0.98, -0.6, sd * 0.98, -0.2); C(main, sd * 0.94, 0.12, sd * 0.45, 0.22, sd * 0.2, 0.12); }
    M(main, -0.2, 0.12); C(main, -0.5, 0.35, -0.5, 0.82, -0.2, 0.86); Q(main, 0, 1.0, 0.2, 0.86); C(main, 0.5, 0.82, 0.5, 0.35, 0.2, 0.12);
    circle(main, x, y, r * 0.2);
    if (big) { M(detail, 0, 0.36); L(detail, 0, 0.7); }
  } else if (kind === "sakura") {
    // Flor de cerezo: cinco pétalos con muesca, en un solo contorno, y botón
    const p = (q, d) => { const a = (d * Math.PI) / 180; return [q * Math.sin(a), -q * Math.cos(a)]; };
    for (let i = 0; i < 5; i++) { const a = i * 72; if (!i) M(main, ...p(0.42, a - 36)); C(main, ...p(0.78, a - 42), ...p(1.0, a - 24), ...p(0.98, a - 9)); L(main, ...p(0.8, a)); L(main, ...p(0.98, a + 9)); C(main, ...p(1.0, a + 24), ...p(0.78, a + 42), ...p(0.42, a + 36)); }
    main.close();
    circle(main, x, y, r * 0.2);
    if (big) for (let i = 0; i < 5; i++) { M(detail, ...p(0.26, i * 72)); L(detail, ...p(0.58, i * 72)); }
  } else if (kind === "fan") {
    // Abanico plegable: país y varillas
    const p = (q, d) => { const a = (d * Math.PI) / 180; return [q * Math.sin(a), 0.72 - q * Math.cos(a)]; }, arc = (pb, q, a, b) => { for (let i = 0; i <= 14; i++) (i ? L : M)(pb, ...p(q, a + (b - a) * i / 14)); };
    arc(main, 1.42, -42, 42); L(main, ...p(0, 0)); main.close(); arc(main, 0.62, -42, 42);
    if (big) for (const d of [-21, 0, 21]) { M(detail, ...p(0.62, d)); L(detail, ...p(1.42, d)); }
  } else if (kind === "lantern") {
    // Farol de papel: globo, dos aros y borla
    M(main, -0.3, -0.66); C(main, -0.92, -0.5, -0.92, 0.38, -0.3, 0.54); L(main, 0.3, 0.54); C(main, 0.92, 0.38, 0.92, -0.5, 0.3, -0.66); main.close();
    M(main, -0.3, -0.66); L(main, -0.3, -0.9); L(main, 0.3, -0.9); L(main, 0.3, -0.66);
    M(main, 0, 0.54); L(main, 0, 0.98);
    if (big) { M(detail, -0.69, -0.3); Q(detail, 0, -0.16, 0.69, -0.3); M(detail, -0.7, 0.16); Q(detail, 0, 0.3, 0.7, 0.16); }
  } else if (kind === "cloud") {
    // Nube de tres lóbulos con base recta
    M(main, -0.6, 0.45); C(main, -1.08, 0.45, -1.08, -0.18, -0.58, -0.14); C(main, -0.56, -0.72, 0.2, -0.78, 0.28, -0.28); C(main, 0.62, -0.5, 0.86, -0.2, 0.74, 0.02); C(main, 1.08, 0.06, 1.04, 0.45, 0.66, 0.45); main.close();
    if (big) { M(detail, -0.3, 0.14); C(detail, -0.28, -0.24, 0.12, -0.24, 0.1, 0.06); }
  } else if (kind === "seigaiha") {
    // Ola «seigaiha»: arcos concéntricos
    for (const q of [0.98, 0.58]) { for (let i = 0; i <= 18; i++) { const a = Math.PI * (1 + i / 18); (i ? L : M)(main, q * Math.cos(a), 0.5 + q * Math.sin(a)); } if (q > 0.9) main.close(); }
    if (big) for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 + i / 12); (i ? L : M)(detail, 0.26 * Math.cos(a), 0.5 + 0.26 * Math.sin(a)); }
  } else {
    // ring: circulito con punto
    circle(main, x, y, r * 0.85);
    if (r > 3.2) circle(detail, x, y, r * 0.35);
  }
}

// ---------- Tramas de fondo («fondo decorado» y centrado en hoja vertical) ----------
// Ornamentales, no rejillas: continúan el lenguaje del mandala hacia el borde de la hoja.
//  escamas:   anillos de pétalos encadenados que se abren desde el mandala
//  flor_vida: círculos entrelazados en red hexagonal (pétalos y triángulos curvos)
//  sol:       rayos en forma de pétalo, largos y cortos alternados, con nervio interior
// (antes: ondas de ladrillo, malla de rombos y una rueda; se veían genéricas)
// El recorte de la página (marco o línea de borde) cierra las celdas del borde y el halo
// blanco con contorno cierra las que rodean al mandala.
// Tramas añadidas. Las de red dibujan cada línea una sola vez (sin trazos dobles) y se saltan lo que
// tapa el halo; las polares crecen desde él.
const GRID_PATTERNS = {
  /** Panal: hexágonos con una flor o un hexágono interior alternados */
  panal({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const R = cell * 0.95, w = R * Math.sqrt(3), h = R * 1.5;
    const hex = (x, y, q, from = 0, to = 6) => { for (let k = from; k <= to; k++) { const a = -Math.PI / 2 + (k * TAU) / 6; (k === from ? pb.moveTo(x + q * Math.cos(a), y + q * Math.sin(a)) : pb.lineTo(x + q * Math.cos(a), y + q * Math.sin(a))); } if (to - from === 6) pb.close(); };
    eachCell({ cx, cy, w, h, X0, X1, Y0, Y1, halo, pad: R }, (x, y, i, j) => {
      hex(x, y, R, 0, 3); // media celda: las otras tres aristas son de las vecinas
      const k = (((i - ((j - (((j % 2) + 2) % 2)) / 2)) + 2 * j) % 3 + 3) % 3;
      if (k === 0) circle(pb, x, y, R * 0.5);
      else if (k === 1 && variant > 0.35) hex(x, y, R * 0.58);
    });
  },
  /** Abanicos japoneses derechos: filas de arcos concéntricos encajados */
  abanicos({ pb, cx, cy, halo, cell, X0, X1, Y0, Y1 }) {
    const R = cell * 1.25;
    const arc = (x, y, q, a0) => { const n = 12; for (let k = 0; k <= n; k++) { const a = Math.PI + a0 + ((Math.PI - 2 * a0) * k) / n; (k ? pb.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)) : pb.moveTo(x + q * Math.cos(a), y + q * Math.sin(a))); } };
    eachCell({ cx, cy, w: 2 * R, h: R / 2, X0, X1, Y0, Y1, halo, pad: R }, (x, y) => {
      // Cada arco acaba donde lo tapan los abanicos de la fila de delante
      for (const q of [1, 0.64, 0.3]) { const t = hideAngle(q); arc(x, y, R * q, t); }
    });
  },
  /** Cuatrifolios: círculos en red cuadrada que se cortan en pétalos */
  cuatrifolio({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const s = cell * 1.9, R = s / Math.SQRT2;
    eachCell({ cx, cy, w: s, h: s, square: true, X0, X1, Y0, Y1, halo, pad: R }, (x, y, i, j) => {
      circle(pb, x, y, R);
      if (variant > 0.5 || (i + j) % 2 === 0) circle(pb, x, y, s * 0.16);
    });
  },
  /** Octógonos y cuadrados, con estrella o rombo dentro */
  octogonos({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const s = cell * 2, c = s * 0.2929;
    eachCell({ cx, cy, w: s, h: s, square: true, X0, X1, Y0, Y1, halo, pad: s * 0.75 }, (x, y, i, j) => {
      const a = s / 2, L = (...p) => p.forEach(([u, v], k) => (k ? pb.lineTo(x + u, y + v) : pb.moveTo(x + u, y + v)));
      // Cuatro chaflanes y las aristas de arriba y de la izquierda
      L([-a, -a + c], [-a + c, -a], [a - c, -a], [a, -a + c]); L([a, a - c], [a - c, a]); L([-a + c, a], [-a, a - c], [-a, -a + c]);
      if ((i + j) % 2 === 0) { const q = a * 0.66; L([0, -q], [q, 0], [0, q], [-q, 0]); pb.close(); } else if (variant > 0.3) circle(pb, x, y, a * 0.46);
    });
  },
  /** Anillos en zigzag alternados: rombos que crecen hacia el borde */
  picos({ pb, halo, span, cell, variant, P }) {
    const h = cell * (0.85 + variant * 0.3);
    let n = Math.max(16, Math.round((TAU * halo) / (cell * 1.2) / 4) * 4), r = halo, k = 0;
    while (r < span) {
      const st = TAU / n, o = -Math.PI / 2 + (k % 2 ? st / 2 : 0);
      for (let i = 0; i < n; i++) { const a = o + i * st; pb.moveTo(...P(r, a)); pb.lineTo(...P(r + h, a + st / 2)); pb.lineTo(...P(r, a + st)); }
      r += h; k++;
      if (((r + h) * TAU) / n > cell * 2.4) { n *= 2; k = 0; ringAt(pb, P, r); }
    }
  },
  /** Cúpula: gajos con anillos en guirnalda, como un rosetón visto desde abajo */
  cupula({ pb, halo, span, cell, variant, P }) {
    let n = [16, 20, 24][Math.floor(variant * 3)], r = halo; const h = cell * 1.1;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * TAU) / n; pb.moveTo(...P(halo, a)); pb.lineTo(...P(span, a)); }
    while (r < span) {
      r += h;
      const st = TAU / n;
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * st; pb.moveTo(...P(r, a)); pb.quadTo(...P(r - h * 0.75, a + st / 2), ...P(r, a + st)); }
    }
  },
  /** Girasol: dos familias de espirales que se cruzan en rombos curvos */
  girasol({ pb, halo, span, cell, variant, P }) {
    const n = Math.max(18, Math.round((TAU * halo) / (cell * 1.35))), k = 0.75 + variant * 0.4, r0 = Math.max(8, halo);
    for (const sd of [-1, 1]) for (let i = 0; i < n; i++) {
      const a0 = (i * TAU) / n - Math.PI / 2, end = Math.log(span / r0);
      for (let t = 0; t <= 14; t++) { const u = (end * t) / 14; (t ? pb.lineTo(...P(r0 * Math.exp(u), a0 + sd * u * k)) : pb.moveTo(...P(r0, a0))); }
    }
  },
  /** Hojarasca: hojas en damero, una acostada y otra de pie, con su nervio */
  hojarasca({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const s = cell * 1.45, b = 0.3 + variant * 0.06;
    eachCell({ cx, cy, w: s, h: s, square: true, X0, X1, Y0, Y1, halo, pad: s * 0.7 }, (x, y, i, j) => {
      const d = (i + j) % 2 ? 1 : -1, T = (u, v) => [x + (u - d * v) * s * 0.66, y + (d * u + v) * s * 0.66];
      pb.moveTo(...T(-0.62, 0)); pb.cubicTo(...T(-0.3, -b * 1.25), ...T(0.3, -b * 1.25), ...T(0.62, 0)); pb.cubicTo(...T(0.3, b * 1.25), ...T(-0.3, b * 1.25), ...T(-0.62, 0)); pb.close();
      pb.moveTo(...T(-0.62, 0)); pb.lineTo(...T(0.36, 0));
    });
  },
  /** Ogivas: red de curvas en S que forman almendras, con una gota dentro */
  ogivas({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const w = cell * 1.7, h = cell * (1.25 + variant * 0.3);
    eachCell({ cx, cy, w, h, X0, X1, Y0, Y1, halo, pad: h * 1.05 }, (x, y, i, j) => {
      for (const sd of [-1, 1]) { pb.moveTo(x, y - h); pb.cubicTo(x + sd * w * 0.06, y - h * 0.55, x + sd * w * 0.5, y - h * 0.5, x + sd * w / 2, y); }
      if (j % 2 === 0 || variant > 0.5) { const q = h * 0.52; pb.moveTo(x, y - q); pb.cubicTo(x + w * 0.3, y - q * 0.1, x + w * 0.2, y + q * 0.75, x, y + q * 0.75); pb.cubicTo(x - w * 0.2, y + q * 0.75, x - w * 0.3, y - q * 0.1, x, y - q); pb.close(); }
    });
  },
  /** Plumaje: escamas puntiagudas con ojo, como una cola de pavo real */
  plumaje({ pb, halo, span, cell, variant, P }) {
    const h = cell * 1.05; let n = Math.max(14, Math.round((TAU * halo) / (cell * 1.5) / 2) * 2), r = halo, off = -Math.PI / 2;
    while (r < span) {
      const st = TAU / n;
      for (let i = 0; i < n; i++) {
        const a = off + i * st, m = a + st / 2;
        pb.moveTo(...P(r, a)); pb.cubicTo(...P(r + h * 0.75, a - st * 0.02), ...P(r + h * 0.8, m - st * 0.14), ...P(r + h, m));
        pb.cubicTo(...P(r + h * 0.8, m + st * 0.14), ...P(r + h * 0.75, a + st * 1.02), ...P(r, a + st));
        if (variant > 0.3) { const [x, y] = P(r + h * 0.45, m); circle(pb, x, y, Math.min(h * 0.22, r * st * 0.18)); }
      }
      off += st / 2; r += h;
      if ((r * TAU) / n > cell * 2.3) n *= 2;
    }
  },
  /** Triángulos: red triangular con uno de cada cuatro partido en facetas */
  triangulos({ pb, cx, cy, halo, cell, variant, X0, X1, Y0, Y1 }) {
    const s = cell * 1.9, h = (s * Math.sqrt(3)) / 2;
    eachCell({ cx, cy, w: s, h, X0, X1, Y0, Y1, halo, pad: s }, (x, y, i, j) => {
      pb.moveTo(x, y); pb.lineTo(x + s, y); pb.lineTo(x + s / 2, y + h); pb.lineTo(x, y); // triángulo hacia abajo
      const mx = x + s / 2, my = y + h / 3;
      if ((((i + 2 * j) % 3) + 3) % 3 === 0) for (const [u, v] of [[x, y], [x + s, y], [mx, y + h]]) { pb.moveTo(mx, my); pb.lineTo(u, v); }
      else if (variant > 0.5) circle(pb, mx, my, s * 0.15);
    });
  },
};
const ringAt = (pb, P, r) => { const n = 72; for (let i = 0; i < n; i++) (i ? pb.lineTo(...P(r, (i * TAU) / n)) : pb.moveTo(...P(r, 0))); pb.close(); };
// Ángulo en que un arco interior (radio q·R) se mete detrás de los abanicos de delante (centros en ±R, R/2)
const hideAngle = (q) => { for (let a = 0; a < Math.PI / 2; a += 0.01) if (Math.hypot(q * Math.cos(a) - 1, q * Math.sin(a) + 0.5) >= 1) return a; return 0; };
/** Recorre una red (al tresbolillo o cuadrada) centrada en el mandala, sin las celdas que tapa el halo. */
function eachCell({ cx, cy, w, h, square = false, X0, X1, Y0, Y1, halo, pad }, fn) {
  const jA = Math.ceil((Math.max(cy - Y0, Y1 - cy) + pad) / h), iA = Math.ceil((Math.max(cx - X0, X1 - cx) + pad) / w) + 1;
  for (let j = -jA; j <= jA; j++) for (let i = -iA; i <= iA; i++) {
    const x = cx + (i + (square ? 0 : (Math.abs(j) % 2) / 2)) * w, y = cy + j * h;
    if (x + pad < X0 || x - pad > X1 || y + pad < Y0 || y - pad > Y1 || Math.hypot(x - cx, y - cy) + pad * 1.05 < halo) continue;
    fn(x, y, i, Math.abs(j));
  }
}
function drawPattern({ kind, cx, cy, halo, variant = 0.5, A, gap, stroke, mainW, detailW, outlineMode }) {
  const pb = new PathBuilder();
  const span = Math.hypot(Math.max(cx - A.x0, A.x1 - cx) + gap, Math.max(cy - A.y0, A.y1 - cy) + gap);
  const cell = (outlineMode ? 16 : 12) * (0.9 + variant * 0.4); // tamaño típico de una celda (mm)
  const P = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const X0 = A.x0 - gap - 2, X1 = A.x1 + gap + 2, Y0 = A.y0 - gap - 2, Y1 = A.y1 + gap + 2;
  if (kind === "escamas") {
    // Cada anillo: arcos que salen de la base r y suben h; el siguiente anillo apoya sus
    // uniones en las puntas del anterior (desfasado medio paso): celdas en forma de escama
    const h = cell * 0.8;
    let n = Math.max(16, Math.round((TAU * halo) / (cell * 1.25) / 4) * 4);
    let off = -Math.PI / 2, r = halo;
    while (r < span) {
      const step = TAU / n;
      for (let i = 0; i < n; i++) {
        const a0 = off + i * step, a1 = a0 + step;
        pb.moveTo(...P(r, a0));
        pb.cubicTo(...P(r + h * 1.33, a0 + step * 0.04), ...P(r + h * 1.33, a1 - step * 0.04), ...P(r, a1));
      }
      // Escamas demasiado anchas: el anillo siguiente duplica su número
      off += step / 2;
      r += h;
      if ((r * TAU) / n > cell * 2.1) { n *= 2; }
    }
  } else if (kind === "flor_vida") {
    const rr = cell * 1.75, dy = rr * Math.sqrt(3) / 2; // grande: se lee como pétalos, no como malla
    const jMax = Math.ceil((Math.max(cy - Y0, Y1 - cy) + rr) / dy);
    const iMax = Math.ceil((Math.max(cx - X0, X1 - cx) + rr) / rr) + 1;
    for (let j = -jMax; j <= jMax; j++) {
      for (let i = -iMax; i <= iMax; i++) {
        const x = cx + (i + (Math.abs(j) % 2) / 2) * rr, y = cy + j * dy;
        if (x + rr < X0 || x - rr > X1 || y + rr < Y0 || y - rr > Y1) continue;
        if (Math.hypot(x - cx, y - cy) + rr < halo) continue; // tapado por el halo
        circle(pb, x, y, rr);
      }
    }
  } else if (kind === "ondas") {
    // Ondas concéntricas ondulantes: anillos con ondulaciones sinusoidales
    const waveAmp = cell * 0.3; // amplitud de la ondulación
    const waveFreq = 8 + Math.floor(variant * 8); // frecuencia: 8-16 ondulaciones por anillo
    let r = halo;
    while (r < span) {
      const segments = Math.max(32, Math.round((TAU * r) / 2));
      const step = TAU / segments;
      pb.moveTo(...P(r + waveAmp * Math.sin(waveFreq * 0), 0));
      for (let i = 1; i <= segments; i++) {
        const a = i * step;
        const rr = r + waveAmp * Math.sin(waveFreq * a);
        pb.lineTo(...P(rr, a));
      }
      pb.close();
      r += cell * 0.8;
      // Aumenta la frecuencia con el radio para mantener proporción
      if ((r * TAU) / waveFreq > cell * 3) { /* mantener frecuencia */ }
    }
  } else if (kind === "mosaico") {
    // Mosaico: red de rombos entrelazados (estilo geométrico islámico)
    const size = cell * 1.2;
    const dy = size * Math.sqrt(3) / 2;
    const jMax = Math.ceil((Math.max(cy - Y0, Y1 - cy) + size) / dy);
    const iMax = Math.ceil((Math.max(cx - X0, X1 - cx) + size) / size) + 1;
    for (let j = -jMax; j <= jMax; j++) {
      for (let i = -iMax; i <= iMax; i++) {
        const x = cx + (i + (Math.abs(j) % 2) / 2) * size;
        const y = cy + j * dy;
        if (x + size < X0 || x - size > X1 || y + size < Y0 || y - size > Y1) continue;
        if (Math.hypot(x - cx, y - cy) + size * 0.5 < halo) continue;
        // Rombo: 4 vértices
        const pts = [
          [x, y - size * 0.5],
          [x + size * 0.45, y],
          [x, y + size * 0.5],
          [x - size * 0.45, y]
        ];
        pb.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < 4; k++) pb.lineTo(pts[k][0], pts[k][1]);
        pb.close();
      }
    }
  } else if (GRID_PATTERNS[kind]) {
    GRID_PATTERNS[kind]({ pb, cx, cy, halo, span, cell, variant, P, X0, X1, Y0, Y1 });
  } else {
    // Sol: n rayos largos (pétalos que llegan al borde) y n cortos entre ellos
    const n = [16, 20, 24, 28][Math.floor(variant * 4)];
    const step = TAU / n, L = span * 1.02 - halo;
    const lens = (r0, r1, a, w) => {
      pb.moveTo(...P(r0, a));
      pb.cubicTo(...P(r0 + (r1 - r0) * 0.25, a - w), ...P(r0 + (r1 - r0) * 0.75, a - w * 0.9), ...P(r1, a));
      pb.cubicTo(...P(r0 + (r1 - r0) * 0.75, a + w * 0.9), ...P(r0 + (r1 - r0) * 0.25, a + w), ...P(r0, a));
      pb.close();
    };
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * step;
      lens(halo, halo + L, a, step * 0.42);                       // rayo largo
      lens(halo + L * 0.08, halo + L * 0.55, a, step * 0.2);       // nervio interior
      lens(halo, halo + L * 0.38, a + step / 2, step * 0.3);       // rayo corto
    }
  }
  const out = [];
  const p = pb.toPath({ stroke, strokeWidthMm: detailW, fill: "none" });
  if (p) out.push(p);
  // Halo: tapa la trama alrededor del mandala y cierra sus celdas
  if (halo > 0) {
    const hc = new PathBuilder(); circle(hc, cx, cy, halo);
    const hp = hc.toPath({ stroke, strokeWidthMm: mainW, fill: "#fff" });
    if (hp) out.push(hp);
  }
  return out;
}
