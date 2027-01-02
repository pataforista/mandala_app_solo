// js/generators/figureFill.js
// Figura rellena de mandalas (una tortuga, un mono): la imagen
// del usuario, ya convertida a contorno por processFigure, se coloca en la página y
// cada región cerrada de su interior se llena con mandalas pequeños, flores y puntos.
//
// Mismo principio que el relleno de fondo: empaquetado voraz de círculos, pero el
// espacio libre sale de una transformada de distancia sobre la rejilla de la figura.
// Cada motivo cabe entero dentro de su región, así que nunca cruza una línea del dibujo.
import { mulberry32 } from "../core/prng.js";
import { PathBuilder } from "../core/pathBuilder.js";
import { distanceTransform } from "../core/lineArt.js";
import { FILLERS, UPRIGHT, drawFiller, circle, extraImage, EXTRA_MIN_R, EXTRA_SHARE } from "./pageComposer.js";

/**
 * figure: { href, cls, w, h } (cls: 0 tinta, 1 interior, 2 exterior, 3 en blanco, 4 cara; ver processFigure)
 * A: área de contenido en mm { x0, y0, x1, y1 }
 * sub(x, y, r, opts): dibuja un mandala pequeño y devuelve sus fragmentos SVG
 * Devuelve los fragmentos SVG (imagen + relleno).
 */
export function drawFigure({ figure, A, seed = 1, styleMode = "floral", fillInside = true, fillOutside = true,
  density = 0.6, outlineMode = false, stroke = "#000", mainW = 0.55, detailW = 0.4, sub, weights = null }) {
  const rng = mulberry32(((seed >>> 0) ^ 0xF16A7E) >>> 0);
  const aw = A.x1 - A.x0, ah = A.y1 - A.y0;
  // La figura ocupa todo lo posible sin deformarse
  const k = Math.min(aw / figure.w, ah / figure.h) * 0.98;
  const fw = figure.w * k, fh = figure.h * k;
  const fx = A.x0 + (aw - fw) / 2, fy = A.y0 + (ah - fh) / 2;
  const out = [`<image href="${figure.href}" x="${fx}" y="${fy}" width="${fw}" height="${fh}" preserveAspectRatio="none" />`];
  if (!fillInside && !fillOutside) return out;

  // ---------- Rejilla en mm sobre el área ----------
  const cell = 0.6;
  const gw = Math.max(2, Math.floor(aw / cell)), gh = Math.max(2, Math.floor(ah / cell));
  const zone = new Uint8Array(gw * gh); // 0 bloqueada, 1 interior, 2 exterior
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const x = A.x0 + (gx + 0.5) * cell, y = A.y0 + (gy + 0.5) * cell;
    const px = Math.floor((x - fx) / k), py = Math.floor((y - fy) / k);
    zone[gy * gw + gx] = px < 0 || py < 0 || px >= figure.w || py >= figure.h ? 2 : figure.cls[py * figure.w + px];
  }
  const blocked = new Uint8Array(gw * gh);
  for (let i = 0; i < zone.length; i++) blocked[i] = zone[i] === 0 || zone[i] === 3 ? 1 : 0; // 3: huecos mínimos y caras, sin adornos encima
  const dist = distanceTransform(blocked, gw, gh, true);

  // Holgura respecto a las líneas: dentro, ceñida (como en los libros); fuera, más aire
  // (≥1 mm: entre dos líneas tiene que caber la punta de un rotulador)
  const gapIn = 1.5, gapOut = 2.5; // más aire entre motivos
  const avail = new Float32Array(gw * gh);
  for (let i = 0; i < avail.length; i++) {
    const z = zone[i];
    const on = (z === 1 && fillInside) || (z === 2 && fillOutside);
    avail[i] = on ? dist[i] * cell - (z === 1 ? gapIn : gapOut) : -1;
  }

  // weights: motivos del tema (peces alrededor de una orca); si no, los del estilo
  const W = weights || FILLERS[styleMode] || FILLERS.floral;
  const kinds = Object.keys(W);
  const pickKind = () => { let t = rng() * kinds.reduce((s, q) => s + W[q], 0); for (const q of kinds) { t -= W[q]; if (t <= 0) return q; } return kinds[0]; };
  const main = new PathBuilder(), detail = new PathBuilder(), dots = new PathBuilder();
  const d = Math.max(0, Math.min(1, density));
  // Coloreable ante todo: ningún motivo con radio < ~2.5 mm (celdas de ≥ 5 mm) y nada
  // de confeti. Más densidad ⇒ motivos algo más pequeños y más numerosos.
  const minR = outlineMode ? 5.5 : 5.0 - d * 1.2;
  const maxIn = 18 - d * 3, maxOut = 14 - d * 2.5;
  // Dentro de la figura también se cierran los huecos medianos (Ø ≥ 6 mm, aún coloreables): sin ellos,
  // las patas, las orejas y el contorno de la cara quedarían vacíos
  const minIn = outlineMode ? 4 : 3.4 - d * 0.4;
  let minis = 0;
  // Resta al espacio libre el círculo (gx, gy, r) de un motivo recién puesto
  const occupy = (gx, gy, r) => {
    const reach = Math.ceil((r + Math.max(maxIn, maxOut) + gapOut) / cell);
    for (let yy = Math.max(0, gy - reach); yy < Math.min(gh, gy + reach + 1); yy++) {
      for (let xx = Math.max(0, gx - reach); xx < Math.min(gw, gx + reach + 1); xx++) {
        const j = yy * gw + xx;
        if (avail[j] < 0) continue;
        const g = zone[j] === 1 ? gapIn : gapOut;
        const v = Math.hypot((xx - gx) * cell, (yy - gy) * cell) - r - g;
        if (v < avail[j]) avail[j] = v;
      }
    }
  };
  // Las caras van primero: sus adornos siguen el eje de la cara, no el azar del relleno
  if (fillInside && !outlineMode) for (const m of faceOrnaments({ zone, dist, gw, gh, cell, rng })) {
    drawFiller(m.kind, main, detail, A.x0 + (m.gx + 0.5) * cell, A.y0 + (m.gy + 0.5) * cell, m.r, m.rot, rng, m.detail);
    occupy(m.gx, m.gy, m.r);
  }
  for (let guard = 0; guard < 2500; guard++) {
    let best = -1, bestScore = 0;
    for (let i = 0; i < avail.length; i++) {
      const a = avail[i];
      if (a < (zone[i] === 1 ? minIn : minR)) continue;
      const s = Math.min(a, zone[i] === 1 ? maxIn : maxOut) * (0.85 + rng() * 0.3);
      if (s > bestScore) { bestScore = s; best = i; }
    }
    if (best < 0) break;
    const inside = zone[best] === 1;
    const gx = best % gw, gy = (best / gw) | 0;
    const x = A.x0 + (gx + 0.5) * cell, y = A.y0 + (gy + 0.5) * cell;
    const r = Math.min(avail[best], inside ? maxIn : maxOut);
    const rot = rng() * Math.PI * 2;
    if (inside && r >= 8 && minis < 30) {
      out.push(...sub(x, y, r, minis++));
    } else if (r >= 4.5) {
      // Detalle interior sólo en motivos grandes: si no, las celdas quedan diminutas
      const kind = pickKind(), up = weights ? UPRIGHT[kind] : undefined;
      // Con tema, setas, pinos y llamas casi derechos (como en el fondo de las demás páginas)
      drawFiller(kind, main, detail, x, y, r, up === undefined ? rot : up + (rot - Math.PI) * 0.12, rng, !outlineMode && r >= 8);
    } else {
      // Pequeños: formas simples (con tema, sin corazones ni margaritas fuera de lugar)
      drawFiller(rng() < 0.5 || weights ? "ring" : (rng() < 0.5 ? "heart" : "daisy"), main, detail, x, y, r, rot, rng, false);
    }
    occupy(gx, gy, r);
  }
  for (const [pb, w, fill] of [[main, mainW, "#fff"], [detail, detailW, "none"], [dots, 0.2, stroke]]) {
    const p = pb.toPath({ stroke, strokeWidthMm: w, fill });
    if (p) out.push(p);
  }
  return out;
}

const FACE_GAP = 2.2, MIN_FACE_R = 2.4; // mm: aire alrededor de ojos, nariz y boca, y adorno más pequeño
const FACE_MIN = 42; // mm: por debajo de este ancho la cara se deja limpia, ahí un adorno taparía el gesto

/**
 * Adornos de las caras grandes (zona 4), como pintura facial: una flor en la frente, parejas en espejo
 * en mejillas y sienes, y nada entre los ojos y la boca. Una cara pequeña se queda en blanco.
 * Devuelve [{ gx, gy, r, kind, rot, detail }] en celdas de la rejilla (r en mm).
 */
export function faceOrnaments({ zone, dist, gw, gh, cell, rng }) {
  const out = [], seen = new Uint8Array(gw * gh);
  for (let s = 0; s < zone.length; s++) {
    if (zone[s] !== 4 || seen[s]) continue;
    // La cara: celdas de zona 4, saltando las líneas que la cruzan
    const list = [s]; seen[s] = 1;
    let x0 = gw, x1 = 0, y0 = gh, y1 = 0;
    for (let q = 0; q < list.length; q++) {
      const x = list[q] % gw, y = (list[q] / gw) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const u = x + dx, v = y + dy, j = v * gw + u;
        if (u >= 0 && v >= 0 && u < gw && v < gh && zone[j] === 4 && !seen[j]) { seen[j] = 1; list.push(j); }
      }
    }
    const fw = (x1 - x0 + 1) * cell, fh = (y1 - y0 + 1) * cell;
    if (fw < FACE_MIN || fh < FACE_MIN * 0.55) continue;
    // Campo de trabajo: la cara y el blanco que la rodea (frente, sienes), sin ojos ni boca:
    // un recinto cerrado y pequeño dentro de la cara es un rasgo, no piel
    const mx = Math.round((x1 - x0) * 0.15), up = Math.round((y1 - y0) * 0.45), dn = Math.round((y1 - y0) * 0.12);
    const X0 = Math.max(0, x0 - mx), X1 = Math.min(gw - 1, x1 + mx), Y0 = Math.max(0, y0 - up), Y1 = Math.min(gh - 1, y1 + dn);
    const free = new Float32Array(gw * gh), done = new Uint8Array(gw * gh);
    for (const i of list) {
      if (done[i]) continue;
      const part = [i]; done[i] = 1; let skin = 0;
      for (let q = 0; q < part.length; q++) {
        const c = part[q], x = c % gw, y = (c / gw) | 0;
        if (zone[c] === 4) skin++;
        for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          const j = v * gw + u;
          if (u >= X0 && u <= X1 && v >= Y0 && v <= Y1 && !done[j] && (zone[j] === 4 || zone[j] === 1)) { done[j] = 1; part.push(j); }
        }
      }
      if (skin < list.length * 0.18) continue;
      for (const c of part) free[c] = dist[c] * cell - FACE_GAP;
    }
    // Eje: la vertical que mejor refleja la cara sobre sí misma
    const mid = (x0 + x1) / 2, near = Math.round((x1 - x0) * 0.1);
    let axis = mid, bestFit = Infinity;
    for (let a = -near; a <= near; a++) {
      const ax = mid + a; let bad = 0, n = 0;
      for (const i of list) { const x = i % gw, u = Math.round(2 * ax - x), y = (i / gw) | 0; if (u < 0 || u >= gw) { bad += 3; n++; continue; } bad += Math.abs(Math.min(dist[i], 12) - Math.min(dist[y * gw + u], 12)); n++; }
      if (bad / n < bestFit) { bestFit = bad / n; axis = ax; }
    }
    const frontal = bestFit * cell < 1.85; // mm de diferencia media con su reflejo: más, es un perfil
    const cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    const maxR = Math.max(4.5, Math.min(9, fw * 0.1));
    const put = (gx, gy, r, kind, rot, detail = false) => {
      out.push({ gx, gy, r, kind, rot, detail });
      const reach = Math.ceil((r + maxR + FACE_GAP) / cell);
      for (let y = Math.max(0, gy - reach); y <= Math.min(gh - 1, gy + reach); y++) for (let x = Math.max(0, gx - reach); x <= Math.min(gw - 1, gx + reach); x++) {
        const j = y * gw + x, v = Math.hypot(x - gx, y - gy) * cell - r - FACE_GAP;
        if (v < free[j]) free[j] = v;
      }
    };
    /** Mejor sitio dentro de la ventana [u0, u1]×[v0, v1]. */
    const best = (u0, u1, v0, v1) => {
      let b = -1, f = MIN_FACE_R;
      for (let y = Math.max(0, Math.round(v0)); y <= Math.min(gh - 1, v1); y++) for (let x = Math.max(0, Math.round(u0)); x <= Math.min(gw - 1, u1); x++) { const q = Math.min(free[y * gw + x], maxR); if (q > f) { f = q; b = y * gw + x; } }
      return b;
    };
    const flower = ["daisy", "clover", "sakura", "marigold"][Math.floor(rng() * 4)], side = rng() < 0.5 ? "drop" : "leaf";
    if (frontal) { // flor de la frente, sobre el eje y por encima de los ojos
      const b = best(axis - 1, axis + 1, Y0, cy - ry * 0.25);
      if (b >= 0) put(Math.round(axis), (b / gw) | 0, Math.min(free[b], maxR), flower, 0, true);
    }
    for (let n = 0; n < (frontal ? 5 : 7); n++) {
      let b = -1, f = frontal ? MIN_FACE_R : 3.1; // de perfil, sólo piel despejada: nada junto al hocico
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= (frontal ? axis - MIN_FACE_R / cell : X1); x++) {
        const q = Math.min(free[y * gw + x], maxR * 0.75, frontal ? (axis - x) * cell - FACE_GAP / 2 : Infinity); if (q <= f) continue; // las dos de la pareja no se tocan
        if (frontal && y > cy - ry * 0.25 && axis - x < rx * 0.42) continue; // nariz y boca, despejadas
        f = q; b = y * gw + x;
      }
      if (b < 0) break;
      const x = b % gw, y = (b / gw) | 0, tilt = (u) => Math.atan2(u - axis, -(y - cy)); // las hojas apuntan hacia fuera
      const kind = f >= 4 ? flower : f >= 3 ? side : "ring";
      if (!frontal) { put(x, y, f, kind, kind === flower ? 0 : tilt(x)); continue; }
      const u = Math.round(2 * axis - x), m = best(u - 4, u + 4, y - 4, y + 4);
      if (m < 0) { free[b] = 0; for (let v = -3; v <= 3; v++) for (let w = -3; w <= 3; w++) free[b + v * gw + w] = 0; n -= 0.9; continue; } // sin pareja no se pone: se vería torcido
      const r = Math.min(f, free[m], ((m % gw) - x) * cell / 2 - FACE_GAP / 2);
      if (r < MIN_FACE_R * 0.9) { free[b] = 0; continue; }
      put(x, y, r, kind, kind === flower ? 0 : tilt(x)); put(m % gw, (m / gw) | 0, r, kind, kind === flower ? 0 : tilt(m % gw));
    }
  }
  return out;
}

/**
 * Rellena los huecos blancos de la corona de «anillos»: el espacio entre copias vecinas y entre
 * ellas y el medallón. Mismo principio que drawFigure (empaquetado voraz de círculos sobre una
 * transformada de distancia), pero el espacio bloqueado es la silueta real de cada copia
 * (cls ≠ 2), no su caja. Cada motivo cabe entero en su hueco, sin tocar el dibujo.
 *
 * cx, cy: centro. rLo, rHi: radios interior y exterior de la corona (mm).
 * n, rm, sw, sh, mirror: las copias (nº, radio de su centro, ancho y alto en mm, espejo alterno).
 * cls, fw, fh: clases por píxel de la figura y su tamaño. Devuelve fragmentos SVG.
 */
export function drawRingGaps({ cx, cy, rLo, rHi, n, rm, sw, sh, mirror, cls, fw, fh, seed = 1, styleMode = "floral",
  outlineMode = false, stroke = "#000", mainW = 0.55, detailW = 0.4, weights = null, extraArt = null }) {
  const rng = mulberry32(((seed >>> 0) ^ 0x6A9511) >>> 0);
  const cell = 0.7, gap = 1.6;
  const g = Math.ceil((2 * rHi) / cell), x0 = cx - rHi, y0 = cy - rHi;
  const wedge = 360 / n;
  const blocked = new Uint8Array(g * g);
  for (let gy = 0; gy < g; gy++) for (let gx = 0; gx < g; gx++) {
    const dx = x0 + (gx + 0.5) * cell - cx, dy = y0 + (gy + 0.5) * cell - cy;
    const r = Math.hypot(dx, dy);
    if (r < rLo || r > rHi) { blocked[gy * g + gx] = 1; continue; }
    // Copia más cercana por ángulo (cada caja cabe en su cuña)
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI; if (deg < 0) deg += 360;
    const i = Math.round(deg / wedge) % n, a = (i * wedge * Math.PI) / 180;
    const ex = dx - rm * Math.sin(a), ey = dy + rm * Math.cos(a);
    let u = ex * Math.cos(a) + ey * Math.sin(a);
    const v = -ex * Math.sin(a) + ey * Math.cos(a);
    if (mirror && i % 2) u = -u;
    const px = Math.floor(((u + sw / 2) / sw) * fw), py = Math.floor(((v + sh / 2) / sh) * fh);
    if (px >= 0 && py >= 0 && px < fw && py < fh && cls[py * fw + px] !== 2) blocked[gy * g + gx] = 1;
  }
  return packMotifs({ blocked, g, cell, x0, y0, gap, minR: outlineMode ? 4.6 : 4.2, maxR: weights ? 11 : 9, rng, styleMode, outlineMode, stroke, mainW, detailW, weights, extraArt });
}

/**
 * Empaquetado voraz de motivos sobre una rejilla g×g de celdas `cell` mm con origen (x0, y0).
 * blocked: 1 = celda no disponible (figura, fuera del recinto). Cada motivo cabe entero en su hueco:
 * los huecos que no llegan a minR llevan un punto sólido, nunca una celda diminuta. Devuelve SVG.
 */
function packMotifs({ blocked, g, cell, x0, y0, gap, minR, maxR, rng, styleMode, outlineMode, stroke, mainW, detailW, guardMax = 400, weights = null, extraArt = null }) {
  const dist = distanceTransform(blocked, g, g, true);
  const avail = new Float32Array(g * g);
  for (let i = 0; i < avail.length; i++) avail[i] = blocked[i] ? -1 : dist[i] * cell - gap;

  const W = weights || FILLERS[styleMode] || FILLERS.floral;
  const kinds = Object.keys(W);
  const pickKind = () => { let t = rng() * kinds.reduce((s, q) => s + W[q], 0); for (const q of kinds) { t -= W[q]; if (t <= 0) return q; } return kinds[0]; };
  const main = new PathBuilder(), detail = new PathBuilder(), dots = new PathBuilder(), imgs = [];
  for (let guard = 0; guard < guardMax; guard++) {
    let best = -1, bestScore = 0;
    for (let i = 0; i < avail.length; i++) {
      const a = avail[i];
      if (a < 1.4) continue;
      const s = Math.min(a, maxR) * (0.85 + rng() * 0.3);
      if (s > bestScore) { bestScore = s; best = i; }
    }
    if (best < 0) break;
    const gx = best % g, gy = (best / g) | 0;
    const x = x0 + (gx + 0.5) * cell, y = y0 + (gy + 0.5) * cell;
    const r = Math.min(avail[best], maxR);
    if (r >= minR && extraArt?.length && r >= EXTRA_MIN_R && rng() < EXTRA_SHARE) imgs.push(extraImage(extraArt[Math.floor(rng() * extraArt.length)], x, y, r, rng() < 0.5));
    else if (r >= minR) drawFiller(pickKind(), main, detail, x, y, r, rng() * Math.PI * 2, rng, !outlineMode && r >= 6);
    else circle(dots, x, y, Math.max(0.5, r * 0.5)); // hueco pequeño: un punto sólido, sin celdas diminutas
    const reach = Math.ceil((r + maxR + gap) / cell);
    for (let yy = Math.max(0, gy - reach); yy < Math.min(g, gy + reach + 1); yy++) {
      for (let xx = Math.max(0, gx - reach); xx < Math.min(g, gx + reach + 1); xx++) {
        const j = yy * g + xx;
        if (avail[j] < 0) continue;
        const v = Math.hypot((xx - gx) * cell, (yy - gy) * cell) - r - gap;
        if (v < avail[j]) avail[j] = v;
      }
    }
  }
  const out = [...imgs];
  for (const [pb, w, fill] of [[main, mainW, "#fff"], [detail, detailW, "none"], [dots, 0.2, stroke]]) {
    const p = pb.toPath({ stroke, strokeWidthMm: w, fill });
    if (p) out.push(p);
  }
  return out;
}

/**
 * Trama polar del medallón: rayos, anillos y pétalos de borde a su alrededor, cortados contra la
 * silueta de la figura central. Una figura sola en un círculo blanco se lee como una ilustración
 * pegada; con una trama radial (rayos × anillos, como el resto del mandala) forma parte de él.
 * Las líneas terminan en la silueta (tocan su trazo), así las celdas quedan cerradas y coloreables.
 *
 * cx, cy, r: círculo (mm). cls, fw, fh: clases de la figura; ix, iy, iw, ih: dónde está su imagen (mm).
 */
export function drawMedallionWeb({ cx, cy, r, cls, fw, fh, ix, iy, iw, ih, stroke = "#000", detailW = 0.4, outlineMode = false }) {
  const cell = 0.4, g = Math.ceil((2 * r) / cell), x0 = cx - r, y0 = cy - r;
  const blocked = new Uint8Array(g * g);
  for (let gy = 0; gy < g; gy++) for (let gx = 0; gx < g; gx++) {
    const x = x0 + (gx + 0.5) * cell, y = y0 + (gy + 0.5) * cell;
    const px = Math.floor(((x - ix) / iw) * fw), py = Math.floor(((y - iy) / ih) * fh);
    if (px >= 0 && py >= 0 && px < fw && py < fh && cls[py * fw + px] !== 2) blocked[gy * g + gx] = 1;
  }
  const dt = distanceTransform(blocked, g, g, false);
  // Distancia (mm) del punto a la silueta; -1 si cae fuera de la rejilla
  const away = (x, y) => {
    const gx = Math.floor((x - x0) / cell), gy = Math.floor((y - y0) / cell);
    return gx < 0 || gy < 0 || gx >= g || gy >= g ? -1 : dt[gy * g + gx] * cell;
  };
  const lines = new PathBuilder(), dots = new PathBuilder();
  const step = 0.3;
  // Recorre una curva muestreada y emite sólo los tramos libres (a ≥ 0.15 mm de la silueta)
  const trace = (n, at) => {
    let open = false;
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n);
      if (away(x, y) >= 0.15) { if (open) lines.lineTo(x, y); else { lines.moveTo(x, y); open = true; } } else open = false;
    }
  };
  const r1 = r - 3.4;              // anillo exterior: deja una banda de pétalos contra el borde
  const rayN = outlineMode ? 12 : 16;
  const radii = [r1, r1 * 0.66];
  for (const rr of radii) trace(Math.ceil((2 * Math.PI * rr) / step), (t) => [cx + rr * Math.cos(t * 2 * Math.PI), cy + rr * Math.sin(t * 2 * Math.PI)]);
  const rIn = r1 * 0.3;
  for (let i = 0; i < rayN; i++) {
    const a = (i * 2 * Math.PI) / rayN;
    trace(Math.ceil((r1 - rIn) / step), (t) => [cx + (rIn + (r1 - rIn) * t) * Math.cos(a), cy + (rIn + (r1 - rIn) * t) * Math.sin(a)]);
    // Punto sólido en el cruce con el anillo interior (si hay sitio)
    const dx = cx + radii[1] * Math.cos(a), dy = cy + radii[1] * Math.sin(a);
    if (away(dx, dy) >= 1.2) circle(dots, dx, dy, 0.45);
  }
  // Pétalos de borde: entre el anillo exterior y el círculo, centrados entre rayos
  const petals = rayN * 2;
  for (let i = 0; i < petals; i++) {
    const a0 = (i * 2 * Math.PI) / petals, a1 = ((i + 1) * 2 * Math.PI) / petals, am = (a0 + a1) / 2;
    const rc = r1 + (r - 0.5 - r1) * 2; // el ápice de la curva llega a la mitad del control
    const tip = [cx + (r - 0.5) * Math.cos(am), cy + (r - 0.5) * Math.sin(am)];
    if (away(tip[0], tip[1]) < 0.8 || away(cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0)) < 0.8 || away(cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1)) < 0.8) continue;
    lines.moveTo(cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0));
    lines.quadTo(cx + rc * Math.cos(am), cy + rc * Math.sin(am), cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1));
  }
  const out = [];
  const pl = lines.toPath({ stroke, strokeWidthMm: detailW, fill: "none" });
  if (pl) out.push(pl);
  const pd = dots.toPath({ stroke, strokeWidthMm: 0.2, fill: stroke });
  if (pd) out.push(pd);
  return out;
}
