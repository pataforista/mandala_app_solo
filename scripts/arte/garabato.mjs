// scripts/arte/garabato.mjs
// Estilo «garabato tierno», común a dinosaurios, animales, criaturas marinas y mitología: siluetas
// redondas de una sola línea, patas cortas, ojo de punto, sonrisa y zonas amplias para colorear.
// Cada parte es un tubo de grosor variable (puntos [x, y, radio]); las partes se funden en un contorno.
import { both, P, L, C, D, E, at, petal } from "./trazos.mjs";
export let plain = false; // versión de los anillos: la misma silueta con menos detalle
export const simple = (f) => { const was = plain; plain = true; const s = f(); plain = was; return s; };
export const n1 = (v) => +v.toFixed(1);

// ---------- Cuerpo ----------
/** Tubo suave por los puntos [x, y, r]. t = 0…1 a lo largo; v = 1 en el lomo, −1 en el vientre (yendo de cola a cabeza). */
export function limb(pts, step = 9) {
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
  const outline = P(`M${q.map((_, i) => side(i, 1).map(n1).join(" ")).join("L")}L${q.map((_, i) => side(q.length - 1 - i, -1).map(n1).join(" ")).join("L")}Z`) + C(...q[0].map((v) => Math.max(0.3, n1(v))).map((v, j) => j < 2 ? n1(q[0][j]) : v)) + C(...q.at(-1).map(n1))
    // Círculos por dentro: en los giros cerrados el contorno se cruza y el relleno dejaría agujeros
    + q.filter((_, i) => i % 3 === 1 && i < q.length - 1).map(([x, y, r]) => C(n1(x), n1(y), n1(Math.max(0.2, r * 0.94)))).join("");
  return { outline, pos, turn,
    edge: (v, t0, t1) => L(line(v, t0, t1)),
    /** Contorno abierto por el arranque: los dos lados desde t0 y la punta redonda. */
    open: (t0) => L(`${line(1, t0, 1)}A${n1(q.at(-1)[2])} ${n1(q.at(-1)[2])} 0 0 1${line(-1, 1, t0).slice(1)}`),
    band: (t, v0 = 1, v1 = -1, k = 0.035) => { const a = pos(t, v0), b = pos(t, v1), c = pos(t + k, (v0 + v1) / 2); return L(`M${a.join(" ")}Q${c.join(" ")} ${b.join(" ")}`); },
    /** Pieza s (dibujada hacia arriba) apoyada en (t, v) y perpendicular al cuerpo. */
    put: (t, v, s, k = 1, tilt = 0) => at(...pos(t, v), s, k, turn(t) + tilt),
    dot: (t, v, r) => C(...pos(t, v), r) };
}
/** Funde varias formas en un solo contorno. */
export const blend = (...s) => `<g style="stroke-width:calc(var(--ink) * var(--k, 1) * 2px)">${s.join("")}</g><g stroke="none">${s.join("")}</g>`;
/** Escala una figura entera sin adelgazar el trazo; sx = −1 la voltea. */
export const small = (x, y, k, s, sx = 1) => `<g transform="translate(${x} ${y}) scale(${k * sx} ${k})" style="--k:${n1(100 / k) / 100};stroke-width:calc(var(--ink) * 1px / ${k})">${s}</g>`;
export const flip = (s) => small(0, 0, 1, s, -1);
export const seq = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (n > 1 ? i / (n - 1) : 0));
export const tube = (...pts) => limb(pts).outline;

// ---------- Piezas ----------
/** Pata corta; toe > 0 le añade un pie hacia delante. */
export const stub = (x, y, r = 12, b = 90, toe = 0) => P(`M${x - r} ${y}L${n1(x - r * 0.92)} ${b - 6}Q${n1(x - r * 0.9)} ${b} ${n1(x - r * 0.4)} ${b}H${n1(x + r * 0.5 + toe)}Q${n1(x + r + toe)} ${b} ${n1(x + r * 0.95 + toe * 0.9)} ${b - 6}Q${n1(x + r * 0.9 + toe * 0.4)} ${b - 11} ${n1(x + r * 0.92)} ${b - 14}L${x + r} ${y}Z`);
/** Pata larga: muslo ancho, caña más fina y pie redondo hacia delante. */
export const leg = (x, y, r = 12, b = 90) => { const q = (u) => n1(x + r * u); return P(`M${q(-1.25)} ${y - 6}C${q(-1.2)} ${n1(y + (b - y) * 0.35)} ${q(-0.78)} ${n1(y + (b - y) * 0.5)} ${q(-0.82)} ${b - 9}Q${q(-0.9)} ${b} ${q(-0.2)} ${b}H${q(0.7)}Q${q(1.5)} ${b} ${q(1.35)} ${b - 7}Q${q(1.2)} ${b - 13} ${q(0.78)} ${b - 15}C${q(0.74)} ${n1(y + (b - y) * 0.5)} ${q(1.15)} ${n1(y + (b - y) * 0.35)} ${q(1.25)} ${y - 6}Z`); };
export const toes = (x, r = 12, b = 90, toe = 0) => plain ? "" : [0.05, 0.55].map((k) => L(`M${n1(x + r * k + toe * 0.8)} ${b}v-5`)).join("");
/** Púa de punta redonda y placa de hoja, dibujadas hacia arriba. */
export const spike = (h, w = h * 0.68) => P(`M${n1(-w)} 6L-2 ${n1(-h + 2.5)}Q0 ${n1(-h - 0.5)} 2 ${n1(-h + 2.5)}L${n1(w)} 6Z`);
export const plate = (h) => P(`M${n1(-h * 0.26)} 8C${n1(-h * 0.62)} ${n1(-h * 0.45)} ${n1(-h * 0.3)} ${n1(-h * 0.85)} 0 ${n1(-h)}C${n1(h * 0.3)} ${n1(-h * 0.85)} ${n1(h * 0.62)} ${n1(-h * 0.45)} ${n1(h * 0.26)} 8Z`);
/** n piezas a lo largo del lomo, mayores en el centro. */
export const row = (b, t0, t1, n, h, piece = spike) => seq(t0, t1, n).map((t, i) => b.put(t, 0.92, piece((piece === spike ? h + 3 : h) * (0.65 + 0.35 * Math.sin(Math.PI * (i + 0.5) / n))))).join("");
export const spots = (list) => list.filter((_, i) => !plain || i % 2 === 0).map(([x, y, r]) => C(x, y, r)).join("");
export const dashes = (list) => plain ? "" : list.map(([x, y]) => L(`M${x} ${y}q3 2 6 0`)).join("");
/** Cara de perfil: ojo de punto, sonrisa y mejilla. */
export const face = (x, y, { mouth = 15, dy = 13, eye = 4.4, cheek = 5, nose } = {}) => D(x, y, eye) + L(`M${x + mouth - 9} ${y + dy - 2}Q${x + mouth} ${y + dy + 5} ${x + mouth + 9} ${y + dy - 3}`) + (cheek && !plain ? C(x - 5, y + dy - 1, cheek) : "") + (nose && !plain ? D(...nose, 1.5) : "");
export const fangs = (list) => list.map(([x, y]) => P(`M${x - 3} ${y}L${x} ${y + 6.5}L${x + 3} ${y}Z`)).join("");

/** Cuadrúpedo: b, tubo de cola a cabeza; legs = [trasera, delantera]; back, lo que asoma tras el lomo. */
export function walker(b, { legs, r = 12, y = 52, back = "", more = "", front = "" }) {
  const [p, q] = legs;
  if (y < 50) return blend(leg(p + r * 2.3, y - 8, r * 0.88, 86)) + blend(leg(q + r * 1.9, y - 8, r * 0.88, 86)) + back + blend(b.outline, leg(p, y, r), leg(q, y, r), more) + toes(p + r * 0.35, r) + toes(q + r * 0.35, r) + front;
  return blend(stub(p + r * 2.1, y, r * 0.86, 86)) + blend(stub(q + r * 1.8, y, r * 0.86, 86)) + back + blend(b.outline, stub(p, y, r), stub(q, y, r), more) + toes(p, r) + toes(q, r) + front;
}
export const flipper = (x, y, l, t) => at(x, y, P(`M-9 0C-14 ${n1(-l * 0.5)} -10 ${n1(-l * 0.95)} 1 ${-l}C12 ${n1(-l * 0.9)} 13 ${n1(-l * 0.45)} 9 0Q0 8 -9 0Z`) + (plain ? "" : L(`M0 ${n1(-l * 0.4)}V${n1(-l * 0.72)}`)), 1, t);
/** Nadador: aletas del otro lado, cuerpo y aletas de este. */
export const swim = (b, far, near, { more = "", front = "", back = "" } = {}) => far.map((a) => flipper(...a)).join("") + back + blend(b.outline, more) + near.map((a) => flipper(...a)).join("") + front;
export const wave = (y) => plain ? "" : L(`M-86 ${y}q9 -9 18 0t18 0M50 ${y}q9 -9 18 0t18 0`);
export const heart = (x, y, k) => at(x, y, P("M0 12C-20 -4 -16 -18 -7 -18C-2 -18 0 -14 0 -11C0 -14 2 -18 7 -18C16 -18 20 -4 0 12Z"), k);

// ---------- Caras de frente y piezas para animales ----------
/** Detalle que desaparece en la versión de los anillos. */
export const det = (s) => plain ? "" : s;
export const O = (x, y, a, b = a, t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${t} ${x} ${y})" fill="#000" stroke="none"/>`;
export const eyes = (x, y, r = 5) => both(D(x, y, r)) + det([x, -x].map((u) => `<circle cx="${n1(u + r * 0.3)}" cy="${n1(y - r * 0.32)}" r="${n1(r * 0.28)}" stroke="none"/>`).join(""));
/** Marca una línea como rasgo de la cara (ojo cerrado, boca): su zona queda libre de relleno. */
export const mark = (s) => s.replaceAll("<path ", '<path data-eye="1" ');
export const shut = (x, y, w = 7) => both(mark(L(`M${x - w} ${y}Q${x} ${y + w} ${x + w} ${y}`)));
export const cheeks = (x, y, r = 5) => det(both(C(x, y, r)));
/** Boca de «w» bajo el hocico. */
export const smile = (y, w = 8, x = 0) => L(`M${x - w} ${y}Q${n1(x - w * 0.5)} ${n1(y + w * 0.8)} ${x} ${y}Q${n1(x + w * 0.5)} ${n1(y + w * 0.8)} ${x + w} ${y}`);
export const grin = (y, w = 8, x = 0) => L(`M${x - w} ${y}Q${x} ${n1(y + w)} ${x + w} ${y}`);
export const whiskers = (x, y, l = 20) => det(both(L(`M${x} ${y}l${l} -4M${x} ${y + 7}l${l} 3`)));
export const ear = (x, y, len, w, t, inner = 0.6) => both(at(x, y, petal(-6, len, w, 0.4) + (inner && !plain ? petal(2, len * inner + 4, w * 0.5, 0.4) : ""), 1, t));
export const roundEar = (x, y, r, k = 0.52) => both(C(x, y, r) + det(C(x, y, r * k)));
/** Lana o nube: círculos fundidos. */
export const wool = (...c) => blend(c.map((a) => C(...a)).join(""));
/** Anillos de una cola o franjas de un tubo. */
export const rings = (b, ts) => ts.filter((_, i) => !plain || i % 2 === 0).map((t) => b.band(t)).join("");
export const tail = (pts, ts = []) => { const b = limb(pts); return blend(b.outline) + rings(b, ts); };
/** Plumas en abanico: ángulos (0 = arriba) y largo de cada una. */
export const fan = (x, y, list, w = 11) => list.map(([t, l]) => at(x, y, petal(0, l, w, 0.75), 1, t)).join("");
/** Ala de plumas vista de lado, que nace en (x, y) y se abre hacia arriba y atrás. */
export const wingUp = (x, y, k = 1, t = 0) => at(x, y, fan(0, 0, plain ? [[-92, 58 * k], [-62, 70 * k], [-30, 76 * k]] : [[-104, 50 * k], [-82, 62 * k], [-60, 72 * k], [-38, 78 * k], [-16, 78 * k]], 12 * k + (plain ? 5 : 0)) + det(fan(0, 0, [[-84, 32 * k], [-54, 38 * k], [-24, 40 * k]], 10 * k)), 1, t);
/** Ala de murciélago hacia la izquierda; con mir() sirve la pareja. */
export const batWing = (x, y, k = 1, t = 0) => { const q = (...a) => a.map((v) => n1(v * k)).join(" "); return at(x, y, P(`M${q(4, 4)}C${q(0, -30)} ${q(-14, -58)} ${q(-42, -74)}C${q(-50, -56)} ${q(-62, -42)} ${q(-80, -34)}C${q(-68, -30)} ${q(-60, -20)} ${q(-58, -6)}C${q(-46, -14)} ${q(-36, -12)} ${q(-30, 2)}C${q(-20, -6)} ${q(-8, -2)} ${q(4, 14)}Z`) + det(L(`M${q(-40, -68)}Q${q(-52, -34)} ${q(-56, -12)}M${q(-38, -66)}Q${q(-36, -30)} ${q(-30, -4)}`)), 1, t); };
export const antler = (x, y, k = 1, sx = 1) => { const q = (a, b, r) => [x + a * k * sx, y + b * k, r]; return blend(tube(q(0, 6, 4.4), q(8, -18, 4.2), q(26, -32, 3.8), q(30, -52, 3)), tube(q(8, -16, 3.8), q(2, -38, 3)), tube(q(24, -30, 3.8), q(46, -36, 3))); };
/** Cuerno de carnero en espiral, hacia la derecha. */
export const ramHorn = (x, y, k = 1, sx = 1) => { const b = limb(seq(0, 1, 11).map((u) => { const a = (-150 + 400 * u) * Math.PI / 180, r = (27 - 19 * u) * k; return [x + sx * (22 * k + r * Math.cos(a)), y + r * Math.sin(a), (9 - 5.5 * u) * k]; })); return blend(b.outline) + rings(b, [0.12, 0.24, 0.36, 0.5]); };
/**
 * Animal sentado de frente: cabeza grande, cuerpo de pera y patitas. behind: cola y alas; ears: tras la
 * cabeza; hold: lo que abraza; mark: manchas de la cara, bajo los ojos.
 */
/** Brazo que nace del cuerpo: tubo con el hombro abierto, sin línea que lo separe. */
export const arm = (...pts) => { const b = limb(pts); return `<g style="stroke-width:calc(var(--ink) * var(--k, 1) * 2px)">${b.open(0.1)}</g><g stroke="none">${b.outline}</g>`; };
export function sit(o = {}) {
  const { behind = "", ears = "", hw = 46, hh = 39, hy = -36, fluff = "", bw = 33, belly = 0.6, chest = "", arms = "down", hold = "", feet = "paw", mark = "", ex = 18, er = 5, muzzle = [19, 13], nose = 5.5, face, cheek = 31, front = "" } = o;
  const head = ears + blend(E(0, hy, hw, hh), fluff) + mark
    + (face ?? (muzzle ? E(0, hy + 18, ...muzzle) : "") + O(0, hy + 12, nose, nose * 0.72) + smile(hy + 19) + cheeks(cheek, hy + 16)) + (er ? eyes(ex, hy + 2, er) : "") + front;
  if (arms === "paws") { // felinos y perrunos: ancas a los lados y patas delanteras rectas en medio
    const r = bw * 0.84;
    return behind + both(blend(C(bw - 4, 63, 22), E(bw + 8, 86, 16, 9))) + det(both(L(`M${bw + 13} 94v-6M${bw + 19} 92.500v-6`)))
      + blend(tube([0, 0, r], [0, 28, r + 1], [0, 50, r - 3]), both(tube([r - 13, 42, 12.5], [11.5, 64, 11.5], [11.5, 84, 11.5]) + E(13, 87, 14, 8.5))) + L("M0 62V93") + det(both(L("M10.500 95v-6M17.500 94.500v-6"))) + chest + hold + head;
  }
  // Peluche sentado: barriga ancha, piernas hacia delante con la planta a la vista y brazos por encima
  const w = bw + 4, hug = arms === "hold";
  const legs = feet ? both(blend(tube([w - 11, 66, 12.5], [w - 1, 73, 16])) + E(w, 74, 17, 19.5, 12) + (feet === "paw" ? det(E(w, 79, 8, 7, 12) + C(w - 7.5, 66.5, 2.9) + C(w + 1.5, 63.5, 2.9) + C(w + 9.5, 67.5, 2.9)) : "")) : "";
  return behind + E(0, 34, w, 47) + (belly ? det(E(0, 42, w * belly, 27)) : "") + chest + legs + hold
    + (arms ? both(arm([w - 15, 13, 8], [w + 3, 30, 10], hug ? [w - 17, 45, 9.5] : [w - 3, 47, 10])) : "") + head;
}

/** Pata de terópodo: muslo grande, caña fina hacia atrás y pie largo con garras. */
export const thigh = (x, y, r = 14, b = 90) => tube([x, y - 4, r * 1.35], [x + r * 0.55, y + (b - y) * 0.34, r], [x - r * 0.35, y + (b - y) * 0.66, r * 0.56], [x, b - r * 0.55, r * 0.5]) + P(`M${n1(x - r * 0.6)} ${b}Q${n1(x - r * 0.9)} ${b - 12} ${n1(x)} ${b - 13}Q${n1(x + r * 1.5)} ${b - 12} ${n1(x + r * 1.75)} ${b - 3}Q${n1(x + r * 1.75)} ${b} ${n1(x + r * 1.4)} ${b}Z`);
export const claws = (x, r = 14, b = 90) => plain ? "" : [0.45, 1].map((k) => L(`M${n1(x + r * k)} ${b}v-5`)).join("");
/** Vientre en bandas: por dentro del borde v de un cuerpo, entre t0 y t1. */
export const belly = (b, t0, t1, n = 7, v = -0.42, side = -1) => det(b.edge(v, t0, t1) + seq(t0 + 0.01, t1 - 0.01, n).map((t) => b.band(t, v, side, 0)).join(""));

/** Cabeza de rapaz de perfil, con cuello; beak y crest a medida. */
export const beakHook = P("M16 -70C32 -72 46 -64 44 -48C43 -42 38 -42 37 -47C35 -53 28 -50 19 -47Q13 -58 16 -70Z") + L("M17 -56Q28 -60 37 -56");
export const sideHead = ({ crest = "", beak = beakHook, brow = true } = {}) => crest + blend(tube([0, -14, 17], [-3, -38, 13], [0, -58, 17], [8, -58, 15])) + beak + D(6, -60, 5) + det(`<circle cx="7.600" cy="-61.800" r="1.5" stroke="none"/>` + C(-3, -50, 4.2)) + (brow ? L("M-3 -68L13 -66") : "");
export const frontHead = ({ crest = "", beak = P("M-9 -42Q0 -52 9 -42C12 -30 6 -22 0 -14C-6 -22 -12 -30 -9 -42Z") + mark(L("M-9 -34Q0 -28 9 -34")), brow = "" } = {}) => crest + blend(E(0, -42, 31, 28), tube([0, -26, 18], [0, -6, 20])) + eyes(15, -46, 5.4) + brow + beak + cheeks(21, -33, 4.4);
/** Ave de alas abiertas: brazo del ala, secundarias colgando de él y primarias en abanico. */
export function raptor({ arm: a = [[8, 0, 13], [36, -8, 13], [62, -22, 11], [74, -32, 7]], prim = [112, 14], n = 7, len = 46, w = 9.5, sec = [168, 124, 62], tail = [[-17, 54], [17, 54], [0, 54]], tailTip = "", chest = det([[0, 8], [-10, 19], [10, 19], [0, 30], [-9, 41], [9, 41]].map(([x, y]) => L(`M${x - 6} ${y}q6 8 12 0`)).join("")), collar = "", head = sideHead(), feet = true, behind = "", front = "", bar = "dots" } = {}) {
  const b = limb(a), [wx, wy] = a[2];
  const wing = seq(sec[0], sec[1], plain ? 3 : 5).map((t, i, l) => { const [x, y] = b.pos(0.12 + 0.62 * i / (l.length - 1), -0.2); return at(x, y, petal(0, sec[2] - i * 2, plain ? 16 : 12, 0.8) + det(L(`M0 ${-sec[2] * 0.55}V${-sec[2] * 0.8}`)), 1, t); }).join("")
    + seq(prim[0], prim[1], plain ? n - 2 : n).map((t, i) => at(wx + 2, wy - 2, petal(0, len + i * 1.6, plain ? w * 1.3 : w, 0.85) + det(L(`M0 ${n1(-len * 0.58)}V${n1(-len * 0.82)}`)), 1, t)).join("") + blend(b.outline)
    + det(bar === "dots" ? seq(0.28, 0.86, 5).map((t) => b.dot(t, 0, 4.2 - t * 1.4)).join("") : seq(0.2, 0.88, 6).map((t) => b.band(t, 0.95, -0.95, 0.05)).join(""));
  return behind + tail.map(([t, l, x = 0]) => at(x, 44, petal(0, l, 11, 0.8) + det(L(`M0 ${n1(-l * 0.5)}V${n1(-l * 0.78)}`)) + tailTip, 1, 180 + t)).join("") + both(wing) + (feet ? both(blend(tube([15, 44, 9], [27, 60, 5.6])) + [-52, -18, 16].map((t) => at(29, 63, petal(-4, 19, 5.4, 0.5), 1, 180 + t)).join("")) : "") + blend(E(0, 20, 26, 36)) + chest + head + collar + front;
}

/** Pata de saurio: columna que se ensancha en el pie, con tres uñas redondas y el arco del anca. */
export const trunk = (x, y, r = 13, b = 91) => { const q = (u) => n1(x + r * u); return P(`M${q(-1.15)} ${y}C${q(-0.8)} ${n1(y + (b - y) * 0.4)} ${q(-0.85)} ${n1(b - 14)} ${q(-1.15)} ${b - 6}Q${q(-1.2)} ${b} ${q(-0.7)} ${b}H${q(1.05)}Q${q(1.55)} ${b} ${q(1.4)} ${b - 7}C${q(1)} ${b - 14} ${q(0.8)} ${n1(y + (b - y) * 0.4)} ${q(1.15)} ${y}Z`); };
export const nails = (x, r = 13, b = 91) => plain ? "" : [-0.3, 0.4, 1.1].map((u) => L(`M${n1(x + r * (u - 0.3))} ${b}q${n1(r * 0.3)} -9 ${n1(r * 0.6)} 0`)).join("");
/** Saurio de cuatro patas: como walker, con patas de columna. */
export const saurian = (b, { legs: [p, q], r = 13, y = 52, back = "", more = "", front = "", hip = true }) => blend(trunk(p + r * 2.3, y, r * 0.86, 87)) + blend(trunk(q + r * 1.45, y, r * 0.86, 87)) + back + blend(b.outline, trunk(p, y, r), trunk(q, y, r), more) + nails(p, r) + nails(q, r)
  + (hip ? det(L(`M${n1(p - r * 0.9)} ${y + 6}C${n1(p - r * 2.2)} ${y - r * 2} ${n1(p + r * 2.2)} ${y - r * 2.4} ${n1(p + r * 1.1)} ${y + 8}`)) : "") + front;
/** Placa con nervio interior. */
export const vane = (h) => plate(h) + det(at(0, 0, P(`M0 ${n1(-h * 0.76)}C${n1(h * 0.2)} ${n1(-h * 0.62)} ${n1(h * 0.24)} ${n1(-h * 0.4)} ${n1(h * 0.1)} ${n1(-h * 0.2)}H${n1(-h * 0.1)}C${n1(-h * 0.24)} ${n1(-h * 0.4)} ${n1(-h * 0.2)} ${n1(-h * 0.62)} 0 ${n1(-h * 0.76)}Z`)));
/** Gola: disco con borde de pétalos y una corona de perlas. */
export const frill = (x, y, r, n = 13) => at(x, y, seq(0, 360 - 360 / n, n).map((t) => at(0, 0, petal(r - 6, r + 13, r * 0.21, 0.7), 1, t)).join("") + C(0, 0, r) + det(seq(-160, 40, 8).map((t) => at(0, 0, C(0, -r * 0.8, 4), 1, t)).join("")));
