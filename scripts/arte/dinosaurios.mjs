// Dinosaurios de garabato tierno: siluetas redondas de una sola línea, patas cortas, ojo de punto,
// sonrisa y pocas manchas grandes. Cada parte es un tubo de grosor variable (puntos [x, y, radio]);
// las partes se funden en un único contorno, y eso deja zonas amplias para colorear.
import { both, P, L, C, D, E, R, at, petal } from "./trazos.mjs";
let plain = false; // versión de los anillos: la misma silueta con menos detalle
const simple = (f) => { const was = plain; plain = true; const s = f(); plain = was; return s; };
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
/** Escala una figura entera sin adelgazar el trazo; sx = −1 la voltea. */
const small = (x, y, k, s, sx = 1) => `<g transform="translate(${x} ${y}) scale(${k * sx} ${k})" style="--k:${n1(100 / k) / 100};stroke-width:calc(var(--ink) * 1px / ${k})">${s}</g>`;
const flip = (s) => small(0, 0, 1, s, -1);
const seq = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (n > 1 ? i / (n - 1) : 0));
const tube = (...pts) => limb(pts).outline;

// ---------- Piezas ----------
/** Pata corta; toe > 0 le añade un pie hacia delante. */
const stub = (x, y, r = 12, b = 90, toe = 0) => P(`M${x - r} ${y}L${n1(x - r * 0.92)} ${b - 6}Q${n1(x - r * 0.9)} ${b} ${n1(x - r * 0.4)} ${b}H${n1(x + r * 0.5 + toe)}Q${n1(x + r + toe)} ${b} ${n1(x + r * 0.95 + toe * 0.9)} ${b - 6}Q${n1(x + r * 0.9 + toe * 0.4)} ${b - 11} ${n1(x + r * 0.92)} ${b - 14}L${x + r} ${y}Z`);
const toes = (x, r = 12, b = 90, toe = 0) => plain ? "" : [0.05, 0.55].map((k) => L(`M${n1(x + r * k + toe * 0.8)} ${b}v-5`)).join("");
/** Púa de punta redonda y placa de hoja, dibujadas hacia arriba. */
const spike = (h, w = h * 0.68) => P(`M${n1(-w)} 6L-2 ${n1(-h + 2.5)}Q0 ${n1(-h - 0.5)} 2 ${n1(-h + 2.5)}L${n1(w)} 6Z`);
const plate = (h) => P(`M${n1(-h * 0.26)} 8C${n1(-h * 0.62)} ${n1(-h * 0.45)} ${n1(-h * 0.3)} ${n1(-h * 0.85)} 0 ${n1(-h)}C${n1(h * 0.3)} ${n1(-h * 0.85)} ${n1(h * 0.62)} ${n1(-h * 0.45)} ${n1(h * 0.26)} 8Z`);
/** n piezas a lo largo del lomo, mayores en el centro. */
const row = (b, t0, t1, n, h, piece = spike) => seq(t0, t1, n).map((t, i) => b.put(t, 0.92, piece((piece === spike ? h + 3 : h) * (0.65 + 0.35 * Math.sin(Math.PI * (i + 0.5) / n))))).join("");
const spots = (list) => list.filter((_, i) => !plain || i % 2 === 0).map(([x, y, r]) => C(x, y, r)).join("");
const dashes = (list) => plain ? "" : list.map(([x, y]) => L(`M${x} ${y}q3 2 6 0`)).join("");
/** Cara de perfil: ojo de punto, sonrisa y mejilla. */
const face = (x, y, { mouth = 15, dy = 13, eye = 4.4, cheek = 5, nose } = {}) => D(x, y, eye) + L(`M${x + mouth - 9} ${y + dy - 2}Q${x + mouth} ${y + dy + 5} ${x + mouth + 9} ${y + dy - 3}`) + (cheek && !plain ? C(x - 5, y + dy - 1, cheek) : "") + (nose && !plain ? D(...nose, 1.5) : "");
const fangs = (list) => list.map(([x, y]) => P(`M${x - 3} ${y}L${x} ${y + 6.5}L${x + 3} ${y}Z`)).join("");

/** Cuadrúpedo: b, tubo de cola a cabeza; legs = [trasera, delantera]; back, lo que asoma tras el lomo. */
function walker(b, { legs, r = 12, y = 52, back = "", more = "", front = "" }) {
  const [p, q] = legs;
  return blend(stub(p + r * 2.1, y, r * 0.86, 86)) + blend(stub(q + r * 1.8, y, r * 0.86, 86)) + back + blend(b.outline, stub(p, y, r), stub(q, y, r), more) + toes(p, r) + toes(q, r) + front;
}
/** Bípedo rechoncho y erguido. */
const STAND = [[-92, 62, 2], [-74, 68, 9], [-44, 56, 21], [-10, 36, 34], [2, 2, 29], [6, -30, 27], [10, -52, 28]];
function stander({ back = () => "", head = tube([10, -56, 28], [38, -54, 24], [56, -51, 19]), deco = "", mouth, arms, top = "", eye = [28, -66], nose = [66, -60] } = {}) {
  const b = limb(STAND);
  return blend(stub(22, 56, 12, 87, 7)) + back(b) + blend(b.outline, stub(-14, 58, 13.5, 91, 8), head) + toes(-14, 13.5, 91, 8) + top
    + (arms ?? blend(tube([24, 2, 7], [38, 9, 6], [47, 5, 5.5])) ) + (mouth ?? L("M72 -46C58 -38 44 -38 32 -43") + fangs([[44, -40], [54, -41], [64, -43]])) + D(...eye, 4.8) + (plain ? "" : D(...nose, 1.6) + C(eye[0] - 5, eye[1] + 16, 5)) + (deco || spots([[-14, 22, 7], [-34, 48, 5.5], [-6, 48, 5], [-12, -8, 5.5], [-54, 60, 4], [4, 14, 4]]));
}
/** Bípedo ligero, con el cuerpo tendido. */
const DASH = [[-96, -12, 2], [-76, 0, 7], [-46, 12, 17], [-10, 18, 28], [20, 6, 25], [36, -20, 18], [44, -46, 19]];
function runner({ back = () => "", head = tube([44, -50, 20], [66, -46, 15], [80, -43, 11.5]), arms, mouth, top = "", deco = "", eye = [52, -57] } = {}) {
  const b = limb(DASH);
  return blend(stub(16, 30, 9.5, 86, 9)) + back(b) + blend(b.outline, stub(-14, 32, 11.5, 90, 10), head) + toes(-14, 11.5, 90, 10) + top + (arms ?? blend(tube([30, 6, 6], [42, 14, 5.4], [50, 10, 5])))
    + (mouth ?? L("M88 -38C78 -32 66 -33 58 -38")) + D(...eye, 4.4) + (plain ? "" : D(83, -48, 1.5) + C(eye[0] - 5, eye[1] + 14, 4.4)) + (deco || spots([[-12, 10, 6.5], [8, -2, 5], [-34, 8, 5], [-54, 4, 3.8], [12, 18, 4.4], [-22, 26, 4]]));
}
const flipper = (x, y, l, t) => at(x, y, P(`M-9 0C-14 ${n1(-l * 0.5)} -10 ${n1(-l * 0.95)} 1 ${-l}C12 ${n1(-l * 0.9)} 13 ${n1(-l * 0.45)} 9 0Q0 8 -9 0Z`) + (plain ? "" : L(`M0 ${n1(-l * 0.4)}V${n1(-l * 0.72)}`)), 1, t);
/** Nadador: aletas del otro lado, cuerpo y aletas de este. */
const swim = (b, far, near, { more = "", front = "", back = "" } = {}) => far.map((a) => flipper(...a)).join("") + back + blend(b.outline, more) + near.map((a) => flipper(...a)).join("") + front;
const wave = (y) => plain ? "" : L(`M-86 ${y}q9 -9 18 0t18 0M50 ${y}q9 -9 18 0t18 0`);
const heart = (x, y, k) => at(x, y, P("M0 12C-20 -4 -16 -18 -7 -18C-2 -18 0 -14 0 -11C0 -14 2 -18 7 -18C16 -18 20 -4 0 12Z"), k);

const longneck = () => { const b = limb([[-96, 50, 2], [-80, 60, 8], [-54, 50, 20], [-14, 34, 34], [20, 26, 30], [40, -2, 17], [45, -36, 13], [50, -64, 14], [62, -76, 15.5], [76, -73, 12.5]]);
  return walker(b, { legs: [-32, 18], r: 13, back: row(b, 0.1, 0.86, 13, 9), front: face(63, -81, { mouth: 14, dy: 12, cheek: 4, nose: [81, -79] }) + spots([[-14, 18, 8], [12, 10, 6.5], [-36, 32, 6], [-6, 40, 5], [-56, 46, 4.4], [38, -34, 4], [14, 32, 4.6]]) }); };
const duckbill = (crest, back) => { const b = limb([[-96, 24, 2], [-78, 34, 9], [-48, 32, 20], [-10, 28, 32], [20, 8, 25], [35, -22, 16], [42, -48, 17], [58, -52, 15], [78, -45, 11.5], [86, -43, 10]]);
  return blend(stub(10, 52, 10, 86)) + blend(stub(42, 16, 7, 84)) + (back ? back(b) : "") + blend(b.outline, stub(-18, 50, 14), stub(28, 14, 8), crest.shape || "") + toes(-18, 14) + (crest.art || "") + face(54, -58, { mouth: 24, dy: 15, cheek: 4.4, nose: [82, -48] }) + spots([[-12, 14, 7.5], [10, 4, 6], [-34, 24, 5.5], [-6, 36, 5], [-54, 30, 4], [24, -14, 4.4]]); };

export const dinosaurios = {
  tiranosaurio: () => stander({ back: (b) => row(b, 0.1, 0.97, 12, 14) }),
  alosaurio: () => runner({ back: (b) => row(b, 0.08, 0.95, 13, 12), head: tube([44, -52, 20], [64, -56, 14], [80, -60, 10]) + tube([48, -40, 12], [64, -31, 7.5], [76, -27, 6]), mouth: fangs([[66, -44], [74, -49], [82, -51]]) + L("M88 -53C74 -46 64 -40 54 -41C62 -37 70 -34 80 -32"), eye: [54, -60] }),
  carnotauro: () => flip(stander({ back: (b) => row(b, 0.1, 0.86, 15, 9), top: P("M10 -80C2 -92 6 -100 12 -103C14 -95 20 -90 26 -84Z") + P("M34 -80C34 -92 42 -98 50 -99C48 -92 50 -86 52 -77Z") })),
  espinosaurio: () => runner({ back: (b) => P("M-58 4C-54 -52 -22 -80 2 -78C24 -74 30 -52 34 -26Z") + [[-34, -4, -36, -44], [-14, -8, -14, -66], [6, -12, 8, -70]].map(([a, c, x, y]) => L(`M${a} ${c}L${x} ${y}`)).join(""), head: tube([44, -50, 19], [70, -45, 12.5], [88, -42, 9.5]), mouth: L("M94 -37C82 -32 70 -33 58 -38") + fangs([[72, -34], [82, -35]]) }),
  dilofosaurio: () => stander({ back: (b) => row(b, 0.08, 0.6, 7, 12) + at(-2, -34, [-104, -78, -52, -26, 0].map((t) => at(0, 0, petal(4, 50, 13, 0.75), 1, t)).join("")), top: P("M14 -80C10 -98 24 -106 32 -98C36 -92 34 -86 34 -80Z") + P("M34 -80C34 -96 46 -100 52 -92C55 -86 52 -80 50 -76Z") }),
  velociraptor: () => runner({ back: (b) => [-40, -12, 16].map((t) => at(-88, -8, petal(0, 32, 8), 1, -78 + t)).join("") + [-44, -18, 8].map((t) => at(44, -64, petal(0, 26, 7), 1, t)).join(""), arms: [206, 180, 154].map((t, i) => at(32 + i * 5, 6 + i * 2, petal(0, 32 - i * 3, 8), 1, t)).join("") + blend(tube([28, 4, 6], [42, 12, 5.4], [52, 8, 5])) }),
  terizinosaurio: () => stander({ back: (b) => row(b, 0.1, 0.97, 17, 9), head: tube([10, -58, 26], [34, -56, 20], [48, -53, 16]), mouth: L("M60 -46Q50 -38 40 -44"), nose: [57, -60], deco: spots([[-14, 26, 7], [-36, 50, 5.5], [-10, -10, 5.5], [-54, 60, 4], [-12, 46, 5]]),
    arms: [96, 122, 148].map((t) => at(48, 4, P("M-6 2C-8 -20 0 -40 10 -50C12 -32 10 -14 6 2Z"), 1, t)).join("") + blend(tube([20, 0, 9], [36, 8, 8], [48, 4, 8])) }),
  paquicefalosaurio: () => flip(runner({ back: (b) => row(b, 0.08, 0.7, 11, 8), top: P("M26 -58C22 -94 74 -94 72 -58Q50 -72 26 -58Z") + spots([[42, -76, 4], [56, -76, 4]]) + [[25, -54], [27, -44]].map(([x, y]) => C(x, y, 4.4)).join(""), eye: [55, -53] })),

  braquiosaurio: () => longneck(),
  "diplodocus-pareja": () => { const b = limb([[-58, -14, 2], [-72, 8, 7], [-62, 36, 14], [-28, 40, 30], [6, 34, 29], [26, 8, 17], [30, -26, 13], [32, -52, 13.5], [44, -66, 15], [58, -63, 12]]);
    const one = walker(b, { legs: [-40, 6], r: 12.5, y: 56, back: row(b, 0.14, 0.86, 10, 9), front: D(46, -71, 4.6) + L("M50 -58Q58 -52 65 -60") + spots([[-26, 26, 8], [2, 20, 7], [-48, 40, 5], [22, -4, 4.6], [-12, 44, 5]]) }); return small(-48, 26, 0.68, one) + small(48, 26, 0.68, one, -1) + heart(0, -48, 1.5); },
  "braquiosaurios-pareja": () => small(-18, -10, 0.9, longneck()) + small(56, 44, 0.5, simple(longneck), -1),
  estegosaurio: () => { const b = limb([[-98, 40, 2], [-82, 48, 8], [-54, 40, 21], [-12, 30, 36], [24, 38, 29], [50, 52, 18], [68, 56, 17.5], [82, 57, 14]]);
    return walker(b, { legs: [-36, 16], r: 13, y: 56, back: [-64, -30].map((t) => at(-88, 42, spike(20, 5), 1, t)).join("") + row(b, 0.2, 0.84, 7, 42, plate), front: face(70, 50, { mouth: 15, dy: 14, cheek: 4.6, nose: [88, 52] }) + spots([[-14, 18, 8], [12, 24, 6.5], [-40, 34, 6], [-4, 44, 5], [-60, 42, 4.4], [32, 40, 5]]) }); },
  triceratops: () => { const b = limb([[-98, 34, 2], [-82, 44, 9], [-50, 36, 25], [-10, 26, 37], [26, 28, 33]]);
    return walker(b, { legs: [-40, 10], r: 13.5, y: 54, front: at(38, 14, seq(-150, 60, 7).map((t) => at(0, 0, C(0, -38, 8), 1, t)).join("") + C(0, 0, 38) + (plain ? "" : seq(-140, 30, 6).map((t) => at(0, 0, C(0, -29, 3.6), 1, t)).join(""))) + P("M40 6C38 -20 48 -40 62 -50C66 -32 64 -10 58 6Z") + P("M80 24C82 12 90 6 97 6C97 16 96 24 92 32Z") + blend(tube([44, 24, 23], [68, 34, 18], [84, 40, 11.5])) + P("M52 8C54 -14 66 -30 82 -36C82 -20 78 -2 70 14Z") + D(58, 24, 4.6) + L("M90 45Q78 52 66 45") + (plain ? "" : C(52, 38, 4.8) + D(85, 34, 1.5)) + spots([[-26, 14, 8], [-54, 34, 6], [-22, 42, 5.5], [-72, 42, 4]]) }); },
  protoceratops: () => { const b = limb([[-96, 26, 2], [-80, 40, 9], [-48, 38, 24], [-8, 30, 34], [26, 32, 29]]);
    return flip(walker(b, { legs: [-38, 10], r: 13, y: 56, back: row(b, 0.14, 0.7, 8, 9), front: P("M58 38C20 44 -6 14 4 -22C10 -42 30 -44 38 -30C48 -44 68 -38 70 -16C70 0 66 20 58 38Z") + [[4, -10], [6, -24], [16, -35], [28, -36], [46, -37], [58, -33], [68, -22]].map(([x, y]) => C(x, y, 5.5)).join("") + (plain ? "" : L("M18 10C10 -4 14 -26 24 -26C32 -26 34 -18 38 -12C42 -22 50 -26 56 -20C60 -14 59 -8 58 -2")) + blend(tube([44, 24, 24], [68, 34, 18], [84, 42, 10])) + D(58, 22, 4.6) + L("M90 47Q78 53 66 46") + (plain ? "" : C(51, 36, 4.8) + D(83, 34, 1.5)) + spots([[-26, 20, 7.5], [-52, 36, 5.5], [-20, 44, 5]]) })); },
  anquilosaurio: () => { const b = limb([[-78, 2, 7], [-78, 26, 7.5], [-58, 44, 14], [-16, 40, 33], [24, 46, 28], [52, 56, 18], [70, 58, 17], [82, 59, 13.5]]);
    return walker(b, { legs: [-34, 18], r: 12.5, y: 60, back: row(b, 0.3, 0.86, 8, 20), more: C(-88, -8, 14) + C(-68, -8, 14), front: face(70, 52, { mouth: 14, dy: 13, cheek: 4.4, nose: [89, 54] }) + [[-34, 28], [-12, 22], [10, 28], [-22, 46], [0, 46], [24, 44]].filter((_, i) => !plain || i % 2 === 0).map(([x, y]) => at(x, y, P("M-7 5L-1.5 -6.5Q0 -8 1.5 -6.5L7 5Q0 8 -7 5Z"))).join("") }); },
  parasaurolofo: () => duckbill({ shape: tube([48, -60, 11], [26, -78, 9.5], [2, -88, 7]), art: L("M40 -68Q26 -78 10 -84") }, (b) => row(b, 0.1, 0.6, 9, 8)),
  coritosaurio: () => flip(duckbill({ art: P("M27 -56C22 -90 44 -102 60 -90C68 -84 68 -74 67 -66Q48 -72 27 -56Z") + (plain ? L("M46 -72V-86") : L("M38 -72L36 -84M48 -74L49 -90M58 -73L61 -83")) }, (b) => row(b, 0.1, 0.66, 12, 9))),

  plesiosaurio: () => { const b = limb([[-96, 34, 2], [-78, 36, 8], [-48, 34, 21], [-10, 32, 31], [20, 20, 25], [38, -6, 14.5], [42, -36, 12.5], [48, -58, 14], [60, -68, 15], [74, -65, 12]]);
    return swim(b, [[-24, 50, 36, 208], [34, 34, 36, 132]], [[-38, 50, 44, 202], [14, 46, 46, 150]], { front: face(61, -73, { mouth: 14, dy: 12, cheek: 4, nose: [79, -71] }) + spots([[-14, 18, 8], [10, 12, 6], [-40, 30, 6], [28, -2, 4.6], [-60, 34, 4.2], [38, -34, 3.8], [-6, 38, 5]]) + wave(94) }); },
  elasmosaurio: () => { const b = limb([[-70, -34, 2], [-80, -10, 7], [-66, 20, 16], [-28, 40, 29], [14, 38, 28], [46, 18, 17], [58, -14, 13], [48, -46, 12.5], [22, -58, 13], [6, -66, 15], [-8, -62, 12]]);
    return flip(swim(b, [[-34, 58, 32, 214], [40, 42, 34, 128]], [[-16, 62, 38, 190], [20, 58, 40, 152]], { front: D(4, -71, 4.6) + L("M0 -57Q-8 -51 -15 -58") + (plain ? "" : C(11, -61, 4)) + spots([[-24, 28, 8], [4, 24, 7], [-52, 20, 5.5], [30, 20, 5.5], [48, -4, 4.4], [44, -34, 4], [-6, 46, 5]]) })); },
  mosasaurio: () => { const b = limb([[-66, -50, 6], [-76, -28, 9], [-62, 4, 16], [-26, 26, 27], [16, 22, 29], [44, 2, 24], [62, -8, 20], [80, -8, 14]]);
    return swim(b, [[-20, 44, 32, 204], [40, 26, 32, 142]], [[-32, 40, 38, 214], [18, 42, 42, 166]], { back: P("M-62 -48C-88 -50 -98 -68 -94 -84C-80 -84 -70 -76 -64 -66C-58 -80 -44 -88 -30 -86C-30 -66 -44 -50 -62 -48Z") + row(b, 0.16, 0.78, 10, 13), front: D(60, -16, 4.8) + L("M92 0C78 10 62 10 50 4") + fangs([[60, 7], [70, 7], [80, 4]]) + (plain ? "" : C(46, -4, 5) + D(86, -14, 1.6)) + spots([[-22, 14, 7.5], [6, 8, 7], [-50, 8, 5.5], [-4, 34, 5], [-66, -14, 4.4], [26, 22, 5]]) }); },
  ictiosaurio: () => { const b = limb([[-76, 30, 5], [-62, 8, 11], [-34, -12, 24], [2, -16, 32], [34, 0, 26], [54, 22, 15], [70, 44, 6], [76, 54, 4.5]]);
    return swim(b, [[18, 14, 30, 150]], [[-6, 8, 44, 192]], { back: P("M-72 24C-92 24 -100 42 -98 58C-86 58 -78 52 -74 44C-68 58 -54 66 -40 62C-42 44 -54 28 -72 24Z") + P("M-20 -36C-20 -62 -6 -78 12 -82C10 -66 14 -52 22 -38Z"), front: D(42, 0, 4.8) + L("M42 18Q54 24 66 44") + (plain ? "" : C(32, 12, 4.8)) + spots([[-6, -24, 8], [18, -18, 6], [-32, -14, 6], [-52, 4, 4.6], [-14, -4, 5]]) + wave(88) }); },
  pterodactilo: () => both(P("M8 -14C24 -50 56 -66 96 -58C100 -56 99 -52 96 -50C86 -40 82 -28 82 -12C70 -18 58 -14 52 0C42 -6 30 -2 22 14L6 22Z") + (plain ? "" : L("M22 -14C38 -36 60 -46 84 -48M24 2C36 -14 52 -24 70 -26")) + blend(stub(9, 40, 5.5, 74)) + toes(9, 5.5, 74)) + at(0, -56, P("M-8 4C-10 -20 -4 -34 0 -42C4 -34 10 -20 8 4Z"))
    + blend(E(0, 18, 21, 36), C(0, -34, 25)) + D(-10, -40, 4.4) + D(10, -40, 4.4) + P("M-8 -32Q0 -37 8 -32L1.5 -4Q0 -1 -1.5 -4Z") + (plain ? "" : both(C(17, -29, 4.2))) + spots([[0, 14, 6], [-9, 28, 4.4], [9, 28, 4.4], [0, 40, 4]]),
  arqueopterix: () => both(seq(122, 58, 5).map((t, i) => at(14, -2, petal(4, 62 + 18 * Math.sin((i + 0.5) / 5 * Math.PI), 15, 0.75), 1, t)).join("") + (plain ? "" : seq(116, 66, 3).map((t) => at(14, -2, petal(0, 38, 13, 0.7), 1, t)).join(""))) + [148, 212, 180].map((t) => at(0, 38, petal(0, 58, 13, 0.75), 1, t)).join("") + [-30, 30, 0].map((t) => at(0, -62, petal(0, 32, 9), 1, t)).join("")
    + blend(E(0, 20, 28, 36), C(0, -36, 29)) + D(-11, -40, 4.8) + D(11, -40, 4.8) + P("M-7 -31Q0 -35 7 -31L1 -20Q0 -19 -1 -20Z") + (plain ? "" : both(C(18, -28, 4.4))) + [[-12, 6], [2, 6], [-5, 18], [9, 18], [-12, 30], [2, 30]].map(([x, y]) => L(`M${x} ${y}q5 6 10 0`)).join(""),

  "tiranosaurio-bebe": () => { const b = limb([[-72, 62, 2], [-58, 68, 8], [-32, 60, 18], [-4, 50, 28], [4, 22, 26]]);
    return blend(stub(18, 62, 11, 87, 6)) + row(b, 0.12, 0.8, 6, 12) + at(-26, -52, spike(16), 1, -42) + at(-10, -66, spike(16), 1, -18) + at(10, -70, spike(16), 1, 4) + at(-34, -32, spike(14), 1, -68) + blend(b.outline, stub(-12, 64, 12, 91, 7)) + toes(-12, 12, 91, 7) + blend(tube([4, -28, 43], [38, -22, 36], [54, -18, 30])) + blend(tube([22, 38, 6.5], [35, 45, 6], [43, 41, 5.5])) + D(30, -36, 7) + (plain ? "" : `<circle cx="32.4" cy="-38.6" r="2.2" stroke="none"/>` + C(20, -14, 7) + D(72, -30, 2)) + L("M78 -8C62 4 44 4 32 -4") + fangs([[48, 1], [60, 0]]) + spots([[-10, 54, 6], [-30, 60, 4.6], [2, 40, 4]]); },
  "estegosaurio-bebe": () => { const b = limb([[-92, 48, 2], [-76, 56, 8], [-50, 50, 19], [-16, 44, 30], [12, 46, 28]]);
    return flip(walker(b, { legs: [-38, 6], r: 12, y: 60, back: row(b, 0.18, 0.86, 5, 40, plate), front: at(20, -12, plate(30), 1, -34) + at(42, -20, plate(30), 1, 6) + blend(tube([32, 18, 36], [58, 24, 30])) + D(54, 14, 6.6) + (plain ? "" : `<circle cx="56.2" cy="11.6" r="2.1" stroke="none"/>` + C(42, 34, 6.4) + D(80, 18, 1.8)) + L("M58 36Q70 44 80 34") + spots([[-22, 34, 7], [-46, 48, 5], [-12, 54, 5]]) })); },
  // De frente: su gola ya es un mandala
  "triceratops-frontal": () => at(0, -6, R(14, C(0, -76, 13)) + C(0, 0, 76) + (plain ? "" : seq(54, 306, 13).map((t) => at(0, 0, C(0, -66, 4.4), 1, t)).join(""))) + both(P("M16 -30C18 -58 32 -78 52 -88C56 -62 50 -36 36 -18Z") + (plain ? "" : L("M26 -46L45 -40M34 -64L51 -60"))) + blend(E(0, 14, 48, 42), E(0, 40, 34, 32)) + P("M-9 34C-9 20 -4 8 0 2C4 8 9 20 9 34Q0 40 -9 34Z") + both(D(26, 10, 6) + (plain ? "" : `<circle cx="28" cy="8" r="2" stroke="none"/>` + C(36, 26, 6.5))) + L("M-14 52Q0 62 14 52"),
};

/** La misma silueta con menos detalle: a 25 mm, en los anillos, lo fino se cerraría en negro. */
export const dinosauriosAnillo = Object.fromEntries(Object.entries(dinosaurios).map(([k, f]) => [k, () => simple(f)]));
