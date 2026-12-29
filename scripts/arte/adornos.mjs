// Adornos de fondo: se imprimen de 10 a 25 mm, así que llevan pocas piezas y trazo grueso.
import { both, mir, P, L, m, ml, S, C, mc, E, me, D, md, R, at, star, petal, head, gem, G, tube, scales, spiral } from "./trazos.mjs";
import { blend, tube as body, stub } from "./garabato.mjs";
const n1 = (v) => +v.toFixed(1);
export const T = (d, w = 7.5) => `<path d="${d}" fill="none" stroke-width="${w}"/>`; // tallo: una sola línea gruesa
export const rot = (t, s) => G(`rotate(${t})`, s);
export const crescent = () => P("M35 -85A92 92 0 1 0 35 85A88 88 0 0 1 35 -85Z");

// ---------- Plantas ----------
/** Abeto: pisos [semiancho, arriba, abajo], del de abajo al de arriba. */
export const fir = (tiers, deco = () => "", b = 96) => P(`M-9 ${tiers[0][2] - 4}H9V${b}H-9Z`) + tiers.map(([w, a, c], i) => P(`M0 ${a}Q${n1(w * 0.35)} ${n1((a + c) / 2)} ${w} ${c}Q${n1(w * 0.72)} ${c + 9} ${n1(w * 0.5)} ${c - 1}Q${n1(w * 0.25)} ${c + 10} 0 ${c}Q${n1(-w * 0.25)} ${c + 10} ${n1(-w * 0.5)} ${c - 1}Q${n1(-w * 0.72)} ${c + 9} ${-w} ${c}Q${n1(-w * 0.35)} ${n1((a + c) / 2)} 0 ${a}Z`) + deco(w, a, c, i)).join("");
/** Hoja lobulada (roble): semiancho de cada lóbulo, de la punta al tallo. */
export const lobed = (ws, y0 = -94, y1 = 58, inn = 17, vein = true) => { const dy = (y1 - y0) / ws.length; let d = `M0 ${y0}`, v = "";
  ws.forEach((x, i) => { const a = y0 + i * dy, b = a + dy, last = i === ws.length - 1; d += `C${n1(x * 1.25)} ${n1(a - dy * (i ? 0.3 : 0))} ${n1(x * 1.3)} ${n1(b + dy * 0.12)} ${last ? 0 : inn} ${n1(b)}`; if (vein && i) v += ml(`M0 ${n1(b - dy * 0.05)}L${n1(x * 0.6)} ${n1(a + dy * 0.42)}`); });
  return T(`M0 ${y1 - 4}V96`) + S(d) + L(`M0 ${y0 + 28}V${y1}`) + v; };
/** Hoja de puntas: vértices de la mitad derecha, de arriba abajo; veins: puntas a las que llega un nervio. */
export const pointed = (pts, veins, y1 = 96, hub = 40) => T(`M0 ${hub}V${y1}`) + S(`M${pts.map((p) => p.join(" ")).join("L")}`) + L(`M0 ${hub}V${n1(pts[0][1] * 0.62)}`) + veins.map(([x, y]) => ml(`M0 ${hub}L${x} ${y}`)).join("");
/** Hiedra de cinco lóbulos curvos. k estrecha o ensancha; low sube los lóbulos de abajo. */
const vine = (k = 1, low = 0) => { const q = (v) => v.map((x, i) => n1(i % 2 ? x : x * k)).join(" "); return T("M0 36V97") + S(`M0 -96C${q([8, -72, 20, -56, 32, -48])}C${q([50, -54, 72, -56, 90, -48])}C${q([74, -32, 64, -16, 62, 0])}C${q([72, 14, 74, 34, 66, 54 - low])}C${q([44, 44 - low, 20, 40, 0, 54])}`) + L("M0 36V-62") + ml(`M0 36L${q([58, -30])}M0 36L${q([44, 36 - low / 2])}`); };
/** Fronda: n pares de hojas a lo largo del tallo. */
export const frond = (n, len, w, t, y0 = 70, y1 = -58, top = 1) => T(`M0 97V${y1}`, 6) + both(Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return at(0, n1(y0 + (y1 - y0) * k), petal(0, n1(len * (1 - 0.5 * k)), w), 1, n1(t - 14 * k)); }).join("")) + (top ? at(0, y1, petal(0, 38 * top, w)) : "");
export const bloom = (r, n = 6, k = 0.44, c = 0.3) => R(n, petal(r * 0.2, r, r * k, 0.62)) + C(0, 0, r * c);
export const stalk = (y, t = 58, len = 52, w = 13, from = 84) => T(`M0 97V${y}`) + both(at(0, from, petal(0, len, w), 1, t));
export const cap = (t, b, w, dots = "") => S(`M0 ${t}C${n1(w * 0.7)} ${t} ${w} ${n1((t + b) / 2)} ${w} ${b - 4}C${w} ${b + 6} ${n1(w * 0.5)} ${b + 8} 0 ${b + 8}`) + dots;
/** Seta: sombrero de y=t a y=b, semiancho w, pie hasta f. */
export const shroom = (t, b, w, f, sw = 14, dots = "", gills = false) => S(`M0 ${b}H${sw * 0.8}C${sw * 0.8} ${n1((b + f) / 2)} ${sw * 1.3} ${f - 14} ${sw * 1.3} ${f - 8}C${sw * 1.3} ${f} ${sw * 0.7} ${f} 0 ${f}`)
  + (gills ? S(`M0 ${b - 6}H${n1(w * 0.86)}C${n1(w * 0.6)} ${b + 17} ${n1(w * 0.3)} ${b + 19} 0 ${b + 19}`) + L(`M0 ${b + 4}V${b + 18}`) + ml(`M${n1(w * 0.3)} ${b + 4}L${n1(w * 0.24)} ${b + 17}M${n1(w * 0.58)} ${b + 4}L${n1(w * 0.46)} ${b + 14}`) : "") + cap(t, b, w, dots);
const acorn = (deco, tip = 95) => T("M0 -74V-94", 9) + S(`M0 -20H52C54 24 34 62 0 ${tip}`) + S("M0 -76C40 -76 66 -54 66 -30C66 -16 56 -12 44 -12H0") + deco;
/** Piña: filas de escamas que se tapan de abajo arriba. */
const cone = (rows, y0, dy, w, h) => rows.map((k, i) => Array.from({ length: k }, (_, j) => at(n1((j - (k - 1) / 2) * w), y0 - i * dy, P(`M0 6C${w * 0.3} 2 ${w / 2 + 3} ${n1(-h * 0.3)} ${w / 2 + 3} ${n1(-h * 0.6)}C${w / 2 + 3} ${-h - 4} ${-w / 2 - 3} ${-h - 4} ${-w / 2 - 3} ${n1(-h * 0.6)}C${-w / 2 - 3} ${n1(-h * 0.3)} ${-w * 0.3} 2 0 6Z`))).join("")).join("");
const clover = (r, heart) => T("M0 6C2 40 6 66 0 96", 8) + R(3, heart ? P(`M0 0C-22 -20 ${-r} -44 ${-r * 0.86} -68C${-r * 0.7} -92 -14 -92 0 -72C14 -92 ${r * 0.7} -92 ${r * 0.86} -68C${r} -44 22 -20 0 0Z`) + L("M0 -14V-48") : C(0, -48, r) + L("M0 -10V-46"), 0);
const arm = (x, y, h, w = 17) => tube(`M0 ${y}H${x - 14}Q${x} ${y} ${x} ${y - 14}V${y - h}`, w, 2.4);
const column = (w, t, b = 92) => P(`M${-w} ${b}V${t + w}A${w} ${w} 0 0 1 ${w} ${t + w}V${b}Z`);
const ground = (w, y = 90) => P(`M${-w} ${y + 6}C${-w} ${y - 8} ${-w * 0.4} ${y - 8} 0 ${y - 8}C${w * 0.4} ${y - 8} ${w} ${y - 8} ${w} ${y + 6}Z`);
const wavy = (len, w) => P(`M${-w} 0C${-w - 8} ${-len * 0.3} ${w * 0.2} ${-len * 0.45} ${-w * 0.7} ${-len * 0.7}Q${-w * 0.8} ${-len * 0.88} ${w * 0.6} ${-len}Q${w * 0.6} ${-len * 0.84} ${w * 1.1} ${-len * 0.66}C${w * 1.8} ${-len * 0.42} ${w * 0.2} ${-len * 0.3} ${w} 0Z`);
/** Mata simétrica: [ángulo, largo] de cada hoja de un lado; la del centro va al final. */
export const tuft = (list, c, leafOf, y = 86) => both(list.map(([t, len]) => at(0, y, leafOf(len), 1, t)).join("")) + (c ? at(0, y, leafOf(c)) : "");
// ---------- Cielo ----------
export const cloud = (d = 1) => P(["", "M-70 40A28 28 0 0 1 -68 -16A34 34 0 0 1 -30 -42A40 40 0 0 1 30 -42A34 34 0 0 1 68 -16A28 28 0 0 1 70 40Z", "M-66 34A27 27 0 0 1 -72 -16A32 32 0 0 1 -26 -38A38 38 0 0 1 26 -38A32 32 0 0 1 72 -16A27 27 0 0 1 66 34A30 22 0 0 1 24 40A36 24 0 0 1 -24 40A30 22 0 0 1 -66 34Z"][d]);
const curl = (x, y, r) => both(at(x, y, L(spiral(r, 0.2, 7, 1, Math.PI))));
const closed = (x, y, w = 11) => ml(`M${x - w} ${y}Q${x} ${y + w * 0.8} ${x + w} ${y}`);
const peak = (x, h, w, b = 60) => P(`M${x - w} ${b}L${x} ${b - h}L${x + w} ${b}Z`) + L(`M${n1(x - w * 0.36)} ${n1(b - h * 0.64)}L${n1(x - w * 0.12)} ${n1(b - h * 0.52)}L${x} ${n1(b - h * 0.66)}L${n1(x + w * 0.12)} ${n1(b - h * 0.52)}L${n1(x + w * 0.36)} ${n1(b - h * 0.64)}`);
const wingPair = (deco) => m("M6 40C10 -10 40 -72 88 -78C102 -50 78 6 6 46Z") + m("M6 48C40 26 70 34 74 56C70 78 34 78 6 54Z") + deco;
const maple = (k) => pointed([[0, -94], [14, -62], [28, -70], [26, -34], [54, -58], [60, -40], [88, -36], [70, -8], [78, 4], [38, 26], [42, 42], [0, 38]].map(([x, y]) => [n1(x * k), y]), [[n1(58 * k), -26], [n1(50 * k), 8]], 96, 34);

export const naturaleza = {
  "estrella-guia": () => star(4, 96, 24) + star(4, 66, 20, -45) + star(4, 96, 24) + C(0, 0, 11),
  "estrella-destello": () => star(4, 97, 34) + C(0, 0, 15),
  "luna-burbujas": () => crescent() + C(-62, 0, 11) + C(-46, -40, 7) + C(-46, 40, 7),
  "nube-rizos": () => cloud(1) + curl(44, 8, 17) + L("M-20 -14Q0 -34 20 -14"),
  "luna-llena-dormida": () => C(0, 0, 93) + closed(34, -10, 15) + L("M0 -4V20") + L("M-20 42Q0 58 20 42") + mc(56, 24, 8) + gem(-54, 9, 14),
  "luna-noche-estrellada": () => C(0, 0, 94) + P("M20 -91A94 94 0 0 0 20 91A104 104 0 0 1 20 -91Z") + at(28, -30, star(4, 19, 7)) + at(56, 14, star(4, 15, 6)) + at(20, 38, star(4, 19, 7)),
  "abeto-tres-pisos": () => fir([[60, 0, 72], [48, -44, 30], [34, -94, -14]]),
  "abeto-esbelto": () => fir([[46, 26, 76], [40, -6, 42], [32, -44, 6], [22, -96, -30]]),
  "abeto-adornado": () => fir([[66, -10, 70], [46, -94, 12]], (w, a, c) => C(0, c - 24, 8) + mc(w * 0.42, c - 16, 6)),
  "hoja-roble-inclinada": () => rot(-30, lobed([24, 40, 48, 36], -94, 56)),
  "hoja-hiedra": () => vine(),
  "hoja-roble-corta": () => rot(30, lobed([28, 46, 40], -92, 54)),
  "hoja-hiedra-izquierda": () => rot(-24, vine(0.92)),
  "hoja-hiedra-derecha": () => rot(24, vine(0.92)),
  "helecho-fino": () => frond(6, 50, 8, 64),
  "luna-estrella": () => crescent() + at(-62, 0, star(5, 20, 9)) ,
  "estrella-doble": () => star(8, 95, 42) + star(8, 54, 26),
  "rosa-vientos": () => star(4, 70, 30, -45) + star(4, 96, 30) + L("M0 -60V60M-60 0H60") + C(0, 0, 14),
  "nubes-grupo": () => both(at(48, -4, cloud(1), 0.58)) + at(0, 14, cloud(1), 0.74) + both(L("M22 24a13 13 0 1 0 -13 -13")),
  "estrella-cinco-puntas": () => star(5, 96, 42) + star(5, 50, 22),
  "nube-lluvia": () => at(0, -30, cloud(2), 0.9) + both(at(52, 46, petal(-22, 22, 13, 0.25))) + at(0, 64, petal(-26, 26, 15, 0.25)),
  "flor-ocho-petalos": () => stalk(-40, 52, 60, 14) + at(0, -46, bloom(50, 8, 0.36)),
  "alas-libelula": () => wingPair(ml("M10 36C34 0 54 -34 80 -62M30 12L62 2M46 -14L80 -28")),
  "alas-mariposa": () => wingPair(mc(60, -40, 14) + mc(38, 0, 8) + mc(50, 56, 7)),
  "bosque-abetos": () => both(at(54, 22, fir([[40, 2, 60], [28, -56, 12]], undefined, 76))) + fir([[48, 0, 72], [38, -44, 30], [26, -94, -14]]),
  "ramita-brotes": () => T("M0 97V-40", 6) + both(T("M0 40L46 2", 6) + T("M0 -4L36 -46", 6) + at(46, 2, petal(0, 38, 11), 1, 34) + at(26, 18, petal(0, 32, 10), 1, 96) + at(36, -46, petal(0, 34, 10), 1, 28)) + at(0, -40, petal(0, 54, 13)),
  "rama-olivo": () => rot(18, frond(4, 56, 12, 60)),
  "bellota-cuadros": () => acorn(L("M-60 -44Q0 -28 60 -44") + L("M-34 -72Q-30 -46 -34 -14M34 -72Q30 -46 34 -14M0 -74V-14")),
  "estrella-diana": () => star(8, 95, 50) + C(0, 0, 30) + C(0, 0, 14),
  "estrella-flor": () => star(8, 95, 48) + R(8, petal(12, 60, 9)),
  "alga-ondulada": () => tuft([[54, 82], [28, 122]], 172, (l) => wavy(l, 11)) + ground(44),
  "cactus-saguaro": () => both(arm(52, 24, 44)) + column(24, -94) + L("M-8 -66V86M8 -66V86"),
  "hoja-roble-larga": () => rot(-20, lobed([22, 34, 40, 38, 26], -94, 60, 15)),
  "flor-cinco-petalos": () => stalk(-40, 46, 66, 15) + at(0, -46, bloom(50, 5, 0.52)),
  "ramo-flores": () => both(T("M0 92C6 40 30 10 54 -22M0 92C20 60 50 50 74 40", 6) + at(56, -26, bloom(34, 5, 0.52)) + at(72, 38, bloom(26, 5, 0.52))) + T("M0 94V-40") + at(0, -52, bloom(42, 5, 0.52)),
  "seta-lunares": () => shroom(-88, -4, 86, 94, 18, C(0, -48, 14) + mc(46, -28, 11), true),
  "rama-bayas": () => T("M0 97V-50", 6) + both(T("M0 50L52 14M0 10L44 -34", 6) + C(58, 8, 16) + C(50, -44, 16) + C(38, 52, 14)) + C(0, -68, 20),
  "rama-laurel": () => frond(3, 72, 17, 58, 56, -30, 1.7),
  "luna-perfil-dormida": () => C(0, 0, 94) + P("M20 -91A94 94 0 0 0 20 91C4 60 -2 40 -4 26C-22 24 -24 10 -8 -4C-12 -36 0 -66 20 -91Z") + L("M-54 -8Q-42 2 -30 -8M-34 46Q-26 38 -14 42") + at(48, -20, star(4, 20, 8)) + C(40, 34, 8),
  "montanas-nevadas": () => both(peak(62, 66, 34)) + peak(0, 122, 60),
  "rocas": () => both(P("M26 52C24 14 44 -4 66 0C88 4 98 30 94 52Z") + L("M58 18Q74 16 80 32")) + P("M-46 54C-50 10 -30 -36 0 -36C30 -36 50 10 46 54Z") + L("M-22 -4Q-8 -20 8 -14M-14 24H14"),
  "cactus-florecido": () => both(arm(58, 14, 40)) + column(28, -64) + L("M0 -36V86M-14 -30V86M14 -30V86") + at(0, -60, both(at(0, 0, petal(0, 32, 10), 1, 48)) + petal(0, 38, 12)) + ground(56),
  "cactus-espinas": () => both(arm(54, 34, 34)) + column(26, -94) + both(L("M26 -50h10M26 -14h10M26 64h10")) + [-58, -26, 6, 38, 68].map((y) => C(0, y, 6)).join(""),
  "abeto-frondoso": () => fir([[62, 38, 72], [54, 10, 46], [44, -20, 20], [33, -52, -8], [21, -96, -38]]),
  "hoja-arce": () => maple(1),
  "hoja-arce-inclinada": () => rot(-16, maple(0.92)),
  "helecho-inclinado": () => rot(-14, frond(5, 54, 10, 74)),
  "flores-gemelas": () => both(T("M0 92C6 40 24 6 48 -26") + at(48, -36, bloom(44, 5, 0.52)) + at(0, 90, petal(0, 84, 14), 1, 66)) + at(0, 90, petal(0, 76, 14)),
  "setas-familia": () => both(at(52, 30, shroom(-34, 4, 38, 62, 9))) + shroom(-90, -22, 66, 94, 15, C(0, -56, 11) + mc(34, -40, 8)),
  "sol-y-luna": () => R(12, petal(66, 97, 11)) + C(0, 0, 68) + P("M0 -68A68 68 0 0 0 0 68C-16 40 -14 20 -12 14C-26 6 -22 -4 -8 -14C-14 -36 -12 -50 0 -68Z") + closed(34, -12, 11) + L("M4 34Q18 42 32 32"),
  "sol-rayos": () => R(12, P("M-14 -56L0 -97L14 -56Z")) + C(0, 0, 60) + C(0, 0, 38),
  "hoja-hiedra-ancha": () => vine(1.06, 8),
  "setas-altas": () => both(at(46, 20, shroom(-46, 2, 34, 74, 8))) + shroom(-92, -36, 48, 94, 11),
  "hoja-hiedra-suelta": () => rot(18, vine(0.8, 6)),
  "hoja-roble-ancha": () => rot(24, lobed([30, 44, 50, 30], -94, 60)),
  "setas-ramo": () => both(tube("M0 86C18 66 44 56 50 26", 10) + at(50, 0, cap(-34, 20, 36, C(0, -8, 8)))) + shroom(-92, -24, 58, 94, 11, C(0, -58, 10) + mc(30, -42, 7), true),
  "pina-pino-pequena": () => T("M0 -80V-97", 9) + cone([1, 2, 3, 4, 3, 2, 1], 90, 24, 32, 32),
  "bellota-escamas": () => acorn(scales([48, 48, 36], -56, 15, 24) + L("M26 6Q26 34 14 54")),
  "arbol-frutal": () => P("M-10 40H10V97H-10Z") + both(C(44, 22, 26) + C(50, -20, 28) + C(30, -56, 27)) + C(0, -66, 29) + C(0, 0, 44) + C(0, 0, 9) + R(5, C(0, -26, 6)),
  "nubes-pareja": () => at(-34, 20, cloud(1), 0.58) + at(24, -8, cloud(1), 0.76) + at(24, -4, L("M-20 0Q0 -20 20 0")),
  "mata-hierba": () => tuft([[62, 66], [40, 100], [18, 140]], 168, (l) => petal(0, l, 13)) + ground(40),
  "cactus-rocas": () => both(arm(54, 10, 50) + L("M62 -26h12")) + column(26, -92) + L("M0 -62V84") + both(L("M26 -40h11M26 44h11")) + both(P("M8 96C6 74 44 70 54 96Z")) + P("M-22 96C-22 74 22 74 22 96Z"),
  "hoja-roble-recta": () => lobed([28, 46, 54, 36], -94, 56),
  "mata-flores": () => both(at(0, 92, petal(0, 60, 14), 1, 76) + T("M0 92C10 50 30 30 50 6") + at(52, -2, bloom(38, 5, 0.52)) + at(0, 92, petal(0, 58, 13), 1, 30)) + T("M0 92V-30") + at(0, -46, bloom(48, 5, 0.52)),
  "setas-trio": () => both(at(54, 38, shroom(-32, 4, 36, 56, 9))) + shroom(-92, -20, 74, 94, 14, L("M-34 -50Q0 -74 34 -50"), true),
  "sierra-montanas": () => both(peak(54, 78, 44)) + peak(0, 108, 50) + L("M-98 60H98"),
  "hoja-roble-1": () => rot(28, lobed([26, 44, 54, 42], -94, 58, 20)),
  "pina-pino-1": () => cone([2, 3, 4, 3, 4, 3, 2, 1], 88, 23, 34, 30),
  "helecho-1": () => rot(26, frond(5, 58, 12, 64)),
  bellota: () => rot(24, acorn(L("M-62 -34Q0 -20 62 -34") + mc(24, -52, 7) + C(0, -48, 7))),
  "seta-amanita-1": () => shroom(-90, 0, 84, 94, 20, C(0, -50, 15) + mc(44, -56, 9) + mc(54, -20, 11)),
  "trebol-1": () => clover(38, true),
  "hoja-hiedra-1": () => vine(0.86),
  "brote-planta-1": () => T("M0 88V0", 9) + both(at(0, 14, petal(0, 108, 27), 1, 52) + at(0, 14, L("M0 -20V-74"), 1, 52)) + ground(54),
  margarita: () => stalk(-30, 50, 58, 14) + at(0, -34, bloom(62, 12, 0.24, 0.28)),
  "espiga-hierba": () => tuft([[66, 80], [44, 118]], 0, (l) => petal(0, l, 9)) + both(at(0, 88, T("M0 0V-120", 6) + at(0, -100, E(0, -28, 11, 32) + L("M-9 -16L0 -8L9 -16M-10 -36L0 -28L10 -36")), 1, 17)) + at(0, 88, petal(0, 92, 10)),
  lavanda: () => stalk(-60, 32, 74, 13) + [16, -10, -36, -60].map((y, i) => both(at(0, y, petal(0, 38 - i * 4, 11), 1, 58)) + at(0, y, petal(0, 32 - i * 2, 9))).join(""),
  "hoja-monstera": () => T("M0 40V97", 8) + S("M0 -92C40 -88 60 -66 68 -50L30 -34L78 -26C86 -8 86 4 82 14L36 6L74 34C66 50 52 62 38 64L24 34L16 66C8 62 2 56 0 48") + L("M0 -70V44") + mc(18, -56, 6) + mc(18, -10, 6),
  "pina-fruta": () => both(at(0, -34, petal(0, 48, 11), 1, 58) + at(0, -34, petal(0, 58, 12), 1, 28)) + at(0, -34, petal(0, 64, 13)) + E(0, 32, 50, 64) + L("M-40 -6L30 78M-12 -30L48 40M-50 40L-14 84M40 -6L-30 78M12 -30L-48 40M50 40L14 84"),
  "cactus-desierto": () => both(arm(66, 38, 36, 26)) + column(34, -92) + C(0, -52, 9) + mc(15, -20, 8) + C(0, 12, 9) + mc(15, 44, 8) + ground(70),
  "caracola-marina": () => P("M0 -97L14 -72H-14Z") + E(0, -60, 26, 17) + E(0, -34, 46, 22) + S("M0 -22C50 -30 76 -6 66 22C58 52 26 74 0 97") + P("M0 4C18 14 20 46 0 72C-20 46 -18 14 0 4Z"),
  "hoja-roble-2": () => rot(-26, lobed([30, 48, 44], -92, 56, 18)),
  "seta-amanita-2": () => shroom(-84, -8, 90, 94, 17, L("M-46 -40Q0 -72 46 -40")) + L("M-17 52Q0 62 17 52"),
  "rama-hojas": () => rot(22, frond(3, 66, 19, 56, 48, -32, 1.6) + L("M0 -48V-72")),
  "pina-pino-2": () => cone([1, 2, 3, 2, 3, 2, 1], 90, 24, 46, 36) + T("M0 -80V-97", 9),
  "trebol-2": () => T("M0 6V97", 8) + R(4, P("M0 0C-20 -16 -42 -34 -34 -62C-26 -82 -10 -80 0 -64C10 -80 26 -82 34 -62C42 -34 20 -16 0 0Z"), 45) + C(0, 0, 9),
  "diente-leon-flor": () => T("M0 97V-10", 8) + both(at(0, 94, P("M0 0L-14 -26L-6 -30L-18 -54L-4 -58L0 -88L6 -56L18 -50L8 -30L14 -22Z"), 1, 52)) + at(0, -36, R(16, petal(20, 60, 7)) + R(12, petal(10, 38, 7)) + C(0, 0, 13)),
  "brote-planta-2": () => T("M0 88V-20", 9) + both(at(0, 6, petal(0, 92, 24), 1, 66) + at(0, 6, L("M0 -20V-62"), 1, 66)) + at(0, -6, petal(0, 88, 22)) + L("M0 -28V-64") + ground(50),
  "espiga-trigo": () => T("M0 97V0") + both([26, 0, -26].map((y) => at(0, y, petal(0, 46, 12), 1, 38)).join("") + L("M22 -36L38 -84M8 -52L16 -94")) + at(0, -38, petal(0, 46, 12)),
  "helecho-2": () => frond(5, 62, 11, 56, 66, -48),
  "hoja-hiedra-2": () => vine(0.94, 10),
  "rama-moras": () => T("M0 -94V-10", 7) + both(at(0, -70, petal(0, 74, 20), 1, 76) + T("M0 -50L42 -20", 6)) + both(at(46, 14, C(-13, -20, 12) + C(13, -20, 12) + C(-19, 0, 12) + C(19, 0, 12) + C(-9, 18, 12) + C(9, 18, 12) + C(0, -2, 12))) + at(0, 50, C(-13, -20, 12) + C(13, -20, 12) + C(-19, 0, 12) + C(19, 0, 12) + C(-9, 20, 12) + C(9, 20, 12) + C(0, 34, 11) + C(0, 0, 12)),
  "flor-trebol": () => stalk(-10, 62, 66, 17) + both(at(0, 12, petal(0, 58, 13), 1, 74) + at(0, 4, petal(0, 74, 14), 1, 46) + at(0, 0, petal(0, 86, 14), 1, 22)) + at(0, 0, petal(0, 94, 15)) + both(at(0, 12, petal(0, 48, 11), 1, 34)) + at(0, 12, petal(0, 54, 12)),
  "concha-espiral": () => C(0, 0, 88) + L(spiral(88, 0.135, 17, 1, Math.PI / 2)) + P("M0 88C40 92 84 86 97 62C98 34 92 14 88 0C80 50 44 84 0 88Z"),
  "cactus-flor": () => both(tube("M30 26C52 28 62 18 62 -6", 24)) + E(0, 30, 44, 62) + L("M0 -30V90M-20 -20Q-34 30 -20 80M20 -20Q34 30 20 80") + at(0, -34, both(at(0, 0, petal(0, 46, 13), 1, 56)) + both(at(0, 0, petal(0, 56, 13), 1, 26)) + petal(0, 60, 14)),
  "algas-marinas": () => tuft([[58, 90], [30, 130]], 176, (l) => wavy(l, 13)),
  "setas-repisa": () => P("M-30 -96L-20 -87L-8 -97L6 -87L20 -97L30 -90V84Q44 90 50 98H-50Q-44 90 -30 84Z") + L("M-6 -72V-52M12 4V24M-12 52V70") + [[8, -48, 1], [-8, 4, -1], [8, 56, 1]].map(([x, y, k]) => P(`M${x} ${y + 8}C${x - 2 * k} ${y - 30} ${x + 78 * k} ${y - 34} ${x + 84 * k} ${y + 8}Z`) + P(`M${x} ${y + 8}H${x + 84 * k}C${x + 76 * k} ${y + 26} ${x + 12 * k} ${y + 26} ${x} ${y + 8}Z`) + C(x + 28 * k, y - 8, 7) + C(x + 54 * k, y - 8, 6)).join(""),
};

// ---------- Infantil ----------
/** Cara: ojos cerrados y contentos o de punto, y sonrisa. */
const smile = (y, w = 11) => L(`M${-w} ${y}Q0 ${n1(y + w * 1.1)} ${w} ${y}`);
const happy = (x, y, w = 9) => ml(`M${x - w} ${y}Q${x} ${n1(y - w * 1.2)} ${x + w} ${y}`);
const face = (y, dx = 20, open = false, w = 11) => (open ? md(dx, y, 6) : happy(dx, y + 4)) + smile(y + 18, w);
const snout = (y, a = 18, b = 13) => E(0, y, a, b) + at(0, y - 5, P("M-7 -3H7L0 6Z")) + L(`M0 ${y + 1}V${y + 6}`);
/** Muñeco sentado: cuerpo con panza, brazos y pies. */
const sit = (belly = C(0, 48, 20), foot = C(0, 0, 7)) => both(at(44, 30, petal(-10, 44, 14), 1, 150)) + head(4, 42, 56, 90, 0.8) + belly + both(at(38, 80, E(0, 0, 21, 17) + foot));
const spikes = (list) => list.map(([x, y, t, h = 20]) => (x ? both : (s) => s)(at(x, y, P(`M-11 4L0 ${-h}L11 4Z`), 1, t))).join("");
const bow = (y, k = 1) => at(0, y, both(P("M0 0C20 -34 58 -40 62 -22C66 0 58 22 46 22C28 22 12 12 0 0Z") + L("M12 -4L36 -10")) + C(0, 0, 10), k);
const gift = (deco) => P("M-62 -14H62V94H-62Z") + deco + P("M-74 -40H74V-12H-74Z") + P("M-13 -40H13V94H-13Z") + bow(-52, 0.86);
const tail = (n, y0, dy) => L(`M0 ${y0}` + Array.from({ length: n }, (_, i) => `q${i % 2 ? -16 : 16} ${dy / 2} 0 ${dy}`).join("")) + Array.from({ length: n }, (_, i) => at(0, y0 + (i + 0.95) * dy, both(P("M0 0L15 -7V7Z")))).join("");
const kite = (h, w, y, deco) => P(`M0 ${y}L${w} ${y + h * 0.4}L0 ${y + h}L${-w} ${y + h * 0.4}Z`) + L(`M0 ${y}V${y + h}M${-w} ${y + h * 0.4}H${w}`) + deco;
const candy = (deco) => both(P("M36 0L90 -34Q80 -16 92 -8Q82 0 92 8Q80 16 90 34Z") + L("M52 -4L74 -14M52 4L74 14")) + C(0, 0, 46) + deco;
const plane = (deco) => both(P("M10 -26L96 6V24L10 14Z") + P("M6 58L42 74V88L4 80Z")) + deco;
const balloon = (x, y, k, d = "") => at(x, y, P("M-6 42L6 42L0 32Z") + P("M0 38C-22 38 -36 10 -36 -8C-36 -28 -20 -42 0 -42C20 -42 36 -28 36 -8C36 10 22 38 0 38Z") + d, k);
const horse = (deco) => P("M-92 56C-50 96 50 96 92 56L84 76C48 108 -48 108 -84 76Z") + P("M-40 20H-24L-28 78H-44Z") + P("M24 20H40L44 78H28Z") + P("M52 -6C80 -10 90 14 84 44C74 36 66 22 50 16Z")
  + P("M-34 -26C-20 -14 20 -20 44 -12C60 -4 58 26 42 34H-34C-48 28 -52 6 -52 -8L-66 -6C-84 -4 -90 -20 -84 -30L-56 -62L-52 -80L-40 -64C-28 -56 -24 -40 -34 -26Z") + deco + D(-56, -40, 5) + P("M-40 -66C-20 -66 -10 -42 -22 -22C-30 -26 -34 -34 -34 -44Z");
const block = (x, y, s) => at(x, y, P("M-32 -32H32V32H-32Z") + s);
const cube = (faces) => P("M0 -94L82 -47V47L0 94L-82 47V-47Z") + L("M0 0V94M0 0L82 -47M0 0L-82 -47") + faces;
const pip = (x, y, a, b, t) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${t} ${x} ${y})" fill="#000" stroke="none"/>`;
const bug = (deco) => ml("M8 -58C10 -78 20 -88 34 -88") + mc(36, -88, 6) + deco;
const flowerFace = (n) => R(n, C(0, -62, 33)) + C(0, 0, 44) + face(-6, 16);

export const infantiles = {
  "osito-dormido": () => sit() + mc(38, -78, 18) + mc(38, -78, 8) + head(-88, 54, -44, 6, 0.8) + happy(26, -46) + snout(-22),
  "sol-con-nube": () => R(14, P("M-11 -58L0 -84L11 -58Z")) + C(0, 0, 60) + face(-32, 22) + at(0, 58, cloud(1), 0.86),
  "bloques-juguete": () => both(block(35, 56, C(0, 0, 17))) + block(0, -14, star(5, 22, 10)) + P("M-28 -48L0 -90L28 -48Z"),
  "avioneta": () => plane(mc(58, 6, 7)) + S("M0 -80C18 -80 22 -50 20 -20C18 30 12 70 0 92") + P("M-13 -34Q0 -46 13 -34L11 -16H-11Z") + C(0, 14, 8) + L("M-34 -86H34") + C(0, -86, 7),
  "barco-papel": () => P("M0 -70L44 26H-44Z") + L("M0 -70V26") + P("M-96 -4L-44 26H44L96 -4L58 60H-58Z") + L("M-44 26L-20 60M44 26L20 60"),
  "corona-tres-puntas": () => P("M-70 60L-90 -30L-42 8L0 -62L42 8L90 -30L70 60Z") + L("M-66 40H66") + mc(90, -38, 9) + C(0, -72, 10) + gem(12, 10, 16),
  "corona-real": () => P("M-66 64L-88 -26L-52 10L-40 -48L-14 6L0 -66L14 6L40 -48L52 10L88 -26L66 64Z") + L("M-62 42H62") + mc(88, -34, 8) + mc(42, -56, 8) + gem(-78, 9, 14) + C(0, 24, 8) + mc(36, 24, 7),
  "dinosaurio-bebe": () => spikes([[50, -62, 58], [26, -86, 26], [0, -90, 0]]) + both(at(38, 40, petal(-6, 34, 10), 1, 62)) + sit(head(26, 26, 54, 84, 0.8) + L("M-22 46Q0 54 22 46M-22 66Q0 74 22 66"), L("M-7 -10v8M7 -10v8")) + head(-86, 52, -36, 8, 0.9) + md(24, -48, 7) + mc(8, -26, 2.5) + smile(-12, 24),
  "conejito": () => both(at(22, -56, petal(0, 46, 14), 1, 14)) + sit(head(26, 24, 52, 78, 0.8)) + head(-66, 48, -26, 14, 0.8) + happy(23, -26) + at(0, -14, P("M-7 -3H7L0 5Z")) + smile(-5, 9),
  "cuello-largo-bebe": () => blend(body([-94, 40, 3], [-72, 52, 11], [-26, 36, 34], [14, 30, 32], [36, -4, 17], [42, -40, 15], [54, -62, 20], [72, -60, 17]), stub(-32, 52, 15, 92), stub(16, 52, 15, 92)) + D(58, -68, 5.5) + L("M62 -52Q72 -46 80 -54") + C(-30, 24, 10) + C(0, 14, 8) + C(-2, 42, 8) + C(26, 22, 6),
  "gatito": () => both(L("M40 84C70 88 84 66 72 44")) + sit(head(26, 22, 52, 78, 0.8), L("M-6 -8v8M6 -8v8")) + m("M14 -70L48 -94L54 -44Z") + head(-74, 54, -34, 8, 0.8) + happy(24, -34) + at(0, -22, P("M-7 -3H7L0 5Z")) + ml("M0 -16Q6 -6 14 -12") + ml("M40 -22L74 -28M40 -12L72 -8"),
  "perrito": () => sit(C(0, 48, 20)) + head(-86, 48, -40, 8, 0.85) + m("M22 -82C52 -92 78 -56 68 -22C62 -4 46 -14 42 -40Z") + md(18, -40, 6) + snout(-16, 17, 13) ,
  "dragoncito": () => m("M34 20C60 -20 80 -30 97 -26C90 -10 92 4 96 20C84 14 76 20 74 34C62 26 52 32 44 44Z") + sit(head(26, 26, 54, 84, 0.8) + L("M-22 46Q0 54 22 46M-22 66Q0 74 22 66"), "") + both(at(28, -68, P("M-9 6C-6 -14 2 -24 14 -28C12 -14 12 0 9 10Z"), 1, 14)) + spikes([[0, -76, 0, 18]]) + head(-78, 48, -36, 8, 0.85) + md(22, -44, 7) + mc(9, -20, 3) + smile(-8, 18),
  "osito-corazon": () => mc(44, -74, 19) + sit(at(0, 46, P("M0 24C-26 4 -26 -18 -12 -18C-4 -18 0 -10 0 -6C0 -10 4 -18 12 -18C26 -18 26 4 0 24Z"))) + head(-88, 56, -44, 6, 0.85) + md(26, -48, 6) + snout(-24, 19, 14) + bow(8, 0.6),
  "tren": () => P("M-14 -96H14L10 -68H-10Z") + S("M0 -72H46V-40H62V54H0") + C(0, -14, 40) + face(-20, 16) + P("M-74 46H74V66H-74Z") + mc(44, 76, 18) + mc(44, 76, 6) + P("M-20 66H20L30 94H-30Z") + L("M0 66V94"),
  "castillo": () => both(P("M36 -16H84V92H36Z") + P("M30 -16L60 -62L90 -16Z") + P("M53 18a7 7 0 0 1 14 0V36H53Z") + L("M60 -62V-80") + P("M60 -80L82 -73L60 -66Z")) + P("M-36 -20H36V92H-36Z") + P("M-44 -20L0 -78L44 -20Z") + L("M0 -78V-97") + P("M0 -97L24 -89L0 -81Z") + P("M-20 92V58A20 20 0 0 1 20 58V92Z") + L("M0 40V92") + C(0, 10, 11),
  "varita-magica": () => P("M-7 10H7V96H-7Z") + L("M-7 40H7M-7 66H7") + at(0, -36, star(5, 58, 26) + star(5, 28, 13)),
  "cometa-estrella": () => at(0, 44, both(at(0, 0, petal(20, 116, 16), 1, 26)) + petal(20, 142, 18) + L("M0 -62V-104") + star(5, 52, 25)),
  "estrella-fugaz": () => rot(38, at(0, 46, both(at(0, 0, petal(16, 108, 14), 1, 24)) + petal(16, 134, 16) + star(5, 48, 23) + C(0, 2, 8))),
  "estrella-sonriente": () => star(5, 97, 46) + face(-2, 18),
  "burbuja": () => C(0, 0, 93) + L("M-62 -28A68 68 0 0 1 -28 -62") + L("M62 28A68 68 0 0 1 28 62") + C(-66, 6, 9) + C(66, -6, 9),
  "monstruo-un-ojo": () => spikes([[42, -62, 34, 30], [16, -78, 10, 18]]) + both(at(56, 14, petal(-6, 50, 14), 1, 152)) + both(P("M12 70H38V94H12Z")) + head(-78, 60, 10, 80, 0.8) + C(0, -26, 29) + C(0, -26, 14) + D(0, -26, 7) + smile(24, 30) + both(P("M10 36L15 50L23 32Z")),
  "triceratops-bebe": () => R(1, both([[90, 0], [62, 0], [34, 0], [8, 0]].map(([t]) => at(0, -10, C(0, -70, 19), 1, t)).join(""))) + both(at(0, -10, C(0, -70, 19), 1, 114)) + C(0, -10, 70) + m("M22 -40C26 -66 40 -82 58 -90C60 -66 54 -46 44 -30Z") + head(-46, 48, 0, 78, 0.6) + P("M-10 22C-6 8 -2 0 0 -10C2 0 6 8 10 22Z") + md(24, 4, 7) + smile(48, 16) + mc(8, 36, 2.6),
  "fantasma": () => both(at(56, 4, petal(0, 44, 15), 1, 118)) + P("M-70 82C-66 40 -66 10 -62 -26C-56 -72 -30 -94 0 -94C30 -94 56 -72 62 -26C66 10 66 40 70 82Q52 96 36 80Q18 98 0 82Q-18 98 -36 80Q-52 96 -70 82Z") + face(-34, 22) + mc(42, -16, 7) + at(0, 34, P("M0 18C-22 2 -22 -15 -10 -15C-3 -15 0 -8 0 -5C0 -8 3 -15 10 -15C22 -15 22 2 0 18Z")),
  "duende": () => both(at(34, 32, petal(-4, 40, 11), 1, 140)) + both(P("M4 72H30V94H4Z")) + S("M0 14H22L44 70L34 78L22 70L11 80L0 70") + C(0, 34, 5) + C(0, 52, 5) + both(at(40, -20, petal(0, 44, 12), 1, 72)) + head(-60, 44, -22, 22, 0.8) + face(-20, 18) + P("M-52 -36C-40 -58 -18 -76 0 -90C18 -76 40 -58 52 -36Q0 -52 -52 -36Z") + C(0, -90, 8),
  "globos": () => ml("M46 4C40 40 10 50 0 84") + L("M0 -10V94") + both(balloon(48, -30, 0.92, L("M-18 -14Q-14 -26 -2 -28"))) + balloon(0, -48, 1.04, star(5, 17, 8)) + both(P("M0 84L18 74V94Z")),
  "avion-helice": () => plane(ml("M28 -17V14M42 -12V16") + mc(66, 10, 7)) + S("M0 -76C24 -76 24 -46 20 -20C16 30 10 70 0 94") + C(0, -26, 11) + C(0, 8, 8) + C(0, 36, 7) + both(at(0, -78, petal(4, 42, 9), 1, 90)) + C(0, -78, 9),
  "papalote": () => { const c = "M0 40C26 50 24 62 0 68C-22 74 -20 88 6 96"; return L(c) + [[14, 52, 20], [-14, 74, -20]].map(([x, y, t]) => at(x, y, both(P("M0 0L20 -11Q24 0 20 11Z")) + C(0, 0, 4.500), 1, t)).join("") + kite(136, 58, -96, mc(20, -60, 7) + C(0, -42, 13) + mc(16, -22, 5)); },
  "papalote-rombos": () => { const c = "M0 13C28 24 26 42 0 48C-26 54 -26 74 0 80Q12 84 14 94"; return L(c) + [[17, 26, 24], [-19, 62, -8], [6, 84, 24]].map(([x, y, t]) => at(x, y, both(P("M0 0L19 -10Q23 0 19 10Z")) + C(0, 0, 4.500), 1, t)).join("") + kite(110, 50, -97, ml("M0 -70L22 -53L0 -20")); },
  "pajarito-copete": () => both(at(12, -66, petal(0, 28, 8), 1, 36)) + at(0, -66, petal(0, 32, 9)) + both(at(40, 20, petal(-10, 54, 17), 1, 158)) + both(L("M16 78V94M16 94H6M16 94H27")) + head(-70, 48, 24, 82, 0.8) + E(0, 40, 30, 34) + mc(20, -30, 19) + md(20, -30, 7) + P("M-9 -16H9L0 2Z"),
  "caramelo-rayas": () => rot(-32, candy(L("M-18 -42C-6 -14 -30 14 -18 42M4 -46C16 -14 -8 14 4 46M26 -38C36 -14 14 14 26 38"))),
  "arcoiris": () => [92, 74, 56, 38].map((r) => P(`M${-r} 44A${r} ${r} 0 0 1 ${r} 44Z`)).join("") + P("M-20 44A20 20 0 0 1 20 44Z") + both(at(60, 42, cloud(1), 0.56)),
  "paleta-espiral": () => P("M-6 20H6V97H-6Z") + C(0, -36, 58) + at(0, -36, L(spiral(58, 0.16, 13, 1, Math.PI / 2))),
  "pastelito": () => P("M-48 24H48L36 94H-36Z") + L("M-18 36L-14 94M18 36L14 94M0 36V94") + S("M0 -44C22 -46 34 -32 36 -20C54 -18 62 0 58 14C50 30 34 34 22 26Q10 36 0 28") + mc(24, 0, 5) + C(0, -14, 6) + P("M-6 -44V-72H6V-44Z") + P("M0 -97C10 -88 9 -78 0 -75C-9 -78 -10 -88 0 -97Z"),
  "caramelo-remolino": () => C(0, 0, 93) + R(8, L("M0 -14C26 -34 20 -66 0 -93")) + C(0, 0, 16),
  "caramelo-sonriente": () => rot(32, candy(face(-10, 17))),
  "regalo-lunares": () => gift(L("M-62 26H62") + mc(38, 6, 6) + mc(38, 60, 9)),
  "pastel-cumpleanos": () => P("M-72 6H72V88H-72Z") + L("M-72 60H72") + S("M0 -10H72V10C72 28 56 30 52 14C46 38 28 38 24 14C20 30 6 30 0 16") + P("M-6 -10V-54H6V-10Z") + P("M0 -88C12 -76 11 -62 0 -58C-11 -62 -12 -76 0 -88Z") + both(C(42, -22, 11)) + mc(36, 74, 5) + C(0, 74, 5),
  "regalo-estrellas": () => gift(both(at(38, 40, star(5, 19, 9)))),
  "estrella-lunares": () => star(5, 97, 48) + C(0, 0, 24) + R(5, C(0, -52, 7)),
  "burbujas": () => C(-16, 20, 70) + C(56, -56, 36) + C(58, 66, 20) + L("M-60 0A48 48 0 0 1 -34 -26") + L("M38 -62A20 20 0 0 1 50 -74"),
  "mariposa-circulos": () => bug("") + m("M4 -20C24 -74 82 -88 94 -60C100 -28 70 2 6 6Z") + m("M6 8C50 2 80 26 74 54C66 86 24 78 4 34Z") + mc(60, -46, 17) + mc(60, -46, 7) + mc(46, 42, 14) + head(-60, 11, -10, 70, 0.6) + L("M-11 -20H11M-11 4H11M-10 28H10"),
  "huella-mascota": () => both(E(72, -14, 19, 26, 18) + E(30, -58, 21, 29, 6)) + S("M0 -8C26 -8 34 16 52 32C74 52 56 86 28 80Q12 76 0 76") + C(0, 36, 13),
  "estegosaurio-bebe": () => [[62, 92], [32, 98], [0, 100]].map(([t, h]) => (t ? both : (x) => x)(at(0, 22, P(`M-15 -58C-26 ${-h + 12} -12 ${-h - 4} 0 ${-h - 14}C12 ${-h - 4} 26 ${-h + 12} 15 -58Z`), 1, t))).join("") + both(P("M16 70V88Q16 97 26 97H38Q48 97 48 88V66Z")) + E(0, 26, 66, 54) + E(0, 34, 42, 36) + md(17, 24, 6) + smile(40, 14) + mc(52, 8, 7) + mc(54, 40, 5) + C(0, -16, 7),
  "sol-dormido": () => R(12, P("M-14 -58L0 -96L14 -58Z")) + C(0, 0, 63) + closed(24, -8, 11) + smile(16, 13) + mc(40, 12, 7),
  "luna-entre-nubes": () => at(0, -12, C(0, 0, 80) + L("M-26 -10Q-17 0 -8 -10M8 -10Q17 0 26 -10") + smile(8, 10) + mc(42, -40, 11) + mc(56, -6, 7) + C(0, -56, 9)) + both(at(52, 54, cloud(1), 0.56)) + at(0, 66, cloud(1), 0.6),
  "hada": () => m("M10 20C30 -30 76 -52 92 -30C98 -2 60 26 12 30Z") + m("M10 32C44 28 70 44 62 64C50 80 24 62 10 44Z") + both(P("M6 76H20V96H6Z")) + S("M0 10H14L42 82Q20 90 0 84") + C(0, 40, 6) + S("M0 -72C40 -74 50 -34 38 2H0") + head(-62, 30, -28, 10, 0.8) + P("M-30 -32C-26 -58 26 -58 30 -32C14 -34 4 -40 0 -46C-4 -40 -14 -34 -30 -32Z") + happy(13, -18, 7) + smile(-6, 7) + at(0, -84, star(5, 14, 6)),
  "papalote-alas": () => L("M0 40V96M0 96q-20 -4 -18 -16M0 96q20 -4 18 -16") + m("M58 -10L86 22L58 34Z") + P("M0 -94L62 -14L0 56L-62 -14Z") + L("M0 -94V56M-62 -14L0 -40L62 -14"),
  "papalote-sonriente": () => { const c = "M0 23C26 34 24 48 0 54C-24 60 -24 78 0 84Q10 88 12 96"; return L(c) + [[16, 36, 24], [-17, 68, -8], [6, 88, 24]].map(([x, y, t]) => at(x, y, both(P("M0 0L19 -10Q23 0 19 10Z")) + C(0, 0, 4.500), 1, t)).join("") + kite(120, 52, -97, face(-34, 13)); },
  "caballo-balancin": () => horse(P("M-14 -20C-10 -4 18 -4 22 -16L18 10H-10Z")),
  "dado-tres": () => cube(pip(0, -47, 11, 7, 0) + pip(-40, -47, 11, 7, 0) + pip(40, -47, 11, 7, 0) + both(pip(60, -14, 7, 10, 0) + pip(22, 60, 7, 10, 0) + pip(41, 23, 7, 10, 0))),
  "globo-mono": () => balloon(0, -44, 1.24, L("M-20 -14Q-16 -28 -4 -30")) + both(P("M0 28L34 90L20 86L10 96Z")) + bow(26, 0.8),
  "flor-sonriente": () => flowerFace(8),
  "seta-sonriente": () => shroom(-90, 0, 86, 94, 20, mc(60, -26, 11) + mc(32, -66, 9) + face(-28, 20)),
  "catarina": () => both(L("M54 -8L76 -20M62 26H84M52 58L72 74")) + S("M0 -64C22 -64 34 -52 38 -38H0") + bug(C(0, 24, 66)) + S("M0 -50C24 -50 36 -40 42 -26Q20 -12 0 -12") + L("M0 -12V90") + mc(28, 14, 11) + mc(34, 50, 10) + md(16, -32, 5),
  "hojita-roble": () => lobed([36, 58, 48], -94, 54),
  "mariposa-estrellas": () => bug("") + m("M4 -14C20 -70 76 -90 92 -66C98 -30 66 -2 4 4Z") + m("M4 8C44 6 72 30 62 58C52 80 20 70 4 30Z") + both(at(56, -46, star(5, 19, 9))) + mc(38, 38, 11) + head(-58, 12, -10, 66, 0.6) + L("M-12 -20H12M-12 6H12"),
  "abeja-sonriente": () => both(at(12, -22, petal(0, 74, 24), 1, 62) + at(12, -10, petal(0, 58, 17), 1, 96)) + bug("") + S("M0 -20C36 -20 44 14 38 40C32 66 14 84 0 96") + L("M-39 12H39M-39 34H39M-31 58H31") + head(-66, 28, -40, -12, 0.8) + md(11, -42, 5) + smile(-30, 8),
  "hoja-tres-puntas": () => T("M0 50V96", 9) + both(at(0, 54, petal(0, 96, 25), 1, 48)) + at(0, 54, petal(0, 146, 31)) + L("M0 -50V40") + both(at(0, 54, L("M0 -26V-70"), 1, 48)),
  "hojita-arce": () => maple(0.96),
  "dinosaurio-colmillos": () => spikes([[62, -30, 78], [48, -64, 48], [22, -86, 18]]) + both(at(44, 56, petal(-4, 36, 10), 1, 112)) + both(P("M10 72H38V94H10Z")) + head(20, 42, 52, 84, 0.85) + C(0, 58, 14) + head(-84, 60, -30, 26, 0.95) + md(28, -44, 7) + mc(9, -20, 3) + L("M-36 -4Q0 14 36 -4") + both(P("M10 5L15 15L21 2Z")),
  "tulipanes": () => both(at(0, 92, petal(0, 78, 15), 1, 66) + T("M0 92C10 60 28 46 44 24") + at(46, 14, S("M0 20C18 18 20 0 16 -20L8 -8L0 -22"))) + at(0, 92, petal(0, 60, 14), 1, 26) + at(0, 92, petal(0, 60, 14), 1, -26) + T("M0 92V-10") + at(0, -42, S("M0 40C34 38 36 4 28 -38L14 -16L0 -48") + L("M0 -14V20")),
  "dragoncito-dormido": () => m("M30 26C52 -26 74 -40 97 -38C92 -20 94 -6 97 10C82 4 74 12 72 28C58 20 48 28 40 44Z") + sit(C(0, 46, 20), "") + both(at(30, -70, P("M-9 6C-10 -10 -2 -22 12 -26C10 -14 12 -2 9 8Z"), 1, 20)) + head(-80, 50, -36, 8, 0.85) + happy(22, -38) + mc(9, -18, 3) + smile(-8, 14),
  "dinosaurios-enamorados": () => both(blend(body([94, 16, 3], [92, 44, 10], [68, 58, 22], [42, 46, 22], [30, 10, 13], [30, -20, 13], [20, -36, 15]), stub(74, 62, 12, 92), stub(42, 62, 12, 92)) + D(24, -40, 5) + C(66, 52, 9) + C(42, 38, 6)) + at(0, -76, P("M0 22C-26 2 -26 -18 -12 -18C-4 -18 0 -10 0 -6C0 -10 4 -18 12 -18C26 -18 26 2 0 22Z")),
  "caballo-balancin-izquierda": () => mir(horse(C(4, 2, 13))),
  "dado-uno": () => cube(pip(0, -47, 13, 8, 0) + both(pip(60, -12, 7, 10, 0) + pip(22, 58, 7, 10, 0))),
  "pelota-playa": () => C(0, 0, 93) + R(6, L("M0 -14C18 -36 18 -66 0 -93")) + C(0, 0, 17) + R(3, at(0, -62, star(5, 14, 6), 1), 30),
  "pinata-estrella": () => R(7, L("M0 -88L-9 -98M0 -88V-101M0 -88L9 -98") + P("M-22 -34L0 -88L22 -34Z") + L("M-14 -54Q0 -46 14 -54")) + C(0, 0, 42) + star(5, 26, 12),
  "girasol-sonriente": () => stalk(-20, 52, 66, 17) + at(0, -38, R(10, petal(18, 58, 14)) + C(0, 0, 30) + happy(12, -2, 7) + smile(8, 8)),
  "setas-sonrientes": () => both(at(50, 26, shroom(-44, 6, 40, 66, 10, md(11, -16, 4) + smile(-8, 7)))) + shroom(-92, -22, 60, 94, 13, face(-48, 18)),
  "seta-gordita": () => shroom(-86, 14, 90, 90, 26, face(-30, 26)) + mc(54, -10, 8),
  "caracol": () => P("M-92 84C-70 60 40 72 52 44C58 28 46 8 50 -10C54 -34 92 -34 92 -4C94 40 84 84 50 84Z") + L("M60 -26L54 -54M80 -26L88 -54") + C(53, -60, 8) + C(89, -60, 8) + D(66, -8, 5) + D(82, -8, 5) + L("M66 8Q74 16 82 8") + C(-18, 6, 62) + at(-18, 6, L(spiral(62, 0.16, 12, 1, Math.PI / 2))),
  "capullo-flor": () => T("M0 90V-20", 9) + both(at(0, 90, petal(0, 92, 18), 1, 62) + at(0, 90, petal(0, 84, 16), 1, 26)) + S("M0 -8C26 -12 30 -44 0 -94") + S("M0 -8C12 -20 12 -40 0 -58"),
  "mono-regalo": () => m("M2 0L44 82L26 78L14 94L-2 30Z") + at(0, -16, bow(0, 1.5)),
};

// ---------- Océano ----------
const branch = (w) => (d) => tube(d, w);
export const marinas = {
  "roca-percebes": () => S("M0 -66C44 -70 64 -40 70 -10C90 8 98 40 92 64H0") + C(0, -30, 17) + C(0, -30, 7) + mc(38, 2, 15) + mc(38, 2, 6) + C(0, 34, 15) + C(0, 34, 6) + mc(66, 40, 10) + mc(28, -42, 7),
  "chimenea-hidrotermal": () => both(P("M8 -40C34 -52 6 -70 30 -94C40 -72 34 -56 24 -36Z")) + P("M-9 -34C-20 -60 10 -66 0 -97C28 -70 2 -58 9 -34Z") + S("M0 -36H26C28 10 44 40 84 90H0") + E(0, -34, 26, 9) + L("M-22 14Q0 26 22 14M-40 52Q0 68 40 52"),
  "lecho-guijarros": () => both(E(72, 30, 25, 18) + E(42, -4, 26, 20) + E(28, 36, 27, 20)) + E(0, -32, 27, 19) + E(0, 8, 23, 19) + L("M-10 -36Q0 -44 10 -36"),
  "algas-kelp": () => tuft([[60, 96], [38, 128], [17, 158]], 178, (l) => wavy(l, 9)) + both(L("M10 88C40 98 52 82 40 74C32 70 26 80 34 84")),
  "alga-abanico": () => P("M-6 50H6V92H-6Z") + S("M0 58C24 62 60 58 78 34C98 14 92 -14 76 -18C82 -46 60 -64 40 -58C34 -80 12 -84 0 -76") + both(L("M6 54L62 -4M4 48L34 -40") + L("M8 78C30 84 40 70 30 60")) + L("M0 48V-54") + ground(34),
  "pasto-marino": () => tuft([[64, 74], [46, 112], [30, 140], [14, 164]], 180, (l) => petal(0, l, 8)),
  "coral-alto": () => both(tube("M0 88C6 50 58 50 62 0V-20", 13) + tube("M0 60C4 20 30 10 34 -40V-60", 13) + tube("M56 26C74 24 82 10 82 -6", 13)) + tube("M0 90V-86", 13) + both(at(0, 0, P("M4 96C2 78 60 76 66 96Z"))),
  "coral-cerebro": () => S("M0 -62C60 -62 92 -26 88 22C86 40 70 46 0 46") + both(L("M10 -46C18 -26 40 -40 42 -20C44 -4 16 -14 14 6C12 24 36 10 40 34") + L("M56 -36C64 -20 52 -8 60 2C68 12 78 0 76 -10") + L("M58 24C66 14 74 20 72 36")) + L("M0 -46V34") + ground(84, 56),
  "esponjas-tubulares": () => both(at(26, 84, P("M-13 0L-17 -72H17L13 0Z") + E(0, -72, 17, 8), 1, 34) + at(16, 86, P("M-13 0L-17 -116H17L13 0Z") + E(0, -116, 17, 8), 1, 15)) + P("M-15 90L-20 -78H20L15 90Z") + E(0, -78, 20, 9) + ground(46),
  "anemona-roca": () => P("M-26 10H26L34 74H-34Z") + both([88, 66, 44, 22].map((t) => at(0, 18, `<path d="M0 -10C10 -40 -10 -60 2 ${-92}" fill="none" stroke-width="20"/><path d="M0 -10C10 -40 -10 -60 2 -92" fill="none" stroke="#fff" stroke-width="10.6"/>`, 1, t)).join("")) + at(0, 18, tube("M0 -10V-104", 10.6)) + E(0, 14, 34, 14) + both(P("M4 92C2 64 72 60 76 92Z")),
  "gorgonia-abanico": () => tube("M0 92V20", 12) + both(["M0 40C10 10 70 20 80 -20", "M0 26C6 -10 50 -10 56 -58", "M0 20C2 -20 22 -30 24 -80", "M58 6C70 12 84 14 90 10"].map(branch(9)).join("")) + tube("M0 30V-90", 9) + ground(32),
  "estrella-espinas": () => R(9, petal(20, 97, 17, 0.5)) + R(9, C(0, -58, 5)) + C(0, 0, 34) + C(0, 0, 14),
  "ermitano-arena": () => both(blend(body([24, 58, 8], [46, 62, 7], [58, 52, 6])) + at(62, 50, P("M-6 4C-26 -10 -24 -38 -4 -46C-8 -34 -2 -26 2 -22C6 -30 14 -34 22 -34C28 -18 20 -2 6 4Z"), 0.9, 18) + blend(body([20, 74, 7], [38, 82, 6], [46, 94, 4]))) + C(0, -36, 58) + L(spiral(58, 0.16, 11, 1, Math.PI / 2).replace(/([-\d.]+) ([-\d.]+)/g, (_, x, y) => `${x} ${n1(+y - 36)}`)) + E(0, 58, 40, 30) + mc(13, 32, 10) + md(13, 33, 5) + smile(60, 11),
};

// ---------- Espacio ----------
const pit = (x, y, r) => C(x, y, r) + (r > 20 ? C(x, y, r * 0.5) : "");
const fall = (x, y, k = 1, t = 0) => at(x, y, both(at(0, 6, petal(10, 82, 12, 0.4), 1, 22)) + at(0, 6, petal(10, 112, 14, 0.4)) + C(0, 6, 26) + C(0, 6, 11), k, t);
export const espacio = {
  "crater-impacto": () => R(12, petal(66, 97, 8)) + E(0, 0, 74, 74) + C(0, 0, 52) + C(0, 0, 22) + R(6, L("M0 -32V-50")),
  "campo-asteroides": () => R(3, at(0, -62, P("M-24 -14L-8 -30L16 -26L28 -4L16 20L-12 22L-28 8Z") + C(2, -3, 9))) + R(3, C(0, -56, 11), 60) + C(0, 0, 14),
  "meteorito-rocoso": () => P("M-30 -84L24 -88L70 -56L88 -4L70 54L22 86L-36 80L-78 44L-88 -12L-68 -58Z") + pit(-26, -34, 22) + pit(36, -22, 16) + pit(-28, 34, 15) + pit(28, 38, 21) + C(4, 4, 7) + C(6, -64, 7),
  "regolito-lunar": () => S("M0 -36C16 -40 24 -20 40 -18C58 -16 62 4 78 8C94 12 98 30 92 44H0") + pit(0, 6, 17) + mc(36, 12, 9) + mc(66, 28, 7),
  "cometa-llameante": () => at(0, 46, [[34, 104], [17, 124]].map(([t, l]) => both(at(0, 0, petal(20, l, 14, 0.4), 1, t))).join("") + petal(20, 142, 16, 0.4) + C(0, 0, 47) + star(5, 28, 12)),
  "impacto-meteorito": () => at(0, 40, both(at(0, 0, petal(14, 104, 14, 0.4), 1, 20)) + petal(14, 136, 17, 0.4)) + both([84, 58].map((t) => at(0, 62, petal(20, 92, 11), 1, t)).join("")) + C(0, 40, 34) + pit(-9, 32, 11) + C(12, 48, 7) + ground(74, 88),
  "filamento-gas": () => R(6, P("M-6 -16C14 -36 6 -62 -14 -74C-2 -98 38 -92 38 -62C38 -40 22 -24 8 -14Z")) + C(0, 0, 21) + C(0, 0, 9),
  "nube-cosmica": () => R(8, C(0, -66, 29)) + C(0, 0, 66) + star(8, 48, 24) + C(0, 0, 11),
  supernova: () => R(8, petal(30, 78, 14), 22.5) + R(8, petal(26, 98, 13)) + C(0, 0, 38) + star(8, 28, 13),
  "galaxia-espiral": () => R(5, P("M0 -12C40 -34 74 -14 80 34C82 52 72 62 62 66C68 34 50 2 6 4Z")) + C(0, 0, 25) + C(0, 0, 11),
  "lluvia-meteoros": () => fall(0, 34, 0.86) + both(fall(58, 62, 0.58)) + both(at(42, -60, star(4, 14, 5))),
  "exoplaneta-anillos": () => rot(-24, E(0, 0, 97, 28) + E(0, 0, 74, 15) + C(0, 0, 50) + L("M-44 -22Q0 -8 44 -22") + '<path d="M-97 0A97 28 0 0 0 97 0L74 0A74 15 0 0 1 -74 0Z" stroke="none"/>' + L("M-97 0A97 28 0 0 0 97 0") + L("M-74 0A74 15 0 0 0 74 0")),
};

// ---------- Dinosaurios ----------
export const dinosaurios = {
  "cria-huevo": () => both(at(36, -40, petal(0, 24, 9), 1, 66)) + at(0, -76, both(at(0, 0, petal(0, 20, 8), 1, 34))) + head(-84, 42, -40, 14, 0.8) + mc(17, -42, 8) + md(17, -42, 5) + L("M-10 -22Q0 -14 10 -22") + P(`M64 -10C66 50 40 94 0 94C-40 94 -66 50 -64 -10L-48 2L-32 -14L-16 2L0 -14L16 2L32 -14L48 2Z`) + C(0, 44, 14) + mc(34, 26, 9),
  "nido-huevo": () => E(0, 0, 54, 72) + P("M-36 -20L-22 -34L-8 -22L4 -36L18 -22L34 -34L40 -8C32 8 -32 8 -40 -8Z") + mc(12, -12, 5) + mc(24, 26, 7) + both([[96, 66], [78, 72], [60, 72]].map(([t, l]) => at(28, 78, petal(0, l, 11), 1, t)).join("")) + S("M0 46C30 46 58 54 70 66C70 92 40 96 0 96") + L("M-46 74Q0 60 46 74"),
  "volcan": () => both(C(30, -84, 12)) + C(0, -80, 17) + S("M0 -56H24C30 -10 56 40 92 78H0") + S("M0 -58H28C34 -44 30 -34 24 -24C18 -36 12 -30 12 -10C10 6 4 6 0 0") + mc(28, 34, 9) + C(0, 44, 12),
  "palmera": () => P("M-8 -30H8L16 94H-16Z") + L("M-10 4H10M-12 36H12M-14 66H14") + both(at(0, -36, petal(0, 78, 18), 1, 122) + at(0, -40, petal(0, 88, 19), 1, 80) + at(0, -40, petal(0, 72, 17), 1, 38)) + at(0, -40, petal(0, 56, 15)) + mc(11, -28, 9),
  "helecho-prehistorico": () => frond(4, 62, 14, 58, 60, -40, 1.4),
  "huella-tres-dedos": () => both(at(24, 30, petal(0, 100, 20, 0.4), 1, 36)) + at(0, 26, petal(0, 122, 23, 0.4)) + S("M0 10C34 10 48 34 40 60C32 84 14 94 0 94") + C(0, 54, 15),
  "montanas-gemelas": () => P("M14 78C26 40 40 -10 58 -10C74 -10 86 40 96 78Z") + P("M41 18L50 30L58 18L67 30L76 18C70 2 64 -10 58 -10C52 -10 46 2 41 18Z") + P("M-96 78C-80 20 -52 -66 -26 -66C0 -66 24 20 38 78Z") + P("M-58 -16L-44 2L-30 -14L-14 2L4 -18C-6 -44 -16 -66 -26 -66C-38 -66 -48 -44 -58 -16Z") + L("M-50 40v14M-24 28v14M2 44v14"),
  "arbol-redondo": () => P("M-9 20L-13 96H13L9 20Z") + P("M-28 34A30 30 0 0 1 -62 -4A32 32 0 0 1 -46 -58A40 40 0 0 1 46 -58A32 32 0 0 1 62 -4A30 30 0 0 1 28 34A40 30 0 0 1 -28 34Z") + C(0, -54, 9) + mc(30, -26, 9) + C(0, -4, 9),
  "cactus-jurasico": () => P("M-64 -36C-64 -52 -42 -52 -42 -36V-6H-20V-72C-20 -100 20 -100 20 -72V18H42V-14C42 -30 64 -30 64 -14V22C64 36 54 42 42 42H20V94H-20V18H-44C-56 18 -64 10 -64 -4Z") + L("M0 -66v14M0 -30v14M0 6v14M0 42v14"),
  "nube-suave": () => P("M-60 40C-104 40 -104 -14 -62 -16C-60 -58 -4 -66 12 -34C40 -50 72 -28 64 -4C102 -2 100 40 62 40Z") + L("M-34 6q14 12 28 0M14 14q12 10 24 0"),
};
