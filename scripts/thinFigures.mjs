#!/usr/bin/env node
// Guarda en los paquetes la versión de línea fina (thinHref) de cada figura que puede ir a página completa,
// para que la app no tenga que calcularla (~1 s por figura). Sólo rehace las que falten.
//
//   node scripts/thinFigures.mjs assets/figuras-*.json [--force]
import fs from "node:fs";
import zlib from "node:zlib";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";
import { encodeGrayPng, bytesToDataUrl } from "../js/core/grayPng.js";
import { FACES, inFace } from "./caras.mjs";
import { thinLines, THIN_VERSION } from "../js/core/thinLines.js";

// Narices y pupilas que tocan el contorno: se señalan a mano, [x, y] en fracción del lado largo
export const NOSES = {
  oso: [[0.961, 0.25]], ciervo: [[0.048, 0.39]], zorro: [[0.968, 0.26]], buho: [[0.387, 0.187], [0.539, 0.187]],
  tejon: [[0.955, 0.245]], ardilla: [[0.07, 0.44]], erizo: [[0.961, 0.413]], mapache: [[0.861, 0.255]],
  "zorro-artico": [[0.068, 0.323]], equidna: [[0.035, 0.465]], mofeta: [[0.04, 0.6]], "panda-rojo": [[0.177, 0.31]],
  suricata: [[0.661, 0.135]],
};

// Al afinarlas pierden rasgos (ojos, nariz) o el trazo engorda: se usa el dibujo original
export const KEEP_ORIGINAL = new Set(["gato-ventana", "rana-hongo", "erizo-canasta", "sombrero-plumas", "sandalia-cordones", "hamaca-flecos", "silla-huevo", "canasta-pan", "pastel-fresas", "escoba-amuletos", "atado-hierbas", "llavero-luna", "corona-espinas", "balanza-dragon"]);

/**
 * Devuelve a la versión fina las manchas macizas del original (pupilas, narices): sólo se adelgaza el trazo.
 * Mancha = tinta cuya distancia al blanco pasa de tres veces la mediana, es decir, más gruesa que cualquier línea.
 * Sólo cuentan las que están en una cara o sueltas (puntos, agujeros): donde se cruzan líneas también hay
 * tinta gruesa, y devolverla ahí deja borrones en las esquinas.
 */
export function keepBlobs(gray, thin, w, h, faces = null, k = 3) {
  const d = new Float32Array(w * h), out = Uint8Array.from(thin), A = 1, B = Math.SQRT2;
  const pass = (d, free) => {
    for (let i = 0; i < d.length; i++) d[i] = free(i) ? 1e6 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) d[i] = Math.min(d[i], d[i - 1] + A); if (y) { d[i] = Math.min(d[i], d[i - w] + A); if (x) d[i] = Math.min(d[i], d[i - w - 1] + B); if (x < w - 1) d[i] = Math.min(d[i], d[i - w + 1] + B); } }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + A); if (y < h - 1) { d[i] = Math.min(d[i], d[i + w] + A); if (x) d[i] = Math.min(d[i], d[i + w - 1] + B); if (x < w - 1) d[i] = Math.min(d[i], d[i + w + 1] + B); } }
    return d;
  };
  pass(d, (i) => gray[i] < 128);
  const r = Math.max(4, k * median(d)), core = blobCores(d, w, h, r);
  const near = pass(new Float32Array(w * h), (i) => !core[i]);
  const loose = looseDots(gray, d, w, h, r);
  const mask = new Float32Array(w * h);
  for (let i = 0; i < mask.length; i++) if (gray[i] < 128 && near[i] <= r + 1 && (loose[i] || inFace(faces, i % w, (i / w) | 0, w, h))) mask[i] = 1;
  const soft = blur(blur(mask, w, h, 2), w, h, 2); // borde redondo y suave, sin dientes ni motas
  for (let i = 0; i < out.length; i++) if (soft[i] > 0.3) out[i] = Math.min(out[i], Math.round(255 * Math.max(0, Math.min(1, (0.65 - soft[i]) / 0.3))));
  return out;
}
/** Centros de mancha: los grupos de tinta honda que llegan bastante más adentro que un simple cruce de líneas. */
function blobCores(d, w, h, r) {
  const out = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let s = 0; s < out.length; s++) {
    if (seen[s] || d[s] < r) continue;
    const list = [s]; seen[s] = 1;
    let deep = 0;
    for (let q = 0; q < list.length; q++) {
      const i = list[q]; if (d[i] > deep) deep = d[i];
      for (const j of [i - 1, i + 1, i - w, i + w]) if (j > 0 && j < out.length && !seen[j] && d[j] >= r) { seen[j] = 1; list.push(j); }
    }
    if (deep >= r * 1.25 || list.length > r * r) for (const i of list) out[i] = 1;
  }
  return out;
}

/** Desenfoque de caja de radio n. */
function blur(a, w, h, n) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), m = 2 * n + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = -n; k <= n; k++) v += a[y * w + Math.max(0, Math.min(w - 1, x + k))]; t[y * w + x] = v / m; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = -n; k <= n; k++) v += t[Math.max(0, Math.min(h - 1, y + k)) * w + x]; o[y * w + x] = v / m; }
  return o;
}

/** Píxeles de los trazos sueltos que son pura mancha (al menos la mitad de su ancho es macizo). */
function looseDots(gray, d, w, h, r) {
  const out = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let s = 0; s < out.length; s++) {
    if (seen[s] || gray[s] >= 200) continue;
    const list = [s]; seen[s] = 1;
    let x0 = w, x1 = 0, y0 = h, y1 = 0, deep = 0;
    for (let q = 0; q < list.length; q++) {
      const i = list[q], x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (d[i] > deep) deep = d[i];
      for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j > 0 && j < out.length && !seen[j] && gray[j] < 200) { seen[j] = 1; list.push(j); }
    }
    if (deep >= r && deep * 4 >= Math.min(x1 - x0, y1 - y0) && Math.max(x1 - x0, y1 - y0) < Math.max(w, h) * 0.12) for (const i of list) out[i] = 1;
  }
  return out;
}
const median = (d) => { const v = d.filter((x) => x > 0).sort(); return v[v.length >> 1] || 0; };

/** PNG de 8 bits en grises (los que escribe encodeGrayPng, con cualquier filtro) → bytes. */
export function decodeGrayPng(href) {
  const b = Buffer.from(href.split(",")[1], "base64"), w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (b[24] !== 8 || b[25] !== 0 || b[28] !== 0) throw new Error("se esperaba un PNG de grises de 8 bits");
  const idat = [];
  for (let p = 8; p < b.length;) { const n = b.readUInt32BE(p); if (b.toString("latin1", p + 4, p + 8) === "IDAT") idat.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (w + 1)];
    for (let x = 0; x < w; x++) {
      const i = y * w + x, l = x ? out[i - 1] : 0, u = y ? out[i - w] : 0, c = x && y ? out[i - w - 1] : 0;
      let q = 0;
      if (f === 1) q = l; else if (f === 2) q = u; else if (f === 3) q = (l + u) >> 1;
      else if (f === 4) { const e = l + u - c, pa = Math.abs(e - l), pb = Math.abs(e - u), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? l : pb <= pc ? u : c; }
      out[i] = raw[y * (w + 1) + 1 + x] + q;
    }
  }
  return { gray: out, w, h };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const force = process.argv.includes("--force");
  for (const file of process.argv.slice(2).filter((a) => !a.startsWith("--"))) {
    const figs = unpackFigures(fs.readFileSync(file, "utf8"));
    let n = 0;
    for (const f of figs) {
      if (f.use === "extra" || f.noPage || f.fullPage || (!force && f.thinV === THIN_VERSION)) continue;
      const { gray, w, h } = decodeGrayPng(f.href), thin = KEEP_ORIGINAL.has(f.name) ? null : thinLines(gray, w, h, undefined, { noses: NOSES[f.name] }).gray;
      const line = thin && /Gemini/.test(f.source) ? keepBlobs(gray, thin, w, h, FACES[f.name]) : thin;
      f.thinHref = line ? bytesToDataUrl(await encodeGrayPng(line, w, h)) : undefined; // ya era fina: vale href
      f.thinV = THIN_VERSION; n++;
    }
    if (n) fs.writeFileSync(file, JSON.stringify(packFigures(figs)));
    console.log(file, "afinadas:", n);
  }
}
