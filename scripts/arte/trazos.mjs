// scripts/arte/trazos.mjs
// Piezas con las que se dibujan las figuras propias. Lienzo −100…100, eje en x = 0; cada forma va
// rellena de blanco y con borde negro: la que se dibuja después tapa a la anterior.
// ---------- Trazos ----------
export const mir = (s) => `<g transform="scale(-1 1)">${s}</g>`;
export const both = (s) => s + mir(s);
export const P = (d) => `<path d="${d}"/>`;                                 // forma cerrada
export const L = (d) => `<path d="${d}" fill="none"/>`;                     // línea suelta
export const m = (d) => both(P(d)), ml = (d) => both(L(d));                 // pareja de formas / líneas
// Media silueta abierta que empieza y acaba en el eje: la otra media es su reflejo
export const S = (d) => both(`<path d="${d}" stroke="none" transform="translate(-.6 0)"/>`) + ml(d);
export const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, mc = (x, y, r) => both(C(x, y, r));
export const E = (x, y, a, b, t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${t} ${x} ${y})"/>`;
export const me = (...a) => both(E(...a));
export const D = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`, md = (...a) => both(D(...a));
export const R = (n, s, off = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${off + 360 * i / n})">${s}</g>`).join("");
// Al escalar una pieza se compensa el trazo, para que toda la figura tenga el mismo grosor
export const at = (x, y, s, k = 1, t = 0) => `<g transform="translate(${x} ${y}) rotate(${t}) scale(${k})"${k !== 1 && k > 0.55 ? ` style="stroke-width:calc(var(--ink) * 1px / ${k})"` : ""}>${s}</g>`;
export const star = (n, a, b, off = -90) => P(Array.from({ length: 2 * n }, (_, i) => {
  const r = i % 2 ? b : a, t = (off + 180 * i / n) * Math.PI / 180;
  return `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
}).join("") + "Z");
export const petal = (r0, r1, w, k = 0.5) => P(`M0 ${-r0}C${w} ${-(r0 + (r1 - r0) * k * 0.6)} ${w} ${-(r0 + (r1 - r0) * (k + 0.2))} 0 ${-r1}C${-w} ${-(r0 + (r1 - r0) * (k + 0.2))} ${-w} ${-(r0 + (r1 - r0) * k * 0.6)} 0 ${-r0}Z`);
export const moon = (r) => P(`M0 ${-r}A${r} ${r} 0 1 0 0 ${r}A${r * 1.25} ${r * 1.25} 0 0 1 0 ${-r}Z`); // creciente que abre a la derecha


// ---------- Caras y cuerpos ----------
const n1 = (v) => +v.toFixed(2);
/** Cabeza (o cualquier óvalo irregular) simétrica: arriba, semiancho, altura del punto más ancho, abajo, barbilla 0–1. */
export const head = (t, w, y, b, c = 0.55) => S(`M0 ${t}C${n1(w * 0.7)} ${t} ${w} ${n1((t + y) / 2)} ${w} ${y}C${w} ${n1((y + b) / 2)} ${n1(w * c)} ${b} 0 ${b}`);
export const eye = (x, y, r = 8) => mc(x, y, r) + md(x, y, r * 0.55);
export const almond = (x, y, w = 11, t = 0) => both(at(x, y, P(`M${-w} 0C${-w * 0.45} ${-w * 0.8} ${w * 0.45} ${-w * 0.8} ${w} 0C${w * 0.45} ${w * 0.65} ${-w * 0.45} ${w * 0.65} ${-w} 0Z`) + D(0, 0, w * 0.36), 1, t));
export const nose = (y, w = 11, h = w * 0.85) => S(`M0 ${y}C${w} ${n1(y - 2)} ${n1(w * 1.25)} ${n1(y + h * 0.4)} ${n1(w * 0.7)} ${n1(y + h * 0.75)}L0 ${n1(y + h)}`);
export const mouth = (y, w = 20, l = 7) => L(`M0 ${y}V${y + l}`) + ml(`M0 ${y + l}C${n1(w * 0.3)} ${n1(y + l + w * 0.5)} ${n1(w * 0.85)} ${n1(y + l + w * 0.45)} ${w} ${n1(y + l - 1)}`);
export const gem = (y, w = 7, h = 12) => P(`M0 ${y - h}L${w} ${y}L0 ${y + h}L${-w} ${y}Z`);
export const flower = (x, y, r, n = 6) => at(x, y, R(n, petal(r * 0.3, r, r * 0.42)) + C(0, 0, r * 0.3));
/** Pareja de hoja u oreja puntiaguda que nace en (x, y) y apunta en el ángulo t. */
export const leaf = (x, y, len, w, t, inner = 0.6) => both(at(x, y, petal(0, len, w) + (inner ? petal(len * 0.12, len * inner + len * 0.12, w * 0.5) : ""), 1, t));
/** Escamas o plumas en filas dentro de una franja: [semiancho por fila], y inicial, alto de fila, ancho de escama. */
export const scales = (rows, y0, dy, w) => rows.map((hw, i) => { const k = Math.max(1, Math.round(2 * hw / w)), x0 = -k * w / 2; return Array.from({ length: k }, (_, j) => L(`M${n1(x0 + j * w)} ${y0 + i * dy}a${n1(w / 2)} ${n1(dy * 0.8)} 0 0 0 ${w} 0`)).join(""); }).join("");
/** Tubo de grosor constante (cola, tentáculo, cuerda): contorno negro y alma blanca. */
export const tube = (d, w, ink = 2.4) => `<path d="${d}" fill="none" stroke-width="${w + ink * 2}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}"/>`;
export const G = (t, s) => `<g transform="${t}">${s}</g>`;
/** Dos copias que giran alrededor del centro, como en un medallón. */
export const spin = (s, n = 2, off = 0) => R(n, s, off);
export const teeth = (pts, h) => pts.map(([x, y]) => P(`M${x - h * 0.42} ${y}L${x} ${y + h}L${x + h * 0.42} ${y}Z`)).join("");
/** Pareja de alas de plumas que nacen en (x, y): n plumas largas y una capa de cobertoras. */
export const wings = (x, y, len = 78, n = 6, from = 48, to = 122, w = 11) => both(
  Array.from({ length: n }, (_, i) => { const k = 1 - i / (n - 1); return at(x, y, petal(6, len * (0.62 + 0.38 * (1 - k) ** 0.8), w, 0.75), 1, n1(to - (to - from) * (1 - k))); }).join("")
  + Array.from({ length: n - 1 }, (_, i) => at(x, y, petal(2, len * (0.36 + 0.16 * i / (n - 2)), w * 0.8, 0.7), 1, n1(to - 5 - (to - from - 10) * i / (n - 2)))).join(""));
/** Espiral logarítmica desde el radio r0 hacia dentro. */
export const spiral = (r0, k, t1, sgn = 1, t0 = 0) => { let d = ""; for (let t = 0; t <= t1; t += 0.12) { const r = r0 * Math.exp(-k * t), a = t0 + sgn * t; d += `${d ? "L" : "M"}${n1(r * Math.cos(a))} ${n1(r * Math.sin(a))}`; } return d; };
