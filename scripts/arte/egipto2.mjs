// scripts/arte/egipto2.mjs
// Egipto antiguo, segunda tanda: más dioses, fauna del desierto y del Nilo, música y arquitectura.
import { both, L, C, E, D, R, at, petal } from "./trazos.mjs";
import { seq, plain, blend, tube, det, eyes, cheeks, grin, fan } from "./garabato.mjs";

export const egipto2 = {
  "disco-alado": () => both(seq(78, 128, plain ? 5 : 7).map((t, i, l) => at(14, -8, petal(6, 88 - i * (plain ? 7 : 5), plain ? 15 : 11, 0.82) + det(L(`M0 ${-60 + i * 4}V${-74 + i * 5}`)), 1, t)).join("") + seq(80, 130, plain ? 3 : 5).map((t, i) => at(14, -8, petal(6, 54 - i * 2, 11, 0.76), 1, t)).join("")) + C(0, -4, 34) + C(0, -4, 25) + R(1, at(0, -4, eyes(8.5, -3, 4) + grin(5, 7) + cheeks(15, 5, 3.6))) + fan(0, 20, [[132, 46], [228, 46], [156, 54], [204, 54], [180, 60]], 11) + both(at(0, -38, petal(0, 24, 7), 1, 24)) + at(0, -38, petal(0, 30, 8)),
};
