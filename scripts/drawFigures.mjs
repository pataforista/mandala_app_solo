// Figuras propias pensadas para mandala: frontales, simétricas o radiales, dibujadas por código.
//
//   node scripts/drawFigures.mjs            → rehace estas figuras en sus paquetes de assets/
//   node scripts/drawFigures.mjs --sheet x.png [--only espacio] [--names a,b]  → sólo una lámina para mirarlas
//
// Los dibujos de scripts/arte/ rehacen con este estilo las láminas originales, con su mismo nombre.
// Necesita Playwright para pasar de SVG a imagen.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import { both, P, L, m, ml, S, C, mc, E, me, D, md, R, at, star, petal, moon } from "./arte/trazos.mjs";
import { animales } from "./arte/animales.mjs";
import { dinosaurios } from "./arte/dinosaurios.mjs";
import { simple } from "./arte/garabato.mjs";
import { espacio } from "./arte/espacio.mjs";
import { marinas } from "./arte/marinas.mjs";
import { misticas } from "./arte/misticas.mjs";
import { mitologia } from "./arte/mitologia.mjs";
import { egipto } from "./arte/egipto.mjs";
import { egipto2 } from "./arte/egipto2.mjs";
import { mexico } from "./arte/mexico.mjs";
import { mexico2 } from "./arte/mexico2.mjs";
import { japon } from "./arte/japon.mjs";
import { japon2 } from "./arte/japon2.mjs";
import { colombia } from "./arte/colombia.mjs";
import { colombia2 } from "./arte/colombia2.mjs";
import * as adornos from "./arte/adornos.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, "..");

// ---------- Dibujos ----------
const wing = "M8 -20C30 -55 70 -62 96 -50C92 -38 88 -32 80 -27C82 -18 76 -12 66 -10C66 -2 58 4 48 4C44 12 28 12 8 6Z";
export const DRAWINGS = {
  espacio: {
    "planeta-anillos": () => E(0, 0, 96, 27) + E(0, 0, 76, 17) + C(0, 0, 54) + L("M-46 -28Q0 -14 46 -28") + L("M-53 -12Q0 4 53 -12") + mc(24, -36, 6) + C(0, -40, 5)
      + '<path d="M-96 0A96 27 0 0 0 96 0L76 0A76 17 0 0 1 -76 0Z" stroke="none"/>' + L("M-96 0A96 27 0 0 0 96 0") + L("M-76 0A76 17 0 0 0 76 0") + L("M-38 38Q0 48 38 38"),
    "casco-astronauta": () => S("M0 34L52 34C74 38 88 56 90 88L0 88") + S("M0 40L40 40L46 58L0 58") + P("M-14 66H14V80H-14Z") + mc(56, 70, 7)
      + both(P("M56 -36H68V0H56Z")) + C(0, -22, 62) + S("M0 -62C34 -62 46 -46 46 -24C46 0 34 16 0 16") + at(0, -24, star(5, 20, 9)) + mc(27, -38, 4) + mc(27, -6, 5) + ml("M44 -58L60 -84") + mc(61, -88, 5),
    "cohete-ventanas": () => [[-26, 34], [26, 34], [0, 42]].map(([t, l]) => at(0, 58, petal(0, l, 11, 0.5), 1, 180 + t)).join("") + m("M24 4C52 12 66 40 62 80C52 66 38 58 20 58Z") + ml("M34 18C46 28 52 42 53 60") + S("M0 -98C26 -78 38 -44 36 -8C35 18 30 42 22 62H0") + L("M-31 -46Q0 -32 31 -46M-24 -62Q0 -50 24 -62") + C(0, -14, 19) + C(0, -14, 12) + at(0, -14, star(5, 8, 3.6)) + mc(27, -22, 3.4) + mc(27, -4, 3.4) + L("M-35 16Q0 30 35 16M-31 34Q0 48 31 34") + [-20, 0, 20].map((x) => at(x, 32 - Math.abs(x) * 0.15, P("M0 -5.500L5.500 0L0 5.500L-5.500 0Z"))).join("") + P("M-6 46C-6 60 -4 70 0 80C4 70 6 60 6 46Q0 42 -6 46Z") + both(at(66, -52, star(4, 12, 4.6)) + at(74, -10, star(5, 8, 3.6)) + C(48, -78, 4)),
    "sol-llamas": () => R(12, P("M-11 -54C-14 -72 6 -78 0 -98C18 -84 16 -68 11 -54Z")) + R(12, petal(50, 74, 7), 15) + C(0, 0, 54) + C(0, 0, 44) + R(12, petal(14, 42, 7)) + C(0, 0, 14) + C(0, 0, 6),
    "luna-crateres": () => C(0, 0, 92) + C(0, 0, 82) + C(0, -8, 22) + C(0, -8, 14) + mc(46, -30, 13) + mc(46, -30, 7) + mc(34, 30, 16) + mc(34, 30, 9) + C(0, -56, 11) + C(0, 56, 10) + mc(24, -58, 5) + mc(64, 8, 7) + mc(20, 62, 4) + mc(58, 48, 5),
    "lunas-gemelas": () => both(at(-32, 0, moon(64))) + star(8, 30, 14) + C(0, 0, 7) + at(0, -62, star(5, 13, 6)) + at(0, 62, star(5, 13, 6, 90)) + mc(22, -46, 4) + mc(22, 46, 4),
    "estrella-facetas": () => star(8, 60, 28, -67.5) + star(4, 98, 24) + L("M0 -98V98M-98 0H98") + L("M-17 -17L17 17M17 -17L-17 17") + C(0, 0, 13) + star(8, 10, 5),
    "galaxia-molinete": () => R(6, P("M0 -14C30 -30 66 -18 82 24C86 40 82 50 76 58C78 30 56 4 14 0Z") + C(56, -4, 4) + C(70, 14, 5)) + C(0, 0, 20) + star(6, 15, 7),
    "sistema-solar": () => C(0, 0, 96) + C(0, 0, 72) + C(0, 0, 48) + R(4, at(0, -96 + 12, C(0, 0, 9)), 45) + R(3, at(0, -60, C(0, 0, 8) + E(0, 0, 15, 4)), 60) + R(4, at(0, -84, star(5, 7, 3.4))) + R(3, C(0, -60, 5)) + R(12, P("M-6 -26L0 -40L6 -26Z")) + C(0, 0, 27) + R(8, petal(7, 23, 5)) + C(0, 0, 6),
    "rosa-estelar": () => C(0, 0, 80) + C(0, 0, 68) + R(24, L("M0 -80V-68")) + star(4, 62, 16, -45) + star(4, 97, 20) + L("M0 -97V97M-97 0H97") + C(0, 0, 16) + C(0, 0, 8) + R(4, at(0, -52, star(5, 6, 3)), 22.5) + R(4, C(0, -52, 3.4), 67.5),
    "estacion-espacial": () => P("M-80 -5H80V5H-80Z") + both([-1, 1].map(k => P(`M52 ${k * 12 - (k < 0 ? 62 : 0)}h28v62h-28Z`) + [1, 2, 3].map(i => L(`M52 ${k * 12 - (k < 0 ? 62 : 0) + i * 15.5}h28`)).join("") + L(`M66 ${k * 12 - (k < 0 ? 62 : 0)}v62`) + L(`M66 ${k * 5}V${k * 12}`)).join(""))
      + S("M0 -84C12 -84 16 -76 16 -66L16 66C16 76 12 84 0 84") + both(P("M16 -34C30 -34 38 -28 38 -18V18C38 28 30 34 16 34Z")) + C(0, 0, 13) + C(0, 0, 6) + C(0, -46, 8) + C(0, 46, 8) + L("M-16 -26H16M-16 26H16M-16 -66H16M-16 66H16") + mc(27, 0, 6),
    "eclipse-corona": () => R(16, petal(60, 98, 9)) + R(16, petal(56, 80, 8), 11.25) + C(0, 0, 64) + C(0, 0, 52) + `<g transform="translate(0 0)">${P("M0 -52A52 52 0 0 1 0 52A66 66 0 0 0 0 -52Z")}</g>` + C(-22, -14, 8) + C(-16, 18, 6) + C(-34, 6, 4),
    "planeta-bandas": () => C(0, 0, 90) + L("M-75 -50Q0 -34 75 -50") + L("M-87 -22Q0 -4 87 -22") + L("M-90 4Q0 22 90 4") + L("M-83 34Q0 52 83 34") + L("M-63 64Q0 78 63 64") + E(0, 0, 22, 10) + E(0, 0, 13, 5) + mc(46, -28, 5) + mc(50, 28, 6) + C(0, -64, 7) + mc(22, -60, 4) + C(0, 56, 5),
    "observatorio": () => S("M0 88H78V74H64V22H0") + L("M-78 74H78") + S("M0 -70C44 -70 72 -34 72 14V24H0") + L("M-72 12H72") + S("M0 -92H12V8H0") + E(0, -92, 12, 5) + L("M-12 -60H12M-12 -26H12") + P("M-14 74V50C-14 30 14 30 14 50V74Z") + both(P("M30 38H50V60H30Z") + L("M40 38V60M30 49H50") + at(48, -18, star(5, 10, 4.6))),
    "nebulosa-flor": () => R(8, petal(20, 96, 34, 0.75)) + R(8, petal(20, 74, 20, 0.7)) + R(8, C(0, -56, 5)) + R(8, petal(14, 44, 10), 22.5) + C(0, 0, 18) + star(8, 13, 6),
    "fases-luna": () => C(0, 0, 96) + C(0, 0, 50) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<g transform="rotate(${i * 45}) translate(0 -73)">${C(0, 0, 16)}${i === 0 ? C(-5, -3, 3) + C(5, 4, 3.5) : i === 4 ? C(0, 0, 10) : L(`M0 -16A${[0, 22, 1e4, 22, 0, 22, 1e4, 22][i]} ${[0, 22, 1e4, 22, 0, 22, 1e4, 22][i]} 0 0 ${i < 4 ? 1 : 0} 0 16`)}</g>`).join("") + R(8, C(0, -73, 3.5), 22.5) + star(12, 42, 24) + C(0, 0, 18) + C(0, 0, 8),
  },
  mitologia: {
    "lira-laurel": () => P("M-40 -62H40V-52H-40Z") + mc(44, -57, 7) + m("M20 62C54 44 62 8 46 -18C38 -34 40 -48 52 -70C62 -88 44 -98 36 -84C44 -84 44 -76 38 -68C24 -46 24 -30 34 -10C44 12 40 34 14 46Z") + [-18, -9, 0, 9, 18].map(x => L(`M${x} -52V48`)).join("") + S("M0 40H26C32 58 26 76 0 82") + C(0, 60, 9) + P("M-22 82H22V94H-22Z"),
    "casco-espartano": () => S("M0 -98C44 -98 76 -72 80 -36L66 -30C60 -56 36 -74 0 -74") + both([18, 36, 54, 70].map(t => L(`M${(75 * Math.sin(t * Math.PI / 180)).toFixed(1)} ${(-24 - 50 * Math.cos(t * Math.PI / 180)).toFixed(1)}L${(93 * Math.sin(t * Math.PI / 180) * 0.92).toFixed(1)} ${(-24 - 74 * Math.cos(t * Math.PI / 180)).toFixed(1)}`)).join(""))
      + S("M0 -74C40 -74 60 -48 60 -14C60 24 52 60 36 92L14 78L14 14L0 14") + both(P("M10 -8C22 -20 42 -20 50 -10C44 6 26 10 10 4Z") + L("M22 72C32 50 42 30 46 12")) + S("M0 -60L6 -20L8 40L0 50") + mc(48, -34, 4),
    "caduceo-alado": () => P("M-4 -70H4V98H-4Z") + '<g transform="translate(0 -30) scale(1 .8)">' + m(wing) + ml("M80 -27C62 -34 44 -34 26 -24M66 -10C52 -18 38 -18 24 -10") + "</g>"
      + both(L("M0 -44C-30 -40 -34 -14 0 0C30 12 28 36 0 46C-20 54 -18 70 0 78")).replaceAll('fill="none"', 'fill="none" stroke-width="13"') + both(L("M0 -44C-30 -40 -34 -14 0 0C30 12 28 36 0 46C-20 54 -18 70 0 78")).replaceAll('fill="none"', 'fill="none" stroke="#fff" stroke-width="8.4"') + P("M-4 -70H4V-34H-4Z") + mc(9, -46, 7) + md(11, -47, 1.8) + C(0, -80, 14) + C(0, -80, 7),
    "anfora-griega": () => m("M18 -72C52 -84 66 -52 42 -26L32 -30C48 -50 42 -66 20 -60Z") + S("M0 -92H24V-80H15C15 -60 18 -50 30 -40C62 -12 54 34 16 74V84H26V96H0") + L("M-15 -80H15M-28 -42Q0 -34 28 -42M-47 -16Q0 -4 47 -16M-47 12Q0 26 47 12M-34 48Q0 60 34 48M-16 84H16") + at(0, 6, star(4, 9, 4)) + both(at(24, 2, star(4, 8, 3.6))) + both(L("M10 38L18 30L26 36L34 26")) + C(0, 38, 5) + C(0, -58, 5),
    "escudo-solar": () => C(0, 0, 96) + C(0, 0, 82) + R(16, C(0, -89, 3.6)) + R(12, petal(40, 78, 11)) + C(0, 0, 42) + R(6, P("M0 -14C10 -20 10 -30 0 -38C-10 -30 -10 -20 0 -14Z")) + R(6, C(0, -31, 3.4), 30) + C(0, 0, 13) + C(0, 0, 6),
    "corona-laurel": () => both([[-14, 86, 62], [-34, 76, 50], [-52, 62, 34], [-66, 42, 16], [-73, 18, 0], [-73, -8, -14], [-66, -32, -28], [-54, -54, -42]].map(([x, y, t]) => at(x, y, P("M0 0C-14 -10 -14 -26 0 -36C12 -24 12 -10 0 0Z") + L("M0 0V-22"), 0.86, t - 42) + at(x, y, P("M0 0C-12 -10 -12 -24 0 -34C12 -24 12 -10 0 0Z") + L("M0 0V-20"), 0.86, t + 38)).join("")) + m("M4 84C16 72 32 76 30 86C28 96 14 96 4 88Z") + C(0, 86, 8) + C(0, 86, 3.6) + star(8, 40, 20) + C(0, 0, 12) + C(0, 0, 5),
    "rayo-olimpo": () => R(8, petal(26, 62, 8), 22.5) + R(8, P("M-9 -22L-14 -58H-3L-9 -78L3 -98L14 -68H4L11 -50H2L9 -22Z")) + C(0, 0, 29) + C(0, 0, 21) + star(8, 17, 8) + C(0, 0, 5),
  },
  misticas: {
    "loto-sagrado": () => both(at(0, 40, petal(0, 92, 24, 0.6), 1, 78) + at(0, 40, petal(0, 98, 26, 0.6), 1, 52)) + both(at(0, 40, petal(0, 104, 26, 0.6), 1, 27)) + at(0, 40, petal(0, 112, 28, 0.6)) + at(0, 40, petal(0, 70, 14, 0.6)) + S("M0 36C20 36 40 44 52 60C34 68 16 66 0 60") + C(0, 50, 6) + C(0, -84, 5) + mc(16, -78, 4),
    "bola-cristal": () => S("M0 90H58C56 74 44 66 36 54H0") + L("M-50 76H50") + C(0, 82, 4) + mc(20, 82, 3.4) + C(0, -16, 72) + C(0, -16, 62) + R(1, at(0, -18, star(8, 40, 18) + C(0, 0, 13) + C(0, 0, 6))) + both(at(40, -46, star(4, 9, 4)) + at(42, 14, star(4, 8, 3.6))) + S("M0 46H40V56H0"),
    "triple-luna": () => C(0, 0, 40) + both(at(-66, 0, moon(38))) + C(0, 0, 32) + star(5, 29, 11.5) + C(0, 0, 6) + C(0, -58, 6) + C(0, 58, 6) + C(0, -72, 3.6) + C(0, 72, 3.6),
    "ojo-radiante": () => R(24, petal(58, 96, 5)) + C(0, 0, 60) + P("M-56 0C-30 -40 30 -40 56 0C30 40 -30 40 -56 0Z") + C(0, 0, 25) + R(12, L("M0 -14V-24")) + C(0, 0, 13) + D(0, 0, 7) + C(0, -44, 6) + C(0, 44, 6) + mc(24, -42, 3.6) + mc(24, 42, 3.6),
    "semilla-vida": () => C(0, 0, 97) + C(0, 0, 88) + R(24, C(0, -92.5, 2.4)) + `<g fill="none">${R(6, '<circle cx="0" cy="-42" r="42"/>') + '<circle r="42"/>'}</g>` + R(6, C(0, -74, 5), 30),
    "racimo-cristales": () => both(P("M30 70L44 -4L58 -22L68 2L56 70Z") + L("M58 -22L52 6L44 -4M52 6L68 2M52 6L48 70") + P("M48 72L70 28L84 20L86 38L66 76Z") + L("M84 20L76 38L70 28M76 38L86 38M76 38L58 74")) + both(P("M12 70L18 -36L32 -58L44 -30L38 70Z") + L("M32 -58L30 -22L18 -36M30 -22L44 -30M30 -22L26 70")) + P("M-18 72L-20 -62L0 -96L20 -62L18 72Z") + L("M0 -96V-48M-20 -62L0 -48L20 -62M0 -48V72") + S("M0 64C26 56 60 62 80 76C64 90 24 94 0 92") + mc(28, 78, 5) + C(0, 78, 6) + mc(52, 78, 4),
    "vela-lunar": () => S("M0 -98C22 -72 24 -52 0 -38") + S("M0 -76C9 -64 10 -54 0 -46") + L("M0 -40V-26") + S("M0 -28C16 -30 26 -26 28 -18C30 -4 22 2 24 14V56H0") + S("M0 48H34C36 60 26 70 12 72V80H36V94H0") + at(3, 18, moon(15)) + m("M34 54C56 46 62 74 34 66C46 66 46 58 33 60Z") + L("M-12 80H12") + mc(44, -70, 4) + mc(34, -88, 3.4) + mc(38, -48, 3.4),
    "espejo-magico": () => P("M-8 34H8L10 84H-10Z") + C(0, 90, 9) + L("M-9 48H9M-9.6 70H9.6") + C(0, -30, 66) + R(1, at(0, -30, R(20, C(0, -57, 5)) + C(0, 0, 48) + R(1, both(L("M10 -34C24 -30 32 -20 35 -6"))) + star(6, 22, 10) + C(0, 0, 5))) + S("M0 -98C10 -96 18 -90 24 -82C16 -76 8 -76 0 -80") + S("M0 34C16 36 26 30 30 22C22 18 8 22 0 24"),
  },
  dinosaurios: {
    "amonita-fosil": () => { let s = ""; const f = (t, k) => [k * 96 * Math.exp(-0.17 * t) * Math.cos(t), k * 96 * Math.exp(-0.17 * t) * Math.sin(t)].map(v => v.toFixed(1)).join(" "); let d = "M" + f(0, 1); for (let t = 0.1; t < 19; t += 0.1) d += "L" + f(t, 1); for (let t = 0; t < 12.5; t += 0.36) s += L(`M${f(t, 0.98)}Q${f(t + 0.16, 0.68)} ${f(t + 0.02, 0.37)}`); return L(d) + s + L(`M${f(0, 1)}Q${f(-0.12, 0.7)} ${f(0, 0.36)}`); },
    "trilobite": () => S("M0 -94C44 -94 70 -66 72 -30C76 -14 80 -4 76 8L62 -22H0") + [0, 1, 2, 3, 4, 5, 6].map(i => { const w = 58 - i * 6.5, y = -22 + i * 13; return S(`M0 ${y}H${w}C${w + 8} ${y + 4} ${w + 8} ${y + 14} ${w + 2} ${y + 18}C${w - 6} ${y + 14} 12 ${y + 13} 0 ${y + 13}`); }).join("") + S("M0 69H16C18 82 10 94 0 96") + S("M0 -80C18 -80 24 -60 22 -22H0") + both([0, 1, 2, 3, 4, 5, 6].map(i => L(`M${20 - i * 1.8} ${-22 + i * 13}V${-9 + i * 13}`)).join("")) + me(44, -52, 12, 8, 30) + me(44, -52, 5, 3, 30),
    "craneo-triceratops": () => S("M0 -92C10 -98 22 -96 28 -86C42 -90 54 -82 56 -70C70 -68 78 -54 72 -42C82 -30 80 -14 68 -8C70 6 58 16 46 14L0 20") + both(E(42, -46, 9, 15, 35)) + S("M0 -40C24 -40 40 -20 40 4C38 24 26 40 22 60C18 82 8 94 0 98") + m("M18 -24C30 -40 38 -62 36 -90C22 -72 10 -52 8 -28Z") + S("M0 6C6 12 10 24 8 38L0 38") + me(26, 12, 7, 9, 15) + md(26, 12, 3) + me(9, 56, 3.4, 6, -12) + L("M-14 76Q0 84 14 76") + mc(62, -28, 4) + C(0, -66, 6),
    "huella-garra": () => { const f = (x, y, t, l, w) => at(x, y, petal(l - 22, l + 14, w * 0.62, 0.5) + P(`M${-w * 0.7} 10C${-w * 1.3} ${-l * 0.5} ${-w} ${-l} 0 ${-l}C${w} ${-l} ${w * 1.3} ${-l * 0.5} ${w * 0.7} 10Z`) + E(0, -l * 0.52, w * 0.5, l * 0.3), 1, t); return both(f(22, 30, 40, 78, 15)) + f(0, 20, 0, 92, 16.5) + S("M0 4C30 4 48 26 46 50C44 76 22 92 0 92") + S("M0 20C18 20 32 34 30 50C28 66 14 76 0 76") + at(0, 48, star(6, 15, 7)) + mc(68, 52, 8) + mc(82, 34, 5) + mc(66, 74, 5) + mc(40, -76, 6) + mc(56, -64, 4); },
    "helechos-huevo": () => { const frond = (n, l) => { let s = ""; for (let i = 0; i < n; i++) { const y = -34 - (l - 44) * i / (n - 1), k = 23 * (1 - 0.5 * i / n); s += both(at(0, y, petal(0, k, 6.4, 0.6), 1, 62)); } return s + petal(l - 12, l + 14, 6.4, 0.6) + `<path d="M0 0V${-l + 10}" fill="none"/>`; }; return both(at(0, 62, frond(5, 92), 1, 84) + at(0, 62, frond(5, 100), 1, 50)) + at(0, 62, frond(6, 138), 1, 17).replace(/^/, "") + at(0, 62, frond(6, 138), 1, -17) + S("M0 -30C34 -30 52 20 52 44C52 76 30 94 0 94") + L("M-48 22L-32 36L-16 20L0 36L16 20L32 36L48 22M-52 50Q0 66 52 50") + C(0, -4, 9) + mc(21, 6, 5) + mc(20, 72, 7) + C(0, 76, 8); },
  },
  animales: {}, egipto: {}, mexico: {}, japon: {}, colombia: {},
  marinas: {
    "concha-vieira": () => m("M14 74L44 62L52 84L16 92Z") + S("M0 90H16L20 74C52 58 84 26 90 -8C92 -18 84 -26 78 -26C80 -42 68 -52 58 -48C56 -64 42 -72 32 -66C28 -80 14 -86 0 -80") + both(L("M4 74L10 -76M10 74L32 -64M14 74L58 -46M18 74L78 -26")) + L("M-20 74Q0 66 20 74") + L("M-50 44Q0 14 50 44M-74 14Q0 -36 74 14"),
    "dolar-arena": () => C(0, 0, 96) + C(0, 0, 86) + R(30, L("M0 -96V-86")) + R(5, petal(12, 72, 17, 0.6) + petal(20, 60, 9, 0.6) + L("M0 -20V-56")) + R(5, E(0, -66, 4.6, 11), 36) + R(5, C(0, -40, 5), 36) + C(0, 0, 12) + star(5, 9, 4),
    "timon-barco": () => R(8, P("M-4 -70H4L6 -84C6 -98 -6 -98 -6 -84Z")) + C(0, 0, 72) + C(0, 0, 54) + R(8, P("M-4 -18H4V-54H-4Z") + C(0, -36, 6)) + R(8, C(0, -63, 5), 22.5) + R(8, L("M-5 -71.8V-53.8M5 -71.8V-53.8")) + C(0, 0, 22) + star(8, 17, 8) + C(0, 0, 5),
    "cola-ballena": () => S("M0 84C24 82 50 86 78 78C66 66 40 64 26 58C14 30 12 8 16 -14C44 -18 78 -36 96 -74C64 -78 24 -68 0 -42") + ml("M10 -34C34 -46 58 -56 80 -62M12 -24C34 -30 52 -38 68 -48") + L("M0 -42V-14") + ml("M8 56C4 32 3 14 4 -4") + m("M34 62C44 40 66 44 64 58C62 66 52 64 54 57C48 54 46 62 52 68Z") + mc(30, 22, 6) + mc(44, 2, 4) + mc(28, 2, 3.4),
  },
};

// Trazo normal (corona y medallón) y fino (página completa, el de THIN_LINE)
const INK = 2.6, FINE = 1.5;
for (const [pack, list] of Object.entries({ animales, dinosaurios, espacio, marinas, misticas, mitologia, egipto: { ...egipto, ...egipto2 }, mexico: { ...mexico, ...mexico2 }, japon: { ...japon, ...japon2 }, colombia: { ...colombia, ...colombia2 } })) Object.assign(DRAWINGS[pack], list);

/** Adornos de fondo por paquete: se imprimen pequeños, con trazo grueso y menos píxeles. */
export const EXTRAS = { naturaleza: adornos.naturaleza, infantiles: adornos.infantiles, espacio: adornos.espacio, marinas: adornos.marinas, dinosaurios: adornos.dinosaurios };
const INK_EXTRA = [7.6, 7, 6.4, 5.8, 5.2, 4.6], MAX_INK_EXTRA = 0.32; // el más grueso que no empasta el adorno
const PX = 1700, PX_EXTRA = 900;

// El contorno de un tubo es una línea ancha con otra blanca encima: su borde sigue al trazo elegido
const tubes = (body, ink) => body.replace(/(fill="none" stroke-width=")([\d.]+)("\/>(?:<path[^>]*fill="none" stroke="#fff" stroke-width=")([\d.]+)")/g, (_, a, w, c, core) => `${a}${+core + 2 * ink * 0.95}${c}`);
/** half: medio lado del lienzo; las figuras que se salen de ±106 piden uno mayor. */
const SVG = (body, ink = INK, half = 106) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-half} ${2 * half} ${2 * half}" width="1700" height="1700"><rect x="${-half}" y="${-half}" width="${2 * half}" height="${2 * half}" fill="#fff"/><g fill="#fff" stroke="#000" style="--ink:${ink};stroke-width:${ink}px" stroke-linejoin="round" stroke-linecap="round">${tubes(body, ink)}</g></svg>`;

const THEMES = { espacio: "espacio", mitologia: "mitologia", egipto: "egipto", mexico: "mexico", japon: "japon", colombia: "colombia", misticas: "mistico", dinosaurios: "prehistorico", animales: "naturaleza", naturaleza: "naturaleza", marinas: "oceano", infantiles: "infantil" };

/** Regiones de un dibujo en grises: 0 tinta, 1 interior, 2 fondo, 3 hueco pequeño que se deja en blanco. */
function regions(gray, w, h) {
  const cls = new Uint8Array(w * h).fill(1), st = [];
  const push = (k) => { if (cls[k] === 1 && gray[k] >= 128) { cls[k] = 2; st.push(k); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (st.length) { const k = st.pop(), x = k % w; if (x) push(k - 1); if (x < w - 1) push(k + 1); if (k >= w) push(k - w); if (k < w * (h - 1)) push(k + w); }
  let inside = 0;
  for (let k = 0; k < cls.length; k++) { if (gray[k] < 128) cls[k] = 0; if (cls[k] === 1) inside++; }
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < cls.length; s++) {
    if (cls[s] !== 1 || seen[s]) continue;
    const c = [s]; seen[s] = 1;
    for (let k = 0; k < c.length; k++) for (const j of [c[k] - 1, c[k] + 1, c[k] - w, c[k] + w]) if (cls[j] === 1 && !seen[j]) { seen[j] = 1; c.push(j); }
    if (c.length < inside * 0.012) for (const k of c) cls[k] = 3;
  }
  return cls;
}

/**
 * Zona de la cara (se ejecuta en la página, con el SVG ya puesto): por cada ojo (negro, o cerrado con data-eye), el casco convexo
 * de los rasgos cercanos que quedan a su altura o por debajo (otro ojo, nariz, boca), con un
 * pequeño margen. Devuelve polígonos en unidades del dibujo; la frente y las mejillas se siguen decorando.
 */
function faceHulls() {
  const g = document.querySelector("svg > g"), root = g.getCTM().inverse(), items = [];
  for (const e of g.querySelectorAll("circle,ellipse,path")) {
    const b = e.getBBox(), m = root.multiply(e.getCTM()), k = Math.hypot(m.a, m.b);
    const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const solid = e.getAttribute("fill") === "#000", open = e.getAttribute("fill") === "none";
    const w = (x1 - x0) / k, h = (y1 - y0) / k;
    items.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, x1, y0, y1, k, solid, eye: (solid && e.tagName === "circle" && w >= 7) || e.hasAttribute("data-eye"), part: solid || (open && Math.max(w, h) <= 34) });
  }
  const hull = (pts) => {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (q) => { const o = []; for (const p of q) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
    return [...half(pts), ...half([...pts].reverse())];
  };
  return items.filter((i) => i.eye).map((o) => {
    const near = items.filter((i) => i.part && Math.hypot(i.x - o.x, i.y - o.y) <= 40 * o.k && i.y >= o.y - 5 * o.k), q = 3 * o.k;
    return hull(near.flatMap((i) => [[i.x0 - q, i.y0 - q], [i.x1 + q, i.y0 - q], [i.x0 - q, i.y1 + q], [i.x1 + q, i.y1 + q]]));
  });
}

async function main() {
  const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
  const sheet = arg("--sheet"), only = arg("--only"), names = arg("--names")?.split(",");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1700, height: 1700 } });
  const packs = [...new Set([...Object.keys(DRAWINGS), ...Object.keys(EXTRAS)])].filter((k) => !only || k === only)
    .map((k) => [k, [...Object.entries(DRAWINGS[k] || {}).map((e) => [...e, false]), ...Object.entries(EXTRAS[k] || {}).map((e) => [...e, true])].filter(([n]) => !names || names.includes(n))]);
  if (sheet) {
    const cells = packs.flatMap(([k, v]) => v.map(([n, f, extra]) => `<div style="width:300px;font:12px sans-serif">${SVG(f(), extra ? INK_EXTRA[2] : INK).replace(/width="1700" height="1700"/, 'width="300" height="300"')}${k}/${n}</div>`));
    await page.setViewportSize({ width: 1840, height: 900 });
    await page.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;gap:4px">${cells.join("")}</body>`);
    await page.screenshot({ path: sheet, fullPage: true });
    await browser.close();
    return;
  }
  const { packFigures, unpackFigures } = await import("../js/core/figurePack.js");
  const { encodeGrayPng, bytesToDataUrl } = await import("../js/core/grayPng.js");
  const { withStamp } = await import("../js/core/figureImport.js");
  const { checkFigure } = await import("../js/core/figureChecks.js");
  const { THIN_VERSION } = await import("../js/core/thinLines.js");
  const inkOf = (href) => page.evaluate(async (href) => { // fracción de tinta del dibujo
    const im = new Image(); im.src = href; await im.decode(); const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; return n / (d.length / 4);
  }, href);
  for (const [pack, list] of packs) {
    const file = path.join(root, "assets", `${["naturaleza", "infantiles"].includes(pack) ? "adornos" : "figuras"}-${pack}.json`), figs = fs.existsSync(file) ? unpackFigures(fs.readFileSync(file, "utf8")) : [];
    for (const [name, draw, extra] of list) {
      const px = extra ? PX_EXTRA : PX, inks = extra ? INK_EXTRA : [INK];
      const half = await page.evaluate((svg) => {
        document.body.innerHTML = svg; const b = document.querySelector("svg > g").getBBox();
        return Math.max(106, Math.ceil(Math.max(-b.x, -b.y, b.x + b.width, b.y + b.height) + 4));
      }, SVG(draw())), k = half / 106;
      const faces = extra ? [] : await page.evaluate(faceHulls);
      // Dibujo con menos detalle para el sello de los anillos, si la figura lo tiene
      const ringDraw = !extra && simple(draw) !== draw() ? () => simple(draw) : null;
      let fig, r;
      for (const ink of inks) {
        const { b64, thin, ring, face, w, h } = await page.evaluate(async ([svg, fine, simple, px, faces, half]) => {
          const read = async (svg) => {
          const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode();
          const c = document.createElement("canvas"); c.width = c.height = px; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, px, px);
          return x.getImageData(0, 0, px, px).data;
          };
          const d = await read(svg), t = await read(fine), a = simple && await read(simple); let x0 = px, y0 = px, x1 = 0, y1 = 0;
          for (let i = 0; i < px * px; i++) if (d[i * 4] < 128) { const u = i % px, v = (i / px) | 0; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
          x0 = Math.max(0, x0 - 8); y0 = Math.max(0, y0 - 8); const w = Math.min(px, x1 + 9) - x0, h = Math.min(px, y1 + 9) - y0;
          // Seis grises bastan para un borde suave y el archivo pesa mucho menos
          const cut = (d) => { let s = ""; for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) s += String.fromCharCode(Math.round(d[((v + y0) * px + u + x0) * 4] / 51) * 51); return btoa(s); };
          let face = null;
          if (faces.length) { // máscara de la cara, a la escala del dibujo
            const c = document.createElement("canvas"); c.width = c.height = px; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, px, px); x.fillStyle = "#000";
            const u = (v) => (v + half) * px / (2 * half);
            for (const f of faces) { x.beginPath(); for (const [a, b] of f) x.lineTo(u(a), u(b)); x.fill(); }
            face = cut(x.getImageData(0, 0, px, px).data);
          }
          return { b64: cut(d), thin: cut(t), ring: a && cut(a), face, w, h };
        }, [SVG(draw(), ink * k, half), SVG(draw(), FINE * k, half), ringDraw && SVG(ringDraw(), ink * k, half), px, faces, half]);
        const gray = new Uint8Array(Buffer.from(b64, "base64"));
        fig = await withStamp({ name, use: figs.find(f => f.name === name)?.use ?? (extra ? "extra" : pack === "misticas" || pack === "dinosaurios" ? "anillos" : "figura"), source: "Mandala Studio (dibujo propio)", rightsConfirmed: true, theme: THEMES[pack], srcLong: Math.max(w, h), w, h, cls: regions(gray, w, h), href: bytesToDataUrl(await encodeGrayPng(gray, w, h)), ...(extra ? {} : { thinHref: bytesToDataUrl(await encodeGrayPng(new Uint8Array(Buffer.from(thin, "base64")), w, h)), thinV: THIN_VERSION }) });
        // La cara queda como «hueco que se deja en blanco»: el relleno de la página no pone nada encima
        if (face) { const f = Buffer.from(face, "base64"); for (let i = 0; i < f.length; i++) if (f[i] < 128 && fig.cls[i] === 1) fig.cls[i] = 3; }
        if (ring) {
          const g = new Uint8Array(Buffer.from(ring, "base64")), { stampHref, stampV } = await withStamp({ name, w, h, srcLong: fig.srcLong, cls: regions(g, w, h), href: bytesToDataUrl(await encodeGrayPng(g, w, h)) });
          Object.assign(fig, { stampHref, stampV });
        }
        r = checkFigure(fig, fig.use, fig);
        if (!extra || (r.ready && await inkOf(fig.href) <= MAX_INK_EXTRA)) break;
      }
      if (!r.ready) console.log("REVISAR", pack, name, r.checks.filter(c => c.level === "error").map(c => c.msg).join(" "));
      const i = figs.findIndex(f => f.name === name);
      if (i >= 0 && ![fig.source, "Dibujos de lámina (usuario)", "Dinosaurios y Prehistoria", "Adornos de Naturaleza", "Adornos Infantiles"].includes(figs[i].source)) throw new Error(`${pack}/${name}: ya hay otra figura con ese nombre`);
      if (i < 0) figs.push(fig); else figs[i] = fig;
    }
    fs.writeFileSync(file, JSON.stringify(packFigures(figs)));
    console.log(pack, figs.length);
  }
  await browser.close();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
