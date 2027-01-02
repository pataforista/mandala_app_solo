#!/usr/bin/env node
// Guarda en los paquetes la versión de línea fina (thinHref) de cada figura que puede ir a página completa,
// para que la app no tenga que calcularla (~1 s por figura). Sólo rehace las que falten.
//
//   node scripts/thinFigures.mjs assets/figuras-*.json [--force]
import fs from "node:fs";
import zlib from "node:zlib";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";
import { encodeGrayPng, bytesToDataUrl } from "../js/core/grayPng.js";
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
      f.thinHref = thin ? bytesToDataUrl(await encodeGrayPng(thin, w, h)) : undefined; // ya era fina: vale href
      f.thinV = THIN_VERSION; n++;
    }
    if (n) fs.writeFileSync(file, JSON.stringify(packFigures(figs)));
    console.log(file, "afinadas:", n);
  }
}
