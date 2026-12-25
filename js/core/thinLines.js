// js/core/thinLines.js
// Afina el trazo de una figura para usarla a página completa. Los originales pequeños, al
// ampliarse a toda la hoja, traen líneas de 3–5 mm junto a un mandala de 0,5–0,8 mm.
// Se busca el eje de cada trazo y se redibuja con grosor uniforme. Función pura, sin DOM.
import { distanceTransform } from "./lineArt.js";

/** Grosor final, en fracción del lado largo: ≈1,4 mm con la figura a ~190 mm. */
export const THIN_LINE = 0.0072;

/** Versión del algoritmo: los dibujos afinados con otra se vuelven a calcular. */
export const THIN_VERSION = 2;

/** Tres medias móviles ≈ gaussiana. Devuelve Float32Array 0–1. */
function blur(src, w, h, r) {
  let a = Float32Array.from(src);
  if (r < 1) return a;
  const n = 2 * r + 1;
  for (let pass = 0; pass < 3; pass++) for (const [lines, len, sl, st] of [[h, w, w, 1], [w, h, 1, w]]) {
    const o = new Float32Array(a.length);
    for (let l = 0; l < lines; l++) {
      const base = l * sl, last = base + (len - 1) * st;
      let sum = a[base] * (r + 1);
      for (let k = 1; k <= r; k++) sum += a[Math.min(last, base + k * st)];
      for (let k = 0; k < len; k++) {
        o[base + k * st] = sum / n;
        sum += a[Math.min(last, base + (k + r + 1) * st)] - a[Math.max(base, base + (k - r) * st)];
      }
    }
    a = o;
  }
  return a;
}

/** Esqueleto de 1 px (Zhang–Suen). Modifica y devuelve m; m debe tener el borde a 0. */
function skeleton(m, w) {
  let live = [];
  for (let i = 0; i < m.length; i++) if (m[i]) live.push(i);
  for (let changed = true; changed;) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const del = [];
      for (const i of live) {
        const p2 = m[i - w], p3 = m[i - w + 1], p4 = m[i + 1], p5 = m[i + w + 1], p6 = m[i + w], p7 = m[i + w - 1], p8 = m[i - 1], p9 = m[i - w - 1];
        const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
        if (b < 2 || b > 6) continue;
        const a = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2);
        if (a !== 1) continue;
        if (step ? (p2 && p4 && p8) || (p2 && p6 && p8) : (p2 && p4 && p6) || (p4 && p6 && p8)) continue;
        del.push(i);
      }
      if (del.length) { changed = true; for (const i of del) m[i] = 0; live = live.filter(i => m[i]); }
    }
  }
  return m;
}

/** Quita las ramitas del eje que no salen del grosor del trazo original (rebabas, no dibujo). */
function pruneSpurs(sk, d, w) {
  const N = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  const next = (i, prev, seen) => { const r = []; for (const o of N) { const j = i + o; if (sk[j] && j !== prev && !seen.has(j)) r.push(j); } return r; };
  for (let round = 0; round < 3; round++) {
    let cut = 0;
    for (let s = 0; s < sk.length; s++) {
      if (!sk[s]) continue;
      let deg = 0; for (const o of N) deg += sk[s + o];
      if (deg !== 1) continue;
      const path = [s], seen = new Set(path);
      let cur = s, prev = -1, joint = -1;
      while (path.length < 400) {
        const nx = next(cur, prev, seen);
        if (nx.length !== 1) { if (nx.length > 1) joint = cur; break; }
        prev = cur; cur = nx[0]; path.push(cur); seen.add(cur);
      }
      if (joint < 0) continue; // trazo suelto con dos puntas: es dibujo
      if (path.length <= d[joint] * 1.3) { for (const i of path) if (i !== joint) sk[i] = 0; cut++; }
    }
    if (!cut) break;
  }
  return sk;
}

/**
 * src: el dibujo en grises tal como se imprime (no cls: ahí un trazo grueso puede ser ya dos
 * líneas con un hueco que el dibujo final no muestra). Devuelve { gray, ratio }: el dibujo afinado
 * (0 negro … 255 blanco) y cuántas veces más grueso era el trazo; gray es null si no hacía falta.
 * noses: puntos [x, y] (en fracción del lado largo) de bultos que se quedan negros aunque toquen el
 * contorno: la nariz de un zorro, las pupilas de un búho.
 */
export function thinLines(src, w, h, lineFrac = THIN_LINE, { noses = [] } = {}) {
  const long = Math.max(w, h), half = (long * lineFrac) / 2;
  // Lienzo con margen: el esqueleto necesita el borde libre
  const pad = 3, W = w + 2 * pad, H = h + 2 * pad, raw = new Uint8Array(W * H);
  // Umbral alto: las líneas muy finas del original son grises y con 128 salían a trozos
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (src[y * w + x] < 190) raw[(y + pad) * W + x + pad] = 1;
  // Se alisa el temblor del contorno: si no, el eje lo hereda y le salen espinas
  const soft = blur(raw, W, H, Math.max(1, Math.round(long * 0.0016)));
  const ink = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; ink[i] = soft[i] > 0.45 ? 1 : 0; }
  const d = distanceTransform(Uint8Array.from(ink, v => 1 - v), W, H, false);
  const sk = pruneSpurs(skeleton(ink.slice(), W), d, W);
  const ws = [];
  for (let i = 0; i < sk.length; i++) if (sk[i]) ws.push(d[i]);
  if (!ws.length) return { gray: null, ratio: 1 };
  ws.sort((a, b) => a - b);
  const typical = ws[ws.length >> 1], ratio = typical / half;
  if (ratio < 1.25) return { gray: null, ratio };

  const flood = (m, visit) => { // recorre los componentes conectados de la máscara m
    const seen = new Uint8Array(W * H);
    for (let s = 0; s < m.length; s++) {
      if (!m[s] || seen[s]) continue;
      const comp = [s]; seen[s] = 1;
      for (let k = 0; k < comp.length; k++) for (const o of [-1, 1, -W, W]) { const j = comp[k] + o; if (m[j] && !seen[j]) { seen[j] = 1; comp.push(j); } }
      visit(comp);
    }
  };
  // Detalles sueltos (un ojo, una luna de adorno): se quedan como estaban. Si es redondo, siempre;
  // si es alargado, sólo cuando es tan grueso como el trazo (una rayita sí se afina)
  const solid = new Uint8Array(W * H), tiny = long * 0.07;
  flood(ink, (comp) => {
    let x0 = W, x1 = 0, y0 = H, y1 = 0, top = 0;
    for (const i of comp) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d[i] > top) top = d[i]; }
    const size = Math.max(x1 - x0, y1 - y0);
    if (size <= tiny && (top * 2.7 > size || (top * 5 > size && top > typical * 0.8))) for (const i of comp) solid[i] = 1;
  });
  // Masas: lo bastante más ancho que el trazo típico (cascos, cuernos, picos) como para que
  // quepan dos líneas y un hueco. Pasan a contorno cerrado y así se colorean.
  const R = Math.max(typical * 1.9, half * 4 + long * 0.002);
  const dCore = distanceTransform(Uint8Array.from(d, v => (v > R ? 1 : 0)), W, H, false);
  const mass = new Uint8Array(W * H);
  for (let i = 0; i < mass.length; i++) if (ink[i] && !solid[i] && dCore[i] <= R) mass[i] = 1;
  // Una unión o una punta algo gruesa no da para un hueco: basta la línea (vaciada parecía una
  // burbuja). Se vacía sólo lo que destaca de verdad: un pico, un casco, la nariz de un oso.
  flood(mass, (comp) => {
    let sx = 0, sy = 0; for (const i of comp) { sx += i % W; sy += (i / W) | 0; }
    const cx = sx / comp.length - pad, cy = sy / comp.length - pad;
    if (noses.some(([x, y]) => Math.hypot(cx - x * long, cy - y * long) < long * 0.03)) { for (const i of comp) { mass[i] = 0; solid[i] = 1; } return; }
    if (comp.length > 14 * R * R) return;
    let top = 0; for (const i of comp) if (d[i] > top) top = d[i];
    if (top <= Math.max(typical * 2.5, long * 0.022)) for (const i of comp) mass[i] = 0;
  });
  const dMass = distanceTransform(Uint8Array.from(mass, v => 1 - v), W, H, false);
  for (let i = 0; i < sk.length; i++) if (dMass[i] > half * 2) sk[i] = 0;
  const dSk = distanceTransform(sk, W, H, false);
  const out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) if (ink[i] && (dSk[i] <= half || solid[i] || (mass[i] && dMass[i] <= half * 2))) out[i] = 1;
  // Redondeo final de escalones, con ~1 px de antialias
  const r = Math.max(1, Math.round(half * 0.45)), v = blur(out, W, H, r), gray = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (v[(y + pad) * W + x + pad] - 0.42) * r * 2 + 0.5;
    gray[y * w + x] = Math.round(255 * (1 - Math.max(0, Math.min(1, t))));
  }
  return { gray, ratio };
}
