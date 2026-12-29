// Devuelve al paquete de animales los dibujos de la lámina original de quien usa la app (los conserva el
// historial de git) y les pinta los ojos y rasgos que se perdieron al separarlos.
//   node scripts/restauraLaminas.mjs   (luego: node scripts/miniaturas.mjs y npm run sw:rev)
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";
import { encodeGrayPng, bytesToDataUrl } from "../js/core/grayPng.js";
import { STAMP_VERSION } from "../js/core/lineArt.js";
import { stampRaster } from "../js/core/lineArt.js";
import { checkFigure } from "../js/core/figureChecks.js";
import { thinLines, THIN_VERSION } from "../js/core/thinLines.js";
import { NOSES, decodeGrayPng } from "./thinFigures.mjs";

const ORIGIN = "0fa24eb~1:assets/figuras-animales.json", FILE = "assets/figuras-animales.json";

// En píxeles del dibujo. eyes: [x, y, radio] que se pintan; seen: ojos que ya trae (sólo se protege su cara);
// nose: [x, y, rx, ry] macizo; lines y rings: trazos y manchas que se añaden.
export const FIXES = {
  oso: { seen: [[1395, 290]] }, ciervo: { eyes: [[121, 444, 17]] }, zorro: { eyes: [[1274, 330, 19]] }, buho: { seen: [[580, 280], [825, 275]] },
  tejon: { eyes: [[1278, 258, 14]] }, ardilla: { seen: [[290, 540]] }, erizo: { eyes: [[1284, 519, 21]] }, conejo: { seen: [[245, 570]] },
  suricata: { seen: [[950, 110]] }, tucan: { eyes: [[736, 170, 25]] }, koala: { eyes: [[425, 390, 27], [765, 375, 27]], nose: [597, 426, 60, 88] },
  morsa: { eyes: [[1125, 175, 18], [1310, 160, 18]] }, tigre: { eyes: [[1362, 185, 17]], lines: [[[330, 130], [420, 200], [440, 330]], [[520, 110], [590, 200], [600, 320]], [[720, 105], [780, 200], [775, 330]], [[920, 100], [960, 190], [940, 300]]] },
  mapache: { eyes: [[1175, 290, 20], [1345, 285, 18]] }, avestruz: { eyes: [[205, 80, 17]] }, lemur: { eyes: [[1330, 488, 26]] }, castor: { eyes: [[385, 215, 19]] },
  capibara: { seen: [[1165, 205]] }, canguro: { eyes: [[1310, 320, 18], [1200, 985, 11]] }, camello: { eyes: [[1290, 110, 17]] }, bisonte: { eyes: [[250, 470, 19]] },
  llama: { eyes: [[1110, 245, 19]] }, "zorro-artico": { seen: [[285, 340]] }, rinoceronte: { eyes: [[1205, 290, 17]] }, perezoso: { eyes: [[161, 775, 20], [367, 690, 20]] },
  ornitorrinco: { seen: [[1100, 140]] }, guepardo: { eyes: [[165, 225, 17]], rings: [[520, 330, 24], [690, 480, 26], [600, 640, 24], [840, 620, 26], [780, 830, 24], [430, 520, 22]] },
  "ornitorrinco-nadando": { eyes: [[395, 700, 17]] }, "oso-hormiguero": { eyes: [[255, 370, 17]] }, kiwi: { eyes: [[1145, 260, 20]] }, equidna: { seen: [[285, 620]] },
  facoquero: { seen: [[985, 265]] }, "panda-rojo": { eyes: [[185, 365, 27]], seen: [[385, 355]] }, camaleon: { eyes: [[1240, 212, 30]] },
  mofeta: { eyes: [[165, 770, 19]], lines: [[[420, 720], [620, 810], [840, 750], [1040, 735], [1200, 830]]] },
  leopardo: { eyes: [[1385, 175, 17]], rings: [[470, 350, 24], [600, 300, 26], [720, 390, 24], [850, 310, 26], [980, 400, 24], [1100, 310, 22], [590, 440, 22], [860, 480, 22], [1110, 470, 22]] },
  wombat: { eyes: [[1185, 340, 21], [1400, 300, 17]] },
};

/** La tinta sólo oscurece y el blanco sólo aclara: el borde suave de un trazo no borra lo que ya hay. */
const put = (g, w, h, x, y, v, white) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = white ? Math.max(g[y * w + x], v) : Math.min(g[y * w + x], v); };
/** Elipse maciza de borde suave, negra (ink) o blanca. */
function disc(g, w, h, cx, cy, rx, ry, white = false) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
    const d = (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry), a = Math.max(0, Math.min(1, 0.5 - d));
    if (a > 0) put(g, w, h, x, y, Math.round(white ? 255 * a : 255 * (1 - a)), white);
  }
}
const HALF = 9; // medio grosor de las líneas añadidas
function stroke(g, w, h, pts) { // curva suave (Catmull-Rom) a base de discos, afinada en las puntas
  const n = pts.length - 1, steps = 160 * n;
  for (let i = 0; i <= steps; i++) {
    const u = i / 160, k = Math.min(n - 1, u | 0), t = u - k, [a, b, c, d] = [pts[k - 1] || pts[k], pts[k], pts[k + 1], pts[k + 2] || pts[k + 1]];
    const q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    const r = HALF * (0.55 + 0.45 * Math.sin(Math.PI * i / steps)); disc(g, w, h, q(0), q(1), r, r);
  }
}

async function restore(name, fix, src) {
  const { gray, w, h } = decodeGrayPng(src.href);
  const cls = Uint8Array.from(src.cls), noses = [...(NOSES[name] || [])], long = Math.max(w, h);
  for (const [x, y, r] of fix.eyes || []) {
    disc(gray, w, h, x, y, r, r * 1.12);
    if (r >= 14) disc(gray, w, h, x + r * 0.3, y - r * 0.4, r * 0.28, r * 0.28, true);
    noses.push([x / long, y / long]);
  }
  if (fix.nose) { const [x, y, a, b] = fix.nose; disc(gray, w, h, x, y, a, b); disc(gray, w, h, x - a * 0.35, y - b * 0.5, a * 0.22, b * 0.16, true); noses.push([x / long, y / long]); }
  for (const l of fix.lines || []) stroke(gray, w, h, l);
  for (const [x, y, r] of fix.rings || []) stroke(gray, w, h, Array.from({ length: 9 }, (_, k) => [x + r * 1.25 * Math.cos(k * Math.PI / 4), y + r * Math.sin(k * Math.PI / 4)]));
  // Tinta nueva y cara: el relleno de la página no pone nada encima de los ojos
  for (let k = 0; k < cls.length; k++) if (gray[k] < 128) cls[k] = 0;
  for (const [x, y] of [...(fix.eyes || []), ...(fix.seen || []), ...(fix.nose ? [fix.nose] : [])]) {
    const R = long * 0.055;
    for (let v = Math.max(0, (y - R) | 0); v < Math.min(h, y + R); v++) for (let u = Math.max(0, (x - R) | 0); u < Math.min(w, x + R); u++) if (Math.hypot(u - x, v - y) < R && cls[v * w + u] === 1) cls[v * w + u] = 3;
  }
  const png = async (g, a = w, b = h) => bytesToDataUrl(await encodeGrayPng(g, a, b)), href = await png(gray);
  // Sello de las coronas (~25 mm): línea de ~0,45 mm, más ligera que la de la lámina
  const light = thinLines(gray, w, h, 0.018, { noses }).gray || gray, small = cls.map((c, k) => light[k] < 128 ? 0 : c || 1);
  const st = stampRaster(small, w, h, 720, 0.002), thin = thinLines(gray, w, h, undefined, { noses }).gray;
  const fig = { name, use: "figura", source: src.source, rightsConfirmed: src.rightsConfirmed, theme: src.theme, srcLong: src.srcLong, w, h, cls, href, stampHref: await png(st.gray, st.w, st.h), stampV: STAMP_VERSION };
  if (thin) fig.thinHref = await png(thin);
  fig.thinV = THIN_VERSION;
  const r = checkFigure(fig, fig.use, fig);
  if (!r.ready) console.log("REVISAR", name, r.checks.filter((c) => c.level === "error").map((c) => c.msg).join(" "));
  return fig;
}

if (!isMainThread) { // cada proceso rehace su parte
  const out = [];
  for (const { name, src } of workerData) out.push(await restore(name, FIXES[name], src));
  parentPort.postMessage(out);
} else {
  const old = unpackFigures(execFileSync("git", ["show", ORIGIN], { maxBuffer: 1 << 28 }).toString("utf8"));
  const figs = unpackFigures(fs.readFileSync(FILE, "utf8"));
  const jobs = Object.keys(FIXES).map((name) => ({ name, src: old.find((f) => f.name === name) }));
  const n = Math.max(1, Math.min(6, os.cpus().length >> 1));
  const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, ko) => new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k) }).on("message", ok).on("error", ko))));
  for (const fig of parts.flat()) { const i = figs.findIndex((f) => f.name === fig.name); if (i < 0) figs.push(fig); else figs[i] = fig; }
  fs.writeFileSync(FILE, JSON.stringify(packFigures(figs)));
  console.log(Object.keys(FIXES).length, "figuras restauradas de", figs.length);
}
