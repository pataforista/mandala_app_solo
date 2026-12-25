// Figuras propias pensadas para mandala: frontales, simétricas o radiales, dibujadas por código.
//
//   node scripts/drawFigures.mjs            → rehace estas figuras en sus paquetes de assets/
//   node scripts/drawFigures.mjs --sheet x.png [--only espacio]  → sólo una lámina para mirarlas
//
// Los dibujos de scripts/arte/ rehacen con este estilo las láminas originales, con su mismo nombre.
// Necesita Playwright para pasar de SVG a imagen.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import { both, P, L, m, ml, S, C, mc, E, me, D, md, R, at, star, petal, moon } from "./arte/trazos.mjs";
import { animales } from "./arte/animales.mjs";
import { dinosaurios, dinosauriosAnillo } from "./arte/dinosaurios.mjs";
import { espacio } from "./arte/espacio.mjs";
import { marinas } from "./arte/marinas.mjs";
import { misticas } from "./arte/misticas.mjs";
import { mitologia } from "./arte/mitologia.mjs";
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
    "cohete-ventanas": () => S("M0 60L16 60C18 74 10 86 0 98") + S("M0 60L8 60C9 68 5 76 0 82") + m("M22 16C44 26 50 48 46 70C38 60 30 56 20 54Z")
      + S("M0 -98C24 -76 32 -44 30 -10C29 20 24 44 18 60L0 60") + S("M0 -98C12 -87 19 -74 24 -58Q0 -48 0 -48") + C(0, -24, 14) + C(0, -24, 8) + C(0, 12, 8) + L("M-24 36Q0 44 24 36") + P("M-5 30C-4 50 -3 62 0 74C3 62 4 50 5 30Z"),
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
    "tridente-olas": () => P("M-5 -30H5V96H-5Z") + S("M0 -98L12 -76H6V-34H22C30 -34 32 -42 32 -50V-62H25L36 -86L47 -62H41V-46C41 -28 32 -20 18 -20H0") + P("M-9 -20H9V-8H-9Z") + both(P("M5 30C22 14 44 20 46 38C46 50 32 52 30 42C40 60 16 66 5 54Z")) + C(0, 14, 9) + C(0, 72, 8),
    "lira-laurel": () => P("M-40 -62H40V-52H-40Z") + mc(44, -57, 7) + m("M20 62C54 44 62 8 46 -18C38 -34 40 -48 52 -70C62 -88 44 -98 36 -84C44 -84 44 -76 38 -68C24 -46 24 -30 34 -10C44 12 40 34 14 46Z") + [-18, -9, 0, 9, 18].map(x => L(`M${x} -52V48`)).join("") + S("M0 40H26C32 58 26 76 0 82") + C(0, 60, 9) + P("M-22 82H22V94H-22Z"),
    "casco-espartano": () => S("M0 -98C44 -98 76 -72 80 -36L66 -30C60 -56 36 -74 0 -74") + both([18, 36, 54, 70].map(t => L(`M${(75 * Math.sin(t * Math.PI / 180)).toFixed(1)} ${(-24 - 50 * Math.cos(t * Math.PI / 180)).toFixed(1)}L${(93 * Math.sin(t * Math.PI / 180) * 0.92).toFixed(1)} ${(-24 - 74 * Math.cos(t * Math.PI / 180)).toFixed(1)}`)).join(""))
      + S("M0 -74C40 -74 60 -48 60 -14C60 24 52 60 36 92L14 78L14 14L0 14") + both(P("M10 -8C22 -20 42 -20 50 -10C44 6 26 10 10 4Z") + L("M22 72C32 50 42 30 46 12")) + S("M0 -60L6 -20L8 40L0 50") + mc(48, -34, 4),
    "martillo-trueno": () => P("M-9 0H9V72H-9Z") + L("M-9 14L9 26M-9 30L9 42M-9 46L9 58") + C(0, 84, 12) + C(0, 84, 5) + S("M0 -84H56L82 -62V-22L56 0H0") + S("M0 -72H50L70 -56V-28L50 -12H0") + at(0, -42, R(3, P("M0 -6C14 -10 18 -26 0 -26C-10 -26 -12 -14 -4 -12"))) + C(0, -42, 5) + mc(52, -42, 7),
    "caduceo-alado": () => P("M-4 -70H4V98H-4Z") + '<g transform="translate(0 -30) scale(1 .8)">' + m(wing) + ml("M80 -27C62 -34 44 -34 26 -24M66 -10C52 -18 38 -18 24 -10") + "</g>"
      + both(L("M0 -44C-30 -40 -34 -14 0 0C30 12 28 36 0 46C-20 54 -18 70 0 78")).replaceAll('fill="none"', 'fill="none" stroke-width="13"') + both(L("M0 -44C-30 -40 -34 -14 0 0C30 12 28 36 0 46C-20 54 -18 70 0 78")).replaceAll('fill="none"', 'fill="none" stroke="#fff" stroke-width="8.4"') + P("M-4 -70H4V-34H-4Z") + mc(9, -46, 7) + md(11, -47, 1.8) + C(0, -80, 14) + C(0, -80, 7),
    "anfora-griega": () => m("M18 -72C52 -84 66 -52 42 -26L32 -30C48 -50 42 -66 20 -60Z") + S("M0 -92H24V-80H15C15 -60 18 -50 30 -40C62 -12 54 34 16 74V84H26V96H0") + L("M-15 -80H15M-28 -42Q0 -34 28 -42M-47 -16Q0 -4 47 -16M-47 12Q0 26 47 12M-34 48Q0 60 34 48M-16 84H16") + at(0, 6, star(4, 9, 4)) + both(at(24, 2, star(4, 8, 3.6))) + both(L("M10 38L18 30L26 36L34 26")) + C(0, 38, 5) + C(0, -58, 5),
    "escudo-solar": () => C(0, 0, 96) + C(0, 0, 82) + R(16, C(0, -89, 3.6)) + R(12, petal(40, 78, 11)) + C(0, 0, 42) + R(6, P("M0 -14C10 -20 10 -30 0 -38C-10 -30 -10 -20 0 -14Z")) + R(6, C(0, -31, 3.4), 30) + C(0, 0, 13) + C(0, 0, 6),
    "corona-laurel": () => both([[-14, 86, 62], [-34, 76, 50], [-52, 62, 34], [-66, 42, 16], [-73, 18, 0], [-73, -8, -14], [-66, -32, -28], [-54, -54, -42]].map(([x, y, t]) => at(x, y, P("M0 0C-14 -10 -14 -26 0 -36C12 -24 12 -10 0 0Z") + L("M0 0V-22"), 0.86, t - 42) + at(x, y, P("M0 0C-12 -10 -12 -24 0 -34C12 -24 12 -10 0 0Z") + L("M0 0V-20"), 0.86, t + 38)).join("")) + m("M4 84C16 72 32 76 30 86C28 96 14 96 4 88Z") + C(0, 86, 8) + C(0, 86, 3.6) + star(8, 40, 20) + C(0, 0, 12) + C(0, 0, 5),
    "rayo-olimpo": () => R(8, petal(26, 62, 8), 22.5) + R(8, P("M-9 -22L-14 -58H-3L-9 -78L3 -98L14 -68H4L11 -50H2L9 -22Z")) + C(0, 0, 29) + C(0, 0, 21) + star(8, 17, 8) + C(0, 0, 5),
    "buho-atenea": () => both(P("M12 88C16 76 28 76 32 88Z")) + S("M0 -72C16 -72 30 -76 48 -92C54 -70 56 -52 54 -36C68 -10 66 50 28 84L0 88") + m("M52 -26C76 0 74 48 40 76C46 40 42 10 40 -8Z") + ml("M48 -4C58 16 58 36 50 58") + [0, 1, 2, 3].map(i => both([...Array(i % 2 ? 2 : 2)].map((_, j) => P(`M${(i % 2 ? 0 : 7) + j * 14 - (i % 2 ? 0 : 7)} ${18 + i * 14}a7 8 0 0 0 14 0`)).join(""))).join("") + mc(24, -38, 21) + mc(24, -38, 13) + md(24, -38, 6) + P("M-7 -30H7L0 -10Z") + S("M0 -72L10 -58L0 -46"),
    "yggdrasil": () => C(0, 0, 97) + C(0, 0, 86) + R(16, at(0, -91.5, P("M0 -4L4 0L0 4L-4 0Z"))) + S("M0 -20C12 -26 14 -40 12 -52L20 -52C20 -40 24 -34 40 -34L40 -26C26 -26 18 -18 14 -6C10 14 14 28 30 40C42 48 52 48 58 42L62 50C48 62 30 56 18 48C16 58 18 66 24 72L14 76C8 68 6 60 0 52") + both([[16, -62, 0], [30, -58, 25], [48, -36, 60], [46, -20, 95], [32, -44, 20], [60, -28, 80]].map(([x, y, t]) => at(x, y, P("M0 8C-8 2 -8 -8 0 -14C8 -8 8 2 0 8Z"), 0.9, t)).join("")) + P("M0 -34C-8 -42 -8 -58 0 -72C8 -58 8 -42 0 -34Z") + L("M0 -36V-56") + C(0, 12, 6),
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
    "huella-garra": () => S("M0 28C22 28 36 44 34 64C32 84 16 92 0 88") + both(at(24, 34, petal(0, 92, 19, 0.45), 1, 34)) + at(0, 34, petal(0, 104, 21, 0.45)) + C(0, 60, 14) + C(0, 60, 7) + C(0, -8, 7) + both(at(24, 34, C(0, -42, 6), 1, 34)),
    "helechos-huevo": () => both([14, 40, 66, 92].map((t) => at(0, 58, P("M-1.6 0L0 -106L1.6 0Z") + [44, 56, 68, 80, 92].map((y, j) => both(at(0, -y, P("M0 0C6 -12 18 -14 26 -8C20 3 9 5 0 0Z"), 0.54 - j * 0.07))).join(""), 1, t)).join("")) + at(0, 30, S("M0 -52C30 -52 46 0 46 26C46 54 26 70 0 70") + L("M-44 8L-28 20L-14 6L0 22L14 6L28 20L44 8") + mc(18, 44, 7) + C(0, 54, 5) + C(0, -20, 8) + mc(16, -10, 4), 0.72),
  },
  animales: {
    "mariposa-frontal": () => m("M4 -14C16 -62 58 -92 88 -78C100 -52 78 -8 8 2Z") + m("M6 4C44 0 74 18 72 46C70 72 48 88 36 78C24 64 10 36 4 14Z") + both(P("M20 -20C32 -50 58 -68 76 -62C80 -44 60 -18 22 -12Z") + C(58, -48, 8) + C(42, -32, 6) + P("M18 16C38 14 58 26 56 44C54 60 46 64 40 60C30 48 22 32 18 16Z") + C(44, 40, 7)) + ml("M3 -30C8 -52 16 -66 28 -78") + mc(29, -81, 4) + E(0, 8, 6, 32) + C(0, -28, 8) + L("M-6 0H6M-6 12H6M-5 24H5"),
    "libelula": () => both(E(48, -40, 48, 11, -14) + E(46, -12, 46, 11, 12) + L("M10 -32L90 -51M10 -20L86 -3") + L("M40 -48L44 -30M62 -54L66 -36M36 -23L40 -4M58 -18L62 1")) + S("M0 0H7C7 30 5 64 4 90L0 96") + L("M-7 14H7M-6.6 28H6.6M-6 42H6M-5.6 56H5.6M-5 70H5") + S("M0 -50C12 -50 14 -34 13 -20C12 -6 8 2 0 2") + mc(9, -62, 9) + mc(9, -62, 4) + C(0, -54, 6),
    "abeja": () => both(E(50, -28, 44, 19, -22) + E(42, 4, 34, 14, 18) + L("M14 -16C36 -24 56 -38 76 -44M14 -4C32 0 46 8 60 12")) + S("M0 -8C26 -8 32 18 28 42C24 66 10 84 0 96") + L("M-27 10H27M-30 26H30M-28 42H28M-23 58H23M-15 74H15") + S("M0 -42C18 -42 24 -28 22 -16C20 -4 10 2 0 2") + C(0, -20, 8) + S("M0 -74C16 -74 22 -62 20 -52C18 -42 10 -38 0 -38") + me(12, -58, 5, 8, -14) + ml("M7 -73C8 -84 14 -92 24 -94") + mc(26, -94, 4),
    "mariquita": () => both(L("M44 -18L66 -32L74 -24M54 12H76L82 22M44 42L62 58L58 70")) + S("M0 -62C16 -62 28 -54 32 -40H0") + ml("M9 -61C10 -76 18 -86 30 -88") + mc(33, -88, 4.4) + C(0, 18, 60) + S("M0 -42C20 -42 34 -36 42 -25C28 -16 14 -14 0 -14") + L("M0 -14V78") + mc(26, 8, 11) + mc(26, 8, 5) + mc(40, 36, 9) + mc(18, 44, 10) + mc(18, 44, 4) + mc(20, -30, 5),
    "tortuga-cenital": () => both(P("M30 -44C44 -76 72 -80 84 -66C84 -48 66 -32 46 -26Z") + P("M40 42C58 44 70 58 68 74C54 80 38 70 28 56Z") + L("M52 -46L70 -60M46 54L58 66")) + P("M-7 70L0 92L7 70Z") + S("M0 -96C16 -96 20 -82 18 -70C16 -60 10 -54 0 -54") + md(9, -80, 2.8) + E(0, 6, 56, 68) + E(0, 6, 46, 58) + P("M0 -28L20 -16V10L0 22L-20 10V-16Z") + both(L("M20 -16L38 -28M20 10L46 10")) + L("M0 -28V-52M0 22V36") + P("M0 -16L10 -10V4L0 10L-10 4V-10Z") + S("M0 36L18 48L14 58"),
    "leon-frontal": () => R(18, petal(40, 96, 17, 0.55)) + R(18, petal(36, 76, 12, 0.5), 10) + mc(38, -40, 14) + mc(38, -40, 7) + S("M0 -52C36 -52 50 -26 48 0C46 28 28 52 0 54") + both(P("M10 -12C16 -20 28 -20 34 -12C28 -6 16 -6 10 -12Z")) + md(22, -12, 4) + S("M0 6C14 4 18 8 14 16L0 24") + L("M0 24V32") + ml("M0 32C6 42 18 40 22 32") + md(26, 26, 1.6) + md(32, 22, 1.6) + ml("M6 -4C8 -16 8 -30 4 -42") + S("M0 -50L8 -38L0 -28"),
    "gato-frontal": () => m("M14 -58L64 -94C70 -72 70 -48 64 -26Z") + m("M32 -58L56 -76C58 -62 58 -50 54 -40Z") + S("M0 -62C44 -62 74 -36 74 4C74 46 42 74 0 76") + both(P("M18 -6C26 -22 46 -22 54 -6C46 6 26 6 18 -6Z")) + me(36, -7, 5, 10) + md(36, -7, 2.8) + S("M0 18C10 16 12 20 8 26L0 32") + L("M0 32V42") + ml("M0 42C6 52 20 50 24 40") + ml("M38 28L92 18M38 36L94 38M36 44L88 58") + S("M0 -62L8 -44L0 -28") + ml("M16 -58L20 -40M30 -52L32 -38") + both(L("M70 -14L56 -18M74 4L62 2")),
    "panda-frontal": () => mc(58, -58, 26) + mc(58, -58, 14) + S("M0 -74C54 -74 84 -38 84 6C84 52 46 80 0 80") + me(36, -4, 18, 24, 28) + mc(34, -6, 9) + md(33, -6, 5) + S("M0 26C14 24 18 30 12 38L0 44") + L("M0 44V52") + ml("M0 52C8 62 22 60 26 50") + mc(58, 36, 8) + at(0, -44, star(5, 12, 5.6)),
  },
  marinas: {
    "concha-vieira": () => m("M14 74L44 62L52 84L16 92Z") + S("M0 90H16L20 74C52 58 84 26 90 -8C92 -18 84 -26 78 -26C80 -42 68 -52 58 -48C56 -64 42 -72 32 -66C28 -80 14 -86 0 -80") + both(L("M4 74L10 -76M10 74L32 -64M14 74L58 -46M18 74L78 -26")) + L("M-20 74Q0 66 20 74") + L("M-50 44Q0 14 50 44M-74 14Q0 -36 74 14"),
    "dolar-arena": () => C(0, 0, 96) + C(0, 0, 86) + R(30, L("M0 -96V-86")) + R(5, petal(12, 72, 17, 0.6) + petal(20, 60, 9, 0.6) + L("M0 -20V-56")) + R(5, E(0, -66, 4.6, 11), 36) + R(5, C(0, -40, 5), 36) + C(0, 0, 12) + star(5, 9, 4),
    "timon-barco": () => R(8, P("M-4 -70H4L6 -84C6 -98 -6 -98 -6 -84Z")) + C(0, 0, 72) + C(0, 0, 54) + R(8, P("M-4 -18H4V-54H-4Z") + C(0, -36, 6)) + R(8, C(0, -63, 5), 22.5) + R(8, L("M-5 -71.8V-53.8M5 -71.8V-53.8")) + C(0, 0, 22) + star(8, 17, 8) + C(0, 0, 5),
    "cola-ballena": () => S("M0 84C24 82 50 86 78 78C66 66 40 64 26 58C14 30 12 8 16 -14C44 -18 78 -36 96 -74C64 -78 24 -68 0 -42") + ml("M10 -34C34 -46 58 -56 80 -62M12 -24C34 -30 52 -38 68 -48") + L("M0 -42V-14") + ml("M8 56C4 32 3 14 4 -4") + m("M34 62C44 40 66 44 64 58C62 66 52 64 54 57C48 54 46 62 52 68Z") + mc(30, 22, 6) + mc(44, 2, 4) + mc(28, 2, 3.4),
    "medusa-frontal": () => both(L("M44 -2C60 24 34 40 50 66C56 78 48 88 42 92M28 2C38 28 18 46 30 70C34 80 28 90 24 96") + P("M8 0C24 22 4 40 16 62C20 74 12 84 6 90C8 74 0 66 0 50V0Z")) + S("M0 -92C52 -92 78 -54 76 -8C68 4 58 4 52 -6C46 8 32 8 26 -4C20 8 6 8 0 -2") + S("M0 -78C32 -78 52 -56 56 -26Q28 -14 0 -18") + C(0, -48, 13) + C(0, -48, 6) + mc(28, -42, 8) + mc(14, -28, 3.4) + mc(64, -22, 4),
  },
};

// Trazo normal (corona y medallón) y fino (página completa, el de THIN_LINE)
const INK = 2.6, FINE = 1.5;
for (const [pack, list] of Object.entries({ animales, dinosaurios, espacio, marinas, misticas, mitologia })) Object.assign(DRAWINGS[pack], list);

/** Adornos de fondo por paquete: se imprimen pequeños, con trazo grueso y menos píxeles. */
export const EXTRAS = { naturaleza: adornos.naturaleza, infantiles: adornos.infantiles, espacio: adornos.espacio, marinas: adornos.marinas, dinosaurios: adornos.dinosaurios };
const INK_EXTRA = [7.6, 7, 6.4, 5.8, 5.2, 4.6], MAX_INK_EXTRA = 0.32; // el más grueso que no empasta el adorno
const PX = 1700, PX_EXTRA = 900;

// El contorno de un tubo es una línea ancha con otra blanca encima: su borde sigue al trazo elegido
const tubes = (body, ink) => body.replace(/(fill="none" stroke-width=")([\d.]+)("\/>(?:<path[^>]*fill="none" stroke="#fff" stroke-width=")([\d.]+)")/g, (_, a, w, c, core) => `${a}${+core + 2 * ink * 0.95}${c}`);
/** half: medio lado del lienzo; las figuras que se salen de ±106 piden uno mayor. */
const SVG = (body, ink = INK, half = 106) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-half} ${2 * half} ${2 * half}" width="1700" height="1700"><rect x="${-half}" y="${-half}" width="${2 * half}" height="${2 * half}" fill="#fff"/><g fill="#fff" stroke="#000" style="--ink:${ink};stroke-width:${ink}px" stroke-linejoin="round" stroke-linecap="round">${tubes(body, ink)}</g></svg>`;

const THEMES = { espacio: "espacio", mitologia: "mitologia", misticas: "mistico", dinosaurios: "prehistorico", animales: "naturaleza", naturaleza: "naturaleza", marinas: "oceano", infantiles: "infantil" };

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

async function main() {
  const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
  const sheet = arg("--sheet"), only = arg("--only");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1700, height: 1700 } });
  const packs = [...new Set([...Object.keys(DRAWINGS), ...Object.keys(EXTRAS)])].filter((k) => !only || k === only)
    .map((k) => [k, [...Object.entries(DRAWINGS[k] || {}).map((e) => [...e, false]), ...Object.entries(EXTRAS[k] || {}).map((e) => [...e, true])]]);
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
    const file = path.join(root, "assets", `${["naturaleza", "infantiles"].includes(pack) ? "adornos" : "figuras"}-${pack}.json`), figs = unpackFigures(fs.readFileSync(file, "utf8"));
    for (const [name, draw, extra] of list) {
      const px = extra ? PX_EXTRA : PX, inks = extra ? INK_EXTRA : [INK];
      const half = await page.evaluate((svg) => {
        document.body.innerHTML = svg; const b = document.querySelector("svg > g").getBBox();
        return Math.max(106, Math.ceil(Math.max(-b.x, -b.y, b.x + b.width, b.y + b.height) + 4));
      }, SVG(draw())), k = half / 106;
      // Dibujo con menos detalle para el sello de los anillos, si la figura lo tiene
      const ringDraw = !extra && pack === "dinosaurios" ? dinosauriosAnillo[name] : null;
      let fig, r;
      for (const ink of inks) {
        const { b64, thin, ring, w, h } = await page.evaluate(async ([svg, fine, simple, px]) => {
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
          return { b64: cut(d), thin: cut(t), ring: a && cut(a), w, h };
        }, [SVG(draw(), ink * k, half), SVG(draw(), FINE * k, half), ringDraw && SVG(ringDraw(), ink * k, half), px]);
        const gray = new Uint8Array(Buffer.from(b64, "base64"));
        fig = await withStamp({ name, use: figs.find(f => f.name === name)?.use ?? (extra ? "extra" : pack === "misticas" || pack === "dinosaurios" ? "anillos" : "figura"), source: "Mandala Studio (dibujo propio)", rightsConfirmed: true, theme: THEMES[pack], srcLong: Math.max(w, h), w, h, cls: regions(gray, w, h), href: bytesToDataUrl(await encodeGrayPng(gray, w, h)), ...(extra ? {} : { thinHref: bytesToDataUrl(await encodeGrayPng(new Uint8Array(Buffer.from(thin, "base64")), w, h)), thinV: THIN_VERSION }) });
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
