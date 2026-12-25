// Dinosaurios de perfil (el pterodáctilo y el arqueopterix, con las alas abiertas), con cuerpo de una sola pieza: cada parte es un tubo de grosor variable
// (puntos [x, y, radio]) y las partes se funden en un único contorno. Los adornos siguen el lomo.
import { both, P, L, m, S, C, me, D, R, at, petal, scales, ml, mc, md } from "./trazos.mjs";
let taken = null, plain = false; // la flor ya puesta (los puntos la esquivan) y el modo sencillo de las copias pequeñas
const n1 = (v) => +v.toFixed(1);

// ---------- Cuerpo ----------
/** Tubo suave por los puntos [x, y, r]. t = 0…1 a lo largo; v = 1 en el lomo, −1 en el vientre (yendo de cola a cabeza). */
function limb(pts, step = 9) {
  const q = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
    for (let k = 0; k < step; k++) { const t = k / step; q.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } }
  q.push(pts.at(-1).slice());
  const len = [0]; for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const dir = (i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const side = (i, v) => { const [x, y, r] = q[i], [dx, dy] = dir(i); return [x + dy * r * v, y - dx * r * v]; };
  const find = (t) => { const s = t * len.at(-1); let i = 1; while (i < q.length - 1 && len[i] < s) i++; const k = Math.max(0, Math.min(1, (s - len[i - 1]) / (len[i] - len[i - 1] || 1))); return [i, k]; };
  const pos = (t, v = 0) => { const [i, k] = find(t), a = side(i - 1, v), b = side(i, v); return [n1(a[0] + (b[0] - a[0]) * k), n1(a[1] + (b[1] - a[1]) * k)]; };
  const turn = (t) => { const [i] = find(t), [dx, dy] = dir(i); return n1(Math.atan2(dy, dx) * 180 / Math.PI); };
  const line = (v, t0, t1, n = 16) => Array.from({ length: n + 1 }, (_, i) => `${i ? "L" : "M"}${pos(t0 + (t1 - t0) * i / n, v).join(" ")}`).join("");
  const outline = P(`M${q.map((_, i) => side(i, 1).map(n1).join(" ")).join("L")}L${q.map((_, i) => side(q.length - 1 - i, -1).map(n1).join(" ")).join("L")}Z`) + C(...q[0].map((v) => Math.max(0.3, n1(v))).map((v, j) => j < 2 ? n1(q[0][j]) : v)) + C(...q.at(-1).map(n1));
  return { outline, pos, turn,
    edge: (v, t0, t1) => L(line(v, t0, t1)),
    band: (t, v0 = 1, v1 = -1, k = 0.035) => { const a = pos(t, v0), b = pos(t, v1), c = pos(t + k, (v0 + v1) / 2); return L(`M${a.join(" ")}Q${c.join(" ")} ${b.join(" ")}`); },
    /** Pieza s (dibujada hacia arriba) apoyada en (t, v) y perpendicular al cuerpo. */
    put: (t, v, s, k = 1, tilt = 0) => at(...pos(t, v), s, k, turn(t) + tilt),
    dot: (t, v, r) => C(...pos(t, v), r) };
}
/** Funde varias formas en un solo contorno. */
const blend = (...s) => `<g style="stroke-width:calc(var(--ink) * var(--k, 1) * 2px)">${s.join("")}</g><g stroke="none">${s.join("")}</g>`;
/** Escala una figura entera sin adelgazar el trazo. */
const small = (x, y, k, s, sx = 1) => `<g transform="translate(${x} ${y}) scale(${k * sx} ${k})" style="--k:${n1(1 / k * 100) / 100};stroke-width:calc(var(--ink) * 1px / ${k})">${s}</g>`;
const seq = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (n > 1 ? i / (n - 1) : 0));

// ---------- Patas ----------
const foot = (x, y, l, h = 9) => P(`M${x - h * 0.9} ${y}C${x - h} ${y - h * 1.3} ${x + l * 0.4} ${y - h * 1.5} ${x + l * 0.8} ${y - h * 0.8}C${x + l * 1.1} ${y - h * 0.5} ${x + l * 1.05} ${y} ${x + l * 0.9} ${y}Z`);
const nails = (x, y, l) => plain ? "" : [0.42, 0.72].map((k) => L(`M${n1(x + l * k)} ${y}q1 -5 5 -5.5`)).join("");
/** Pata de terópodo: cadera, rodilla adelantada, tobillo atrasado y pie largo. */
const runner = (x, y, k = 1, bend = 0, b = 92) => { const l = limb([[x, y, 21 * k], [x + 9 + bend, y + (b - y) * 0.36, 14 * k], [x - 3 + bend, y + (b - y) * 0.66, 7.5 * k], [x + bend, b - 6, 6 * k]]);
  return { shape: l.outline + foot(x + bend, b, 25 * k), art: nails(x + bend, b, 25 * k), hip: [x, y], thigh: l.edge(1, 0.05, 0.5) + "", back: l.edge(-1, 0.02, 0.3) }; };
/** Pata de columna, para cuadrúpedos. */
const pillar = (x, y, r = 13, b = 92, lean = 0) => { const l = limb([[x, y, r * 1.35], [x + lean, (y + b) / 2, r], [x + lean, b - 7, r * 0.86]]), f = x + lean;
  return { shape: l.outline + P(`M${n1(f - r)} ${b}C${n1(f - r * 1.05)} ${b - 9} ${n1(f - r * 0.8)} ${b - 14} ${f} ${b - 14}C${n1(f + r * 0.9)} ${b - 14} ${n1(f + r * 1.3)} ${b - 8} ${n1(f + r * 1.2)} ${b}Z`),
    art: plain ? "" : [-0.35, 0.25, 0.8].map((k) => L(`M${n1(f + r * k - 2.6)} ${b}q2.8 -6 5.6 0`)).join(""), thigh: l.edge(1, 0.06, 0.42), back: l.edge(-1, 0.06, 0.42), hip: [x, y] }; };
const arm = (pts) => { const l = limb(pts), [x, y] = pts.at(-1); return blend(l.outline + [-14, 22, 58].map((t) => at(x, y, P("M-2.6 0L0 -10L2.6 0Z"), 1, 90 + t)).join("")); };

// ---------- Cara ----------
export const look = (x, y, r = 6.5) => plain ? D(x, y, r * 0.62) : C(x, y, r) + D(x, y, r * 0.66) + `<circle cx="${n1(x + r * 0.24)}" cy="${n1(y - r * 0.26)}" r="${n1(r * 0.24)}" stroke="none"/>`;
const tooth = (x, y, h = 5) => P(`M${x - 2.6} ${y}L${x} ${y + h}L${x + 2.6} ${y}Z`);
/** Cabezas: shape se funde con el cuerpo; art va encima. Miran a la derecha y nacen en (0, 0). */
const heads = {
  rex: () => ({ shape: P("M-19 8C-25 -14 -12 -31 7 -31C17 -31 22 -26 30 -25C43 -24 49 -16 48 -6C47 5 40 11 31 12C20 13 12 16 6 20C-4 24 -15 22 -19 8Z"), art: tooth(20, 1) + tooth(28, 0.5) + tooth(36, -1) + L("M47 -4C38 1 24 3 8 0Q2 -2 1 -8") + look(9, -14, 7) + (plain ? "" : L("M0 -23Q8 -28 17 -22")) + C(40, -14, 2) }),
  roar: () => ({ shape: P("M-19 8C-25 -14 -12 -31 7 -31C17 -31 22 -28 30 -29C43 -30 50 -22 48 -13C40 -8 28 -6 14 -2C22 6 32 12 42 14C42 22 32 26 22 24C10 22 4 18 -2 20C-12 22 -17 18 -19 8Z"), art: [[22, -5], [30, -7], [38, -9]].map(([x, y]) => tooth(x, y, 6)).join("") + [[24, 9], [32, 13]].map(([x, y]) => at(x, y, tooth(0, 0, 5), 1, 180)).join("") + look(9, -16, 7) + (plain ? "" : L("M0 -25Q8 -30 17 -24")) + C(41, -20, 2) }),
  slim: () => ({ shape: P("M-14 6C-19 -10 -9 -23 6 -23C16 -23 24 -17 34 -14C44 -11 48 -6 46 0C44 6 34 8 24 8C12 9 4 14 -2 16C-8 17 -13 14 -14 6Z"), art: tooth(24, 0, 4) + tooth(32, 0, 4) + L("M46 -2C34 2 20 2 8 -2") + look(7, -11, 6) + C(39, -7, 1.7) }),
  soft: () => ({ shape: P("M-14 6C-19 -10 -8 -22 7 -21C17 -20 22 -14 30 -11C39 -7 39 3 31 7C22 10 10 10 2 14C-7 17 -12 14 -14 6Z"), art: L("M36 0C28 5 18 4 11 -1") + look(6, -8, 5.8) + C(30, -5, 1.7) + (plain ? "" : L("M-1 -17Q5 -20 12 -16")) }),
  duck: () => ({ shape: P("M-15 8C-21 -12 -8 -26 8 -24C18 -22 22 -13 32 -9C42 -7 50 -3 48 4C46 11 34 11 26 9C14 9 6 16 -2 18C-9 19 -14 16 -15 8Z"), art: L("M48 2C36 5 24 4 12 -2") + look(6, -10, 6) + C(34, -3, 1.7) }),
};
const place = (h, x, y, t = 0) => ({ shape: at(x, y, h.shape, 1, t), art: at(x, y, h.art, 1, t) });

// ---------- Montaje ----------
/**
 * body: tubo de cola a cuello; near/far: patas; head: {shape, art}; behind: lo que asoma tras el lomo;
 * belly: [t0, t1] de las placas del vientre; deco: adornos por encima.
 */
function dino({ body, near = [], far = [], head, behind = "", belly, deco = "", extra = "", before = "" }) {
  const b = body.band ? body : limb(body);
  const plates = belly && !plain ? b.edge(-0.42, belly[0], belly[1]) + seq(belly[0] + 0.02, belly[1] - 0.02, plain ? 5 : belly[2] || 9).map((t) => b.band(t, -0.42, -1, 0.006)).join("") : "";
  return far.map((l) => blend(l.shape) + l.art).join("") + before + behind + blend(b.outline, head.shape) + plates
    + near.map((l) => blend(l.shape) + l.art).join("") + deco + head.art + extra;
}
/** Cresta: n piezas a lo largo del lomo, más altas en el centro. */
const crest = (b, t0, t1, n, h, w = 0.36, shape) => seq(t0, t1, plain ? n = Math.ceil(n / 2) : n).map((t, i) => { const k = 0.55 + 0.45 * Math.sin(Math.PI * (i + 0.5) / n), H = h * k; return b.put(t, 0.8, shape ? shape(H) : P(`M${n1(-H * w)} 4Q${n1(-H * w * 0.8)} ${n1(-H * 0.6)} 0 ${n1(-H)}Q${n1(H * w * 0.8)} ${n1(-H * 0.6)} ${n1(H * w)} 4Z`)); }).join("");
const plate = (h) => petal(-4, h, h * 0.42, 0.42) + (plain ? "" : petal(h * 0.12, h * 0.7, h * 0.18, 0.45));
const simple = (f) => { const was = plain; plain = true; const s = f(); plain = was; return s; };
const rosette = (x, y, r, n = 8) => (taken = [x, y, r], plain) ? C(x, y, r * 0.72) : C(x, y, r) + at(x, y, R(n, petal(r * 0.22, r * 0.86, r * 0.24)) + C(0, 0, r * 0.22));
const bands = (b, ts) => ts.filter((_, i) => !plain || i % 2 === 1).map((t) => b.band(t)).join("");
const spots = (b, list) => list.filter(([t, v, r]) => { const [x, y] = b.pos(t, v); return !taken || Math.hypot(x - taken[0], y - taken[1]) > r + taken[2] + 2.5; }).filter((_, i) => !plain || i % 2 === 0).map(([t, v, r]) => b.dot(t, v, plain ? r * 1.25 : r)).join("");

const REX = [[-94, -22, 1], [-84, -2, 5], [-62, 10, 11], [-30, 6, 22], [4, -2, 28], [28, -22, 22], [40, -46, 17], [46, -60, 16]];
const RUN = [[-98, -46, 1], [-80, -34, 5], [-56, -20, 11], [-26, -10, 20], [6, -10, 23], [28, -24, 17], [40, -42, 13], [46, -52, 13]];
const rexBody = (o = {}) => { const b = limb(o.body || (o.run ? RUN : REX)), run = o.run, hip = run ? runner(-8, 8, 1, 14) : runner(-10, 22, 1), farHip = run ? runner(8, 6, 0.9, -34, 84) : runner(16, 20, 0.9, 10, 87);
  return dino({ body: b, near: [hip], far: [farHip], head: place((heads[o.head || "rex"])(), ...(o.at || (o.run ? [48, -54, 6] : [48, -62, 0]))), belly: o.belly || [0.57, 0.92, 8], behind: o.behind ? o.behind(b) : crest(b, 0.1, 0.9, 13, 13), before: o.before || "",
    deco: rosette(...(o.run ? [-7, 11, 12] : [-8, 26, 13])) + bands(b, [0.07, 0.12, 0.17, 0.22]) + spots(b, [[0.32, 0.35, 4], [0.42, 0.45, 5], [0.53, 0.45, 5.5], [0.64, 0.42, 5], [0.75, 0.35, 4]]) + (o.arm ?? (o.run ? arm([[22, -8, 6.5], [34, 6, 5], [44, 2, 4]]) : arm([[28, -4, 7], [42, 6, 5], [50, 0, 4]]))), extra: o.extra ? o.extra(b) : "" }); };

const LONG = [[-96, 30, 1], [-86, 48, 4.5], [-66, 50, 10], [-36, 34, 23], [0, 28, 29], [28, 14, 21], [42, -18, 13], [46, -50, 10], [50, -74, 10]];
const longBody = (o = {}) => { const b = limb(o.body || LONG);
  return dino({ body: b, near: [pillar(-28, 46, 13), pillar(20, 42, 12.5)], far: [pillar(-6, 48, 11, 88), pillar(38, 40, 11, 88)], head: place(heads.soft(), ...(o.at || [54, -78, 0])), belly: [0.7, 0.94, 8],
    behind: o.behind ? o.behind(b) : crest(b, 0.08, 0.93, 17, 9, 0.5), deco: rosette(-6, 14, 12) + bands(b, [0.06, 0.1, 0.15, 0.2]) + spots(b, [[0.28, 0.2, 5], [0.34, 0.5, 4], [0.52, 0.4, 5], [0.6, 0.3, 4.4], [0.68, 0.25, 3.8], [0.76, 0.25, 3.4], [0.84, 0.25, 3]]) }); };

const heart = (x, y, k) => at(x, y, P("M0 12C-20 -4 -16 -18 -7 -18C-2 -18 0 -14 0 -11C0 -14 2 -18 7 -18C16 -18 20 -4 0 12Z"), k);
const swimmer = (pts, fins, head, deco) => { const b = limb(pts); return fins[0] + blend(b.outline, head.shape) + b.edge(-0.4, 0.2, 0.92) + deco(b) + fins[1] + head.art; };
const fin = (x, y, l, w, t) => at(x, y, P(`M${-w} 0C${-w * 1.3} ${-l * 0.5} ${-w * 0.9} ${-l * 0.85} ${w * 0.5} ${-l}C${w * 1.1} ${-l * 0.7} ${w * 1.2} ${-l * 0.3} ${w} 0Q0 ${w * 0.7} ${-w} 0Z`) + L(`M${-w * 0.35} ${-l * 0.2}C${-w * 0.5} ${-l * 0.5} ${-w * 0.2} ${-l * 0.7} ${w * 0.2} ${-l * 0.8}M${w * 0.3} ${-l * 0.2}Q${w * 0.3} ${-l * 0.45} ${w * 0.45} ${-l * 0.6}`), 1, t);
export const dinosaurios = {
  tiranosaurio: () => rexBody(),
  alosaurio: () => rexBody({ run: 1, head: "roar", behind: (b) => crest(b, 0.1, 0.9, 11, 14, 0.42) }),
  carnotauro: () => rexBody({ run: 1, behind: (b) => crest(b, 0.1, 0.9, 19, 8, 0.55) + P("M40 -74C30 -84 30 -96 40 -102C40 -92 46 -88 52 -84Z"), extra: () => P("M52 -80C48 -92 54 -102 66 -104C62 -96 66 -90 66 -80Q59 -84 52 -80Z") + L("M53 -89L64 -90") }),
  espinosaurio: () => rexBody({ head: "slim", at: [48, -62, 4], behind: (b) => { const a = b.pos(0.34, 0.7), z = b.pos(0.8, 0.7); return P(`M${a[0]} ${a[1]}C-46 -50 -40 -92 -8 -98C14 -98 26 -76 ${z[0]} ${z[1]}Z`) + [[-22, -8, -33, -72], [-10, -16, -16, -90], [2, -22, 1, -94], [14, -30, 14, -82]].map(([x, y, u, v]) => L(`M${x} ${y}Q${(x + u) / 2 - 3} ${(y + v) / 2} ${u} ${v}`)).join("") + crest(b, 0.08, 0.28, 4, 10); } }),
  dilofosaurio: () => rexBody({ head: "slim", behind: (b) => crest(b, 0.1, 0.72, 11, 11), before: at(40, -56, [-150, -118, -86, -54, -22, 10].map((t) => at(0, 0, petal(8, 42, 12, 0.7) + L("M0 -18V-32"), 1, t - 40)).join("")), extra: () => P("M40 -82C40 -100 56 -106 66 -98C70 -90 66 -82 60 -78Z") + L("M48 -84C50 -92 56 -96 61 -94") }),
  velociraptor: () => rexBody({ run: 1, head: "slim", extra: () => [-34, -10, 14].map((t) => at(44, -72, petal(0, 24, 6), 1, t - 30)).join(""), behind: (b) => crest(b, 0.55, 0.95, 7, 17, 0.3) + [-34, -12, 10, 32].map((t) => b.put(0.04, 0, petal(0, 30, 7), 1, -90 + t)).join(""), arm: [205, 182, 160].map((t, i) => at(24 + i * 6, 2 + i * 3, petal(0, 36 - i * 4, 7.5), 1, t)).join("") + arm([[20, -10, 6.5], [34, 6, 5], [46, 2, 4]]) }),
  terizinosaurio: () => rexBody({ head: "soft", at: [50, -76, 0], body: [[-90, 6, 1], [-80, 22, 6], [-58, 26, 13], [-28, 16, 25], [2, 4, 30], [24, -22, 20], [38, -52, 12], [44, -72, 11]], behind: (b) => crest(b, 0.1, 0.92, 15, 11),
    arm: blend(limb([[24, -14, 9], [44, -4, 7], [58, -14, 6]]).outline) + [16, 44, 72].map((t) => at(60, -14, P("M-4 0C-6 -22 2 -40 14 -50C10 -34 8 -16 4 0Z"), 1, 90 + t)).join("") }),
  paquicefalosaurio: () => rexBody({ head: "soft", at: [48, -58, 0], extra: () => P("M31 -71C24 -108 78 -108 74 -72Q52 -86 31 -71Z") + [[42, -87], [52, -92], [62, -87]].map(([x, y]) => C(x, y, 3.6)).join("") + [[32, -66], [31, -56], [34, -47]].map(([x, y]) => C(x, y, 3.4)).join(""), behind: (b) => crest(b, 0.1, 0.85, 17, 8, 0.55) }),

  braquiosaurio: () => longBody(),
  "diplodocus-pareja": () => { const one = simple(() => longBody({ body: [[-60, -34, 1], [-72, -6, 5], [-60, 26, 11], [-32, 34, 22], [0, 30, 26], [24, 10, 19], [35, -22, 12], [34, -54, 10], [42, -76, 10]], at: [47, -80, 4] })); return small(-53, 26, 0.62, one) + small(53, 26, 0.62, one, -1) + heart(0, -58, 1.25) + heart(0, -60, 0.6); },
  "braquiosaurios-pareja": () => small(-16, -8, 0.88, longBody()) + small(60, 48, 0.45, simple(() => longBody()), -1),
  "tiranosaurio-bebe": () => { const b = limb([[-74, 12, 1], [-64, 32, 6], [-42, 38, 14], [-10, 34, 25], [8, 12, 24], [12, -8, 20]]); return dino({ body: b, near: [runner(-10, 48, 0.95)], far: [runner(14, 48, 0.85, 8, 87)], head: { shape: "", art: "" }, behind: crest(b, 0.12, 0.8, 9, 12), deco: rosette(-9, 52, 10) + bands(b, [0.08, 0.15, 0.22]) + spots(b, [[0.36, 0.4, 4], [0.5, 0.5, 5], [0.62, 0.5, 4.4]]) + arm([[22, 16, 7], [36, 24, 5], [44, 18, 4]]), extra: small(4, -30, 1.55, blend(heads.rex().shape) + heads.rex().art + [-34, -8, 18].map((t) => at(2, -29, petal(0, 12, 3.6), 1, t)).join("") + C(24, -8, 3)) }); },
  "estegosaurio-bebe": () => { const b = limb([[-86, 20, 1], [-76, 38, 7], [-52, 42, 15], [-22, 32, 26], [6, 36, 25], [24, 40, 18]]); return dino({ body: b, near: [pillar(-26, 58, 12.5), pillar(10, 60, 11.5)], far: [pillar(-8, 58, 10.5, 88), pillar(26, 60, 10, 88)], head: { shape: "", art: "" }, behind: crest(b, 0.14, 0.86, 7, 44, 0.44, plate) + [-38, -6].map((t) => b.put(0.06, 0.5, P("M-4 0L0 -22L4 0Z"), 1, t)).join(""), deco: rosette(-9, 30, 12) + bands(b, [0.12, 0.19, 0.26]) + spots(b, [[0.42, 0.5, 5], [0.72, 0.5, 5]]), extra: small(40, 22, 1.5, blend(heads.soft().shape) + heads.soft().art + C(17, -3, 2.6)) }); },
  estegosaurio: () => { const b = limb([[-96, -4, 1], [-84, 18, 6], [-60, 28, 13], [-28, 22, 26], [6, 22, 29], [36, 34, 19], [58, 46, 13], [66, 50, 12]]);
    return dino({ body: b, near: [pillar(-26, 42, 14), pillar(24, 46, 11.5)], far: [pillar(-4, 46, 12, 88), pillar(40, 48, 10, 88)], head: place(heads.soft(), 66, 52, 14), belly: [0.72, 0.9, 4], behind: crest(b, 0.16, 0.92, 9, 46, 0.4, plate) + [-38, -6].map((t) => b.put(0.05, 0.5, P("M-4 0L0 -26L4 0Z"), 1, t)).join("") + [-150, -178].map((t) => b.put(0.08, -0.3, P("M-4 0L0 -24L4 0Z"), 1, t)).join(""), deco: rosette(-3, 13, 13) + bands(b, [0.13, 0.18, 0.23]) + spots(b, [[0.32, 0.4, 5], [0.36, -0.1, 4], [0.6, 0.4, 5], [0.68, 0.25, 4.4], [0.76, 0.25, 3.6]]) }); },
  triceratops: () => { const b = limb([[-96, 30, 1], [-84, 42, 7], [-60, 34, 16], [-28, 20, 28], [6, 18, 30], [30, 14, 22]]);
    const head = { shape: P("M24 0C30 -20 50 -22 62 -10C72 -2 84 8 96 26C90 36 82 34 78 30C74 40 60 44 48 40C30 36 20 20 24 0Z"), art: P("M52 -14C54 -40 66 -58 88 -70C82 -50 78 -26 66 -6Z") + L("M58 -28L71 -24M65 -43L76 -39") + P("M80 8C84 -2 90 -8 98 -10C96 0 96 10 91 18Z") + look(56, 8, 7) + L("M90 26C80 24 72 28 62 30Q56 30 54 26") + C(84, 20, 1.8) + P("M42 28L36 42L50 38Z") };
    return dino({ body: b, near: [pillar(-32, 40, 15), pillar(12, 42, 13)], far: [pillar(-10, 44, 13, 88), pillar(30, 44, 11, 88)], belly: undefined, head: { shape: "", art: "" }, behind: crest(b, 0.1, 0.6, 9, 9, 0.55), deco: rosette(-36, 14, 13) + bands(b, [0.1, 0.16, 0.22]) + spots(b, [[0.32, 0.5, 4], [0.66, 0.6, 4]]),
      extra: at(30, -6, seq(-162, 30, 9).map((t) => at(0, 0, at(0, -46, P("M-9 6C-9 -8 9 -8 9 6Z")), 1, t)).join("") + C(0, 0, 44) + C(0, 0, 34) + (plain ? "" : seq(-150, 18, 7).map((t) => at(0, 0, C(0, -39, 2.8), 1, t)).join("") + seq(-140, 10, 6).map((t) => at(0, 0, petal(12, 32, 7), 1, t)).join(""))) + blend(head.shape) + head.art }); },
  protoceratops: () => { const b = limb([[-94, 8, 1], [-86, 30, 7], [-62, 36, 16], [-28, 26, 26], [6, 24, 27], [28, 14, 20]]);
    return dino({ body: b, near: [pillar(-30, 44, 14), pillar(12, 46, 12)], far: [pillar(-10, 48, 12, 88), pillar(28, 46, 10.5, 88)], belly: undefined, head: { shape: "", art: "" }, behind: crest(b, 0.1, 0.65, 11, 9, 0.55), deco: rosette(-26, 17, 12) + bands(b, [0.1, 0.16, 0.22]) + spots(b, [[0.36, 0.5, 4], [0.64, 0.4, 5]]),
      extra: P("M24 26C-6 8 -14 -34 8 -66C34 -72 58 -50 60 -18Z") + P("M26 12C8 -4 4 -30 14 -50C32 -52 46 -38 48 -18Z") + [[-3, -2], [-6, -20], [-3, -38], [4, -54], [20, -64], [36, -58], [49, -44]].map(([x, y]) => C(x, y, 4)).join("") + blend(P("M20 4C26 -18 48 -24 62 -12C74 -2 88 4 94 24C90 34 82 32 78 28C72 38 56 42 44 38C26 34 14 22 20 4Z")) + look(52, 4, 7.5) + L("M88 24C78 22 70 26 60 28Q54 28 52 24") + C(82, 14, 1.8) + P("M66 -10Q72 -20 80 -18Q80 -8 76 0Z") }); },
  anquilosaurio: () => { const b = limb([[-70, -8, 5], [-66, 14, 6], [-50, 28, 11], [-22, 26, 25], [12, 26, 28], [40, 34, 19], [58, 40, 15]]);
    return dino({ body: b, near: [pillar(-20, 48, 13), pillar(28, 50, 12)], far: [pillar(0, 52, 11, 88), pillar(44, 50, 10, 88)], head: place(heads.soft(), 60, 42, 8), belly: undefined, behind: crest(b, 0.3, 0.92, 9, 26, 0.34), deco: spots(b, [[0.46, 0.55, 6], [0.57, 0.6, 6.5], [0.68, 0.6, 6], [0.79, 0.5, 5], [0.5, 0.05, 5.5], [0.62, 0.08, 6], [0.74, 0.05, 5]]) + bands(b, [0.12, 0.19, 0.26, 0.33]), extra: C(-82, -22, 15) + C(-58, -24, 15) + C(-70, -14, 12) + C(-82, -22, 6) + C(-58, -24, 6) + P("M50 24L44 8L60 18Z") }); },
  parasaurolofo: () => { const b = limb([[-96, -4, 1], [-84, 14, 6], [-60, 20, 13], [-28, 14, 25], [6, 10, 28], [30, -8, 20], [42, -34, 13], [46, -52, 12]]);
    return dino({ body: b, near: [runner(-14, 28, 1.02), pillar(26, 20, 8.5, 92, 4)], far: [runner(8, 28, 0.9, 4), pillar(38, 14, 7.5, 86, 8)], head: place(heads.duck(), 48, -56, 6), belly: [0.68, 0.94, 7], behind: crest(b, 0.1, 0.92, 19, 8, 0.6) + P("M58 -76C40 -76 18 -86 4 -102C22 -106 50 -100 66 -82Z") + L("M50 -84C38 -86 26 -92 18 -98"), deco: rosette(-12, 30, 13) + bands(b, [0.08, 0.13, 0.18]) + spots(b, [[0.3, 0.3, 4], [0.42, 0.45, 5], [0.54, 0.45, 5.4], [0.65, 0.4, 5], [0.76, 0.3, 4], [0.86, 0.25, 3]]) }); },
  coritosaurio: () => { const b = limb([[-96, -4, 1], [-84, 14, 6], [-60, 20, 13], [-28, 14, 25], [6, 10, 28], [30, -8, 20], [42, -34, 13], [46, -52, 12]]);
    return dino({ body: b, near: [runner(-14, 28, 1.02), pillar(26, 20, 8.5, 92, 4)], far: [runner(8, 28, 0.9, 4), pillar(38, 14, 7.5, 86, 8)], head: place(heads.duck(), 48, -56, 6), belly: [0.68, 0.94, 7], behind: crest(b, 0.1, 0.9, 11, 14, 0.5) + P("M32 -60C24 -88 40 -106 58 -102C72 -98 76 -84 72 -68Z") + [[44, -72, 40, -92], [52, -76, 53, -96], [60, -74, 65, -88]].map(([a, b, c, d]) => L(`M${a} ${b}L${c} ${d}`)).join(""), deco: rosette(-12, 30, 13) + bands(b, [0.08, 0.13, 0.18]) + spots(b, [[0.34, 0.4, 5], [0.46, 0.5, 4], [0.56, 0.3, 6], [0.67, 0.45, 4], [0.77, 0.25, 4.6]]) }); },

  plesiosaurio: () => swimmer([[-90, 40, 1], [-70, 40, 8], [-38, 30, 24], [-4, 26, 28], [28, 14, 19], [44, -14, 11], [44, -44, 9], [52, -64, 9]], [fin(-46, 36, 50, 11, -150) + fin(14, 28, 48, 11, 128), fin(-28, 46, 52, 13, -164) + fin(20, 36, 58, 14, 152)], place(heads.soft(), 56, -68, 4), (b) => rosette(-12, 22, 15) + spots(b, [[0.18, 0.2, 4], [0.26, 0.4, 5], [0.5, 0.4, 5], [0.6, 0.3, 4.4], [0.7, 0.25, 3.8], [0.8, 0.2, 3.2], [0.88, 0.2, 2.8]])),
  elasmosaurio: () => swimmer([[-80, -44, 1], [-78, -20, 6], [-60, 8, 16], [-28, 26, 26], [8, 30, 24], [40, 18, 14], [58, -10, 10], [46, -40, 9], [22, -54, 9], [16, -76, 9]], [fin(-44, 20, 46, 11, -128) + fin(28, 28, 44, 10, 120), fin(-20, 44, 52, 13, -172) + fin(12, 44, 50, 12, 150)], place(heads.soft(), 20, -82, 0), (b) => rosette(-14, 24, 14) + bands(b, [0.08, 0.13]) + spots(b, [[0.2, 0.2, 4], [0.27, 0.3, 5], [0.48, 0.35, 5], [0.56, 0.3, 4], [0.64, 0.2, 3.6], [0.72, 0.2, 3.2], [0.8, 0.2, 3], [0.88, 0.2, 2.8]])),
  mosasaurio: () => { const b = limb([[-70, -66, 3], [-74, -36, 8], [-56, -4, 15], [-22, 14, 23], [14, 10, 24], [42, -8, 19], [54, -20, 17]]); const h = place(heads.rex(), 56, -24, 10);
    return P("M-70 -60C-92 -66 -98 -84 -94 -98C-80 -94 -70 -88 -66 -78C-56 -90 -42 -94 -30 -92C-34 -74 -48 -60 -66 -58Z") + fin(-34, 20, 40, 10, -140) + fin(32, 18, 44, 11, 124) + crest(b, 0.12, 0.88, 13, 13) + blend(b.outline, h.shape) + b.edge(-0.42, 0.25, 0.95) + seq(0.28, 0.92, 12).map((t) => b.band(t, -0.42, -1, 0.004)).join("") + bands(b, [0.1, 0.16, 0.22]) + rosette(-6, 8, 13) + spots(b, [[0.32, 0.3, 4], [0.4, 0.35, 5], [0.62, 0.4, 5], [0.71, 0.4, 4.4], [0.8, 0.4, 4]]) + fin(-20, 32, 46, 12, -166) + fin(16, 32, 52, 13, 148) + h.art; },
  ictiosaurio: () => { const b = limb([[-66, 34, 4], [-58, 8, 8], [-38, -16, 18], [-4, -28, 26], [30, -18, 22], [50, 2, 14], [62, 24, 6], [70, 46, 3]]);
    return P("M-68 26C-88 28 -98 44 -98 62C-84 58 -74 56 -68 48C-62 62 -50 72 -34 74C-34 54 -46 36 -60 30Z") + P("M-12 -48C-14 -72 -2 -88 18 -94C14 -78 18 -62 26 -46Z") + L("M-2 -56C-2 -68 4 -78 10 -82") + blend(b.outline) + b.edge(-0.35, 0.16, 0.8) + rosette(-10, -30, 13) + bands(b, [0.08, 0.14]) + spots(b, [[0.24, 0.3, 4], [0.31, 0.4, 5], [0.54, 0.45, 5], [0.62, 0.4, 4]]) + look(...b.pos(0.71, 0.1), 7) + b.edge(-0.1, 0.78, 0.99) + fin(8, -8, 48, 13, -168) + fin(-30, -4, 30, 8, -160); },
  pterodactilo: () => m("M6 -14C22 -50 52 -72 98 -70C90 -58 88 -44 90 -28C76 -30 66 -22 62 -8C50 -12 40 -6 36 8C26 4 14 8 6 18Z") + ml("M14 -14C32 -42 58 -58 86 -62M14 -4C32 -26 54 -34 80 -36M14 6C28 -8 42 -14 56 -14") + mc(40, -34, 5) + mc(58, -46, 4) + mc(25, -18, 4) + both(blend(limb([[7, 34, 7], [14, 56, 4.5], [18, 70, 3.5]]).outline) + [-24, 0, 24].map((t) => at(18, 72, P("M-2.4 0L0 12L2.4 0Z"), 1, t)).join("")) + blend(P("M0 -30C16 -30 20 -10 18 10C16 32 8 48 0 56C-8 48 -16 32 -18 10C-20 -10 -16 -30 0 -30Z")) + (plain ? C(0, 8, 7) : at(0, 8, R(8, petal(3, 13, 3.6)) + C(0, 0, 3))) + L("M-12 28Q0 34 12 28M-8 40Q0 45 8 40")
    + blend(P("M0 -94C5 -80 15 -66 16 -50C17 -38 10 -26 0 -26C-10 -26 -17 -38 -16 -50C-15 -66 -5 -80 0 -94Z"), P("M-5 -32H5L0 0Z")) + mc(8.5, -46, 5) + md(8.5, -46, 3) + petal(62, 84, 4) + L("M0 -34V-8"),
  arqueopterix: () => both(seq(118, 40, 7).map((t, i) => at(16, -8, petal(6, 62 + 20 * Math.sin(i / 6 * Math.PI * 0.9), 13, 0.75) + L(`M0 -22V${n1(-46 - 16 * Math.sin(i / 6 * Math.PI * 0.9))}`), 1, t)).join("") + seq(112, 48, 5).map((t) => at(14, -8, petal(2, 36, 11, 0.7), 1, t)).join("")) + both(at(0, 44, petal(0, 50, 11, 0.7), 1, 152) + at(0, 44, petal(0, 54, 11, 0.7), 1, 168)) + at(0, 44, petal(0, 54, 11, 0.7), 1, 180)
    + blend(P("M0 -34C20 -34 26 -8 24 14C22 38 10 54 0 58C-10 54 -22 38 -24 14C-26 -8 -20 -34 0 -34Z"), C(0, -50, 24)) + both(at(0, -70, petal(0, 24, 7), 1, 32)) + at(0, -70, petal(0, 28, 7)) + look(10, -54, 7) + look(-10, -54, 7) + P("M-7 -44H7L0 -28Z") + scales([10, 16, 20, 16, 10], -14, 12, 11),

  // Éste de frente: su gola ya es un mandala
  "triceratops-frontal": () => both([8, 28, 48, 68, 88, 108].map((t) => at(0, -14, C(0, -72, 11), 1, t)).join("")) + C(0, -14, 72) + both([14, 38, 62, 86].map((t) => at(0, -14, petal(36, 64, 9), 1, t)).join("")) + S("M0 -46C26 -46 42 -24 42 0C44 22 30 34 24 52C18 74 8 88 0 94") + m("M16 -26C26 -44 48 -58 62 -88C70 -56 56 -26 34 -12Z") + ml("M28 -32L40 -24M42 -52L54 -42") + S("M0 12C8 22 12 36 10 48L0 50") + look(27, 2, 8) + look(-27, 2, 8) + me(9, 62, 5, 7, 24) + L("M-15 78Q0 86 15 78") + C(0, -24, 5) + C(0, -8, 4) + C(0, 4, 3),
};

/** La misma silueta con menos detalle: a 25 mm, en los anillos, lo fino se cerraría en negro. */
export const dinosauriosAnillo = Object.fromEntries(Object.entries(dinosaurios).map(([k, f]) => [k, () => simple(f)]));
