// scripts/arte/mexico2.mjs
// México, segunda tanda: fauna del monte, mesa, talavera y fiesta.
import { both, P, L, C, E, R, at, petal, flower } from "./trazos.mjs";
import { plain, det, O, eyes, cheeks, smile, grin, sit, antler } from "./garabato.mjs";

const leafy = (x, y, l, w, t) => at(x, y, petal(0, l, w, 0.5) + L(`M0 ${-l * 0.14}V${-l * 0.72}`), 1, t);

export const mexico2 = {
  "venado-flores": () => sit({ arms: "paws", behind: at(34, 62, petal(-4, 26, 10), 1, 62), ears: antler(18, -62, 0.78) + antler(-18, -62, 0.78, -1) + both(at(30, -46, petal(-6, 34, 11, 0.5) + det(petal(2, 24, 6)), 1, 82)), hw: 32, hh: 32, hy: -36, bw: 27, fluff: E(0, -14, 21, 17), muzzle: null, face: O(0, -11, 6.4, 4.6) + smile(-5, 7) + cheeks(20, -20, 4.6), ex: 16, er: 5.6, front: flower(0, -62, 14, 7) + both(flower(18, -60, 10, 6)), chest: P("M-20 6Q0 18 20 6L14 26L0 36L-14 26Z") + det(C(0, 20, 5)) + det(both(C(34, 58, 4) + C(42, 68, 3.6) + C(30, 72, 3.4))) }),
  "ojo-huichol": () => { const q = (r) => P(`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`), rs = plain ? [72, 48, 24] : [74, 62, 50, 38, 26]; return P("M-3.500 -98H3.500V98H-3.500Z") + P("M-98 -3.500H98V3.500H-98Z") + rs.map(q).join("") + L("M0 -74V-16M0 16V74M-74 0H-16M16 0H74") + q(15) + C(0, 0, 6) + R(4, at(0, -84, C(0, 0, 9) + det(C(0, 0, 4)))) + R(4, at(0, -60, C(0, 0, 11) + [-22, 0, 22].map((t) => at(0, -8, petal(0, 24, 6, 0.8), 1, t)).join("") + C(0, -4, 6)), 45); },
  "molcajete": () => at(26, -48, P("M-9 30C-12 0 -12 -30 -8 -40Q0 -50 8 -40C12 -30 12 0 9 30Z") + det(L("M-4 -32Q0 -36 4 -32")), 1, 28) + leafy(-44, -24, 44, 14, -20) + leafy(-30, -24, 46, 13, 6) + P("M-19 -24C-22 -52 16 -52 13 -24Z") + P("M-3 -45Q-14 -56 -3 -60Q8 -56 -3 -45Z") + both(P("M34 44L44 88Q50 96 60 92L62 30Z")) + P("M-86 -24H86C86 24 54 58 0 58C-54 58 -86 24 -86 -24Z") + P("M-12 54L-9 90Q0 98 9 90L12 54Z") + P("M-90 -32H90V-18H-90Z") + eyes(24, 8, 6) + grin(20, 11) + cheeks(42, 20, 5.4) + det([[-64, -4], [64, -4], [-56, 24], [56, 24], [0, -6], [-20, 42], [20, 42], [0, 48]].map((a) => C(...a, 3)).join("")),
};
