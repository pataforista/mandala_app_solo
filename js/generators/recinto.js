// js/generators/recinto.js
// Recinto cuadrado con cuatro puertas en T: el marco del yantra. Un solo dibujo para el motor
// (mandalaClassic, cuando el estilo lo pide) y para el compositor (marco «recinto» elegible),
// para que ambos sean idénticos.
import { PathBuilder } from "../core/pathBuilder.js";

/**
 * Trazos del recinto dentro de la hoja. m: distancia del borde exterior de la línea al corte
 * (ya incluye medio trazo, como en el resto de marcos). Devuelve dos trazados cerrados:
 *   outline: el cuadrado, con una puerta en T hacia dentro en el centro de cada lado
 *   inner:   el mismo contorno, RECINTO_GAP mm más adentro (sólo con includeFrames)
 */
export const RECINTO_DOOR = 5.5, RECINTO_GAP = 2.5;
export function recintoPaths(page, m, { includeFrames = true } = {}) {
  const W = page.wMm, H = page.hMm;
  // d: cuánto se mete el contorno respecto al exterior. Cuello estrecho y dintel más ancho.
  const trace = (d) => {
    const pb = new PathBuilder(), neck = 7, head = 12, sill = 2.6;
    const side = (len, put) => { // put(s, t): s a lo largo del lado, t hacia dentro
      const c = len / 2;
      const T = d > 0
        ? [[c - head - d, d], [c - head - d, RECINTO_DOOR + d], [c + head + d, RECINTO_DOOR + d], [c + head + d, d]]
        : [[c - neck, 0], [c - neck, sill], [c - head, sill], [c - head, RECINTO_DOOR], [c + head, RECINTO_DOOR], [c + head, sill], [c + neck, sill], [c + neck, 0]];
      for (const [s, t] of [[d, d], ...T]) put(s, t);
    };
    let first = true;
    const to = (x, y) => { if (first) pb.moveTo(x, y); else pb.lineTo(x, y); first = false; };
    side(W - 2 * m, (s, t) => to(m + s, m + t));
    side(H - 2 * m, (s, t) => to(W - m - t, m + s));
    side(W - 2 * m, (s, t) => to(W - m - s, H - m - t));
    side(H - 2 * m, (s, t) => to(m + t, H - m - s));
    return pb.close();
  };
  return { outline: trace(0), inner: includeFrames ? trace(RECINTO_GAP) : new PathBuilder() };
}

/** Borde de página común a los motores: redondeado (doble con includeFrames) o recinto de yantra. */
export function pageFrame(page, m, { mainW, detailW, includeFrames = true, recinto = false, stroke = "#000" }) {
  let paths;
  if (recinto) paths = recintoPaths(page, m, { includeFrames });
  else {
    const rect = (d, rc) => {
      const pb = new PathBuilder(), x0 = m + d, y0 = m + d, x1 = page.wMm - m - d, y1 = page.hMm - m - d;
      return pb.moveTo(x0 + rc, y0).lineTo(x1 - rc, y0).quadTo(x1, y0, x1, y0 + rc).lineTo(x1, y1 - rc).quadTo(x1, y1, x1 - rc, y1)
        .lineTo(x0 + rc, y1).quadTo(x0, y1, x0, y1 - rc).lineTo(x0, y0 + rc).quadTo(x0, y0, x0 + rc, y0).close();
    };
    paths = { outline: rect(0, 4), inner: includeFrames ? rect(2.5, 2.4) : new PathBuilder() };
  }
  return [paths.outline.toPath({ stroke, strokeWidthMm: mainW }), paths.inner.toPath({ stroke, strokeWidthMm: detailW })].filter(Boolean);
}
