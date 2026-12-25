#!/usr/bin/env node
// Repara figuras de un paquete a partir de sus regiones (cls), que conservan el dibujo completo:
//   --redraw a,b   vuelve a trazar la imagen: recupera contornos que el suavizado del conversor cortó
//   --hollow a,b   además vacía el negro macizo: queda su contorno y un hueco que se puede colorear
//   --fine a,b     como --hollow, pero vacía también trazos algo más finos (para figuras muy negras)
//   --close a,b    cierra las rendijas del contorno: el interior que se contaba como fondo pasa a ser figura
// «all» = todas las del paquete; «a..b» = de la figura a a la b, en el orden del archivo.
//
// Después hay que rehacer la línea fina: node scripts/thinFigures.mjs paquete.json
//
//   node scripts/repairFigures.mjs assets/figuras-espacio.json --hollow eclipse-solar-1 [--out otro.json]
import fs from "node:fs";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";
import { encodeGrayPng, bytesToDataUrl } from "../js/core/grayPng.js";
import { distanceTransform } from "../js/core/lineArt.js";
import { withStamp } from "../js/core/figureImport.js";
import { thickInkMask, checkFigure, THIN_KEEP, THIN_GAP } from "../js/core/figureChecks.js";

const argv = process.argv.slice(2), file = argv[0];
const arg = (k) => { const i = argv.indexOf("--" + k); return i < 0 ? "" : argv[i + 1]; };
if (!file || !["redraw", "hollow", "fine", "close"].some(arg)) { console.error("uso: node scripts/repairFigures.mjs paquete.json --redraw a,b --hollow c,d [--out x.json]"); process.exit(2); }

const figs = unpackFigures(fs.readFileSync(file, "utf8"));
const pick = (spec) => new Set(spec.split(",").filter(Boolean).flatMap((s) => {
  if (s === "all") return figs.map((f) => f.name);
  const [a, b] = s.split(".."), i = figs.findIndex((f) => f.name === a), j = b ? figs.findIndex((f) => f.name === b) : i;
  if (i < 0 || j < i) throw new Error(`no está en el paquete: ${s}`);
  return figs.slice(i, j + 1).map((f) => f.name);
}));

function blur(src, w, h, r) { // tres medias móviles ≈ gaussiana
  let a = src;
  for (let pass = 0; pass < 3; pass++) for (const [n, m, sn, sm] of [[h, w, w, 1], [w, h, 1, w]]) {
    const o = new Float32Array(a.length);
    for (let l = 0; l < n; l++) {
      let sum = 0;
      const at = (k) => a[l * sn + Math.min(m - 1, Math.max(0, k)) * sm];
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let k = 0; k < m; k++) { o[l * sn + k * sm] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); }
    }
    a = o;
  }
  return a;
}

/** Vacía la tinta maciza en cls: los huecos grandes se rellenan con mandalas (1), los pequeños quedan en blanco (3). */
function hollow(fig, k = 1) {
  const { w, h } = fig, L = Math.max(w, h), cls = fig.cls.slice(), { mask } = thickInkMask(cls, w, h, L * THIN_KEEP * k, L * THIN_GAP * k);
  let inside = 0;
  for (let i = 0; i < cls.length; i++) if (cls[i] === 1 || cls[i] === 3 || mask[i]) inside++;
  const seen = new Uint8Array(w * h), minHole = (Math.max(w, h) * 0.008) ** 2 * 4;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    const comp = [s]; seen[s] = 1;
    for (let k = 0; k < comp.length; k++) for (const j of [comp[k] - 1, comp[k] + 1, comp[k] - w, comp[k] + w]) if (mask[j] && !seen[j]) { seen[j] = 1; comp.push(j); }
    if (comp.length < minHole) continue; // una mota blanca dentro de un trazo parece un defecto de impresión
    for (const i of comp) cls[i] = comp.length > inside * 0.025 ? 1 : 3;
  }
  return cls;
}

/** El fondo que no se alcanza desde el borde sin cruzar una rendija (< 2 × gap) es interior; la rendija se cierra con línea. */
function closeGaps(fig) {
  const { w, h } = fig, cls = fig.cls.slice(), gap = Math.max(w, h) * 0.02, line = Math.max(w, h) * 0.003;
  const flood = (free, seeds) => { // máscara de lo alcanzable desde las semillas
    const seen = new Uint8Array(w * h), st = [];
    for (const i of seeds) if (free(i) && !seen[i]) { seen[i] = 1; st.push(i); }
    while (st.length) {
      const i = st.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && free(j)) { seen[j] = 1; st.push(j); }
    }
    return seen;
  };
  const wall = Uint8Array.from(cls, (c) => (c === 2 ? 0 : 1)), d = distanceTransform(wall, w, h, false);
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  // El borde de la imagen puede estar a menos de «gap» de la figura: ahí se entra igual
  const nearEdge = (i) => { const x = i % w, y = (i / w) | 0; return Math.min(x, y, w - 1 - x, h - 1 - y) < 3; };
  const far = flood((i) => cls[i] === 2 && (d[i] > gap || nearEdge(i)), border);
  const dFar = distanceTransform(far, w, h, false);
  const out = Uint8Array.from(cls, (c, i) => (c === 2 && dFar[i] <= gap + 1 ? 1 : 0));
  const dOut = distanceTransform(out, w, h, false);
  for (let i = 0; i < cls.length; i++) if (cls[i] === 2 && !out[i]) cls[i] = dOut[i] <= line ? 0 : 1;
  return cls;
}

async function draw(fig, cls) {
  const { w, h } = fig, long = Math.max(w, h), ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = cls[i] === 0 ? 1 : 0;
  const d = distanceTransform(ink, w, h, false), grow = long * 0.002;
  const field = new Float32Array(w * h);
  for (let i = 0; i < field.length; i++) field[i] = d[i] <= grow ? 1 : 0;
  // Los escalones de cls miden lo que un píxel del original ampliado: el suavizado los redondea
  const step = Math.max(1, Math.min(8, long / (fig.srcLong || long))), r = Math.max(1, Math.round(step * 0.45));
  const v = blur(field, w, h, r), gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = Math.round(255 * (1 - Math.max(0, Math.min(1, (v[i] - 0.42) * r * 2 + 0.5))));
  const href = bytesToDataUrl(await encodeGrayPng(gray, w, h));
  return withStamp({ ...fig, cls, href, stampHref: undefined, stampV: undefined, thinHref: undefined, thinV: undefined, metrics: undefined });
}

const redraw = pick(arg("redraw")), hollowed = pick(arg("hollow")), fine = pick(arg("fine")), closed = pick(arg("close"));
for (let i = 0; i < figs.length; i++) {
  const f = figs[i];
  if (![redraw, hollowed, fine, closed].some((s) => s.has(f.name))) continue;
  figs[i] = await draw(f, closed.has(f.name) ? closeGaps(f) : fine.has(f.name) ? hollow(f, 0.7) : hollowed.has(f.name) ? hollow(f) : f.cls);
  const res = checkFigure(figs[i], f.use, f);
  console.log(res.ready ? "lista   " : "NO LISTA", f.name, res.checks.filter((c) => c.level === "error").map((c) => c.msg).join(" "));
}
fs.writeFileSync(arg("out") || file, JSON.stringify(packFigures(figs)));
