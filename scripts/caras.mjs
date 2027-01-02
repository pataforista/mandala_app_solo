#!/usr/bin/env node
// Marca las caras de las figuras de lámina (zona 4): el relleno de la página no pone ahí mandalas al azar.
// Si la cara sale grande, lleva adornos en orden (frente y mejillas); si sale pequeña, se queda limpia.
// Ver faceOrnaments en js/generators/figureFill.js.
// (Los dibujos propios ya lo hacen solos: ver faceHulls en drawFigures.mjs.)
//
//   node scripts/caras.mjs assets/figuras-*.json
import fs from "node:fs";
import { packFigures, unpackFigures } from "../js/core/figurePack.js";

/** Elipses [cx, cy, rx, ry] en fracción del ancho y del alto de la figura. */
export const FACES = {
  // Egipto
  "camello-silla": [[.19, .18, .19, .13]], "carnero-jnum": [[.38, .34, .19, .15]], "carro-guerra": [[.87, .4, .09, .13]],
  "cobra-canasta": [[.49, .17, .22, .11]], "escorpion-desierto": [[.42, .62, .13, .1]], "faraon-nino": [[.5, .36, .24, .13]],
  "gato-esfinge-alado": [[.5, .33, .19, .13]], "isis-alada": [[.5, .4, .1, .09]], "leona-sekhmet": [[.5, .47, .25, .12]],
  "obelisco-sol": [[.5, .2, .28, .09]], "pez-nilo": [[.2, .5, .16, .17]], "rana-loto-nilo": [[.46, .17, .15, .14]],
  "sobek-cocodrilo": [[.37, .44, .22, .12]], "zorro-fenec": [[.44, .45, .25, .12]],
  // Colombia
  "arepa-queso": [[.55, .5, .2, .12]], "capibara-flor": [[.75, .29, .2, .15]], "colibri-heliconia": [[.47, .36, .09, .09]],
  "danta-tierna": [[.8, .42, .17, .2]], "delfin-rosado": [[.22, .34, .18, .16]], "guacamaya-vuelo": [[.33, .36, .13, .14]],
  "mango-papaya": [[.32, .4, .12, .1], [.62, .49, .1, .1]], "marimonda-carnaval": [[.5, .52, .3, .2]], "mariposa-morfo": [[.5, .35, .06, .06]],
  "mono-titi": [[.65, .27, .14, .13]], "perezoso-rama": [[.26, .58, .16, .15]], "rana-precolombina": [[.5, .28, .3, .13]],
  "tortuga-caribe": [[.77, .33, .15, .16]], "tucan-rama": [[.54, .14, .08, .08]],
  // México
  "ajolote-corona": [[.5, .49, .27, .12]], "buho-alebrije": [[.46, .28, .19, .13]], "conchas-pan": [[.35, .55, .17, .1]],
  "coyote-luna": [[.3, .31, .18, .12], [.79, .13, .08, .1]], "iguana-tronco": [[.2, .28, .17, .14]], "quetzal-rama": [[.35, .17, .14, .11]],
  "armadillo-mexicano": [[.82, .42, .17, .14]], "bailarina-folclorica": [[.5, .17, .1, .1]], "cacomixtle": [[.42, .34, .25, .15]],
  "gallina-talavera": [[.79, .2, .12, .13]], "tortuga-marina-mexicana": [[.5, .11, .1, .12]],
  // Japón
  "escarabajo-kabuto": [[.29, .56, .17, .12]], "farol-kitsune": [[.47, .5, .33, .12]], "kappa-pepino": [[.56, .37, .28, .13]],
  "koinobori": [[.33, .42, .14, .09], [.28, .74, .14, .09]], "panda-rojo-bambu": [[.46, .38, .24, .13]], "rana-estanque": [[.46, .52, .16, .1]],
  "sushi-tabla": [[.43, .32, .11, .09], [.24, .47, .12, .09]], "tanuki-sombrero": [[.46, .49, .28, .13]], "buho-pino": [[.52, .26, .19, .14]],
  "ciervo-sika": [[.34, .39, .17, .15]], "pez-globo": [[.35, .41, .24, .17]], "taiyaki-plato": [[.19, .43, .17, .2]],
  // Cottagecore
  "gallina-panuelo": [[.75, .25, .14, .11]], "pato-sombrero": [[.7, .26, .19, .09]], "conejo-delantal": [[.55, .4, .3, .13]],
  "rana-hongo": [[.36, .52, .2, .11]], "caracol-casita": [[.87, .62, .09, .09]], "raton-taza": [[.42, .36, .23, .13]],
  "erizo-canasta": [[.82, .68, .17, .13]], "gato-ventana": [[.49, .45, .18, .1]], "buzon-pajaro": [[.58, .08, .06, .05]],
  "ardilla-bellota": [[.73, .3, .16, .12]], "oveja-corona": [[.2, .34, .14, .15]], "patito-taza": [[.37, .2, .22, .14]], "zorro-bufanda": [[.5, .35, .24, .11]],
  // Insectos
  "abejorro-trebol": [[.41, .34, .09, .12]], "caracol-adornado": [[.9, .3, .09, .11]], "escarabajo-rinoceronte": [[.17, .52, .11, .12]],
  "hormiga-hoja": [[.77, .55, .1, .11]], "luciernaga-brillo": [[.57, .27, .07, .08]], "mantis-flores": [[.23, .24, .1, .12]],
  "mariposa-perfil": [[.69, .5, .06, .07]], "oruga-hoja": [[.14, .24, .1, .13]], "saltamontes-flores": [[.79, .38, .08, .13]],
  // Gótico
  "craneo-cuernos": [[.6, .58, .24, .25]], "polilla-calavera": [[.5, .45, .08, .15]], "cuervo-vela": [[.5, .12, .12, .08]], "buho-libro": [[.55, .23, .24, .12]],
  "frasco-serpiente": [[.5, .46, .12, .05]], "uroboros": [[.35, .08, .13, .08]], "gargola": [[.5, .27, .14, .13]], "candelabro-craneo": [[.5, .72, .14, .1]],
  "murcielago-luna": [[.5, .38, .09, .08]], "cabra-pedestal": [[.5, .3, .2, .13]], "craneo-cuervo": [[.45, .42, .2, .14]], "mascara-cuernos": [[.5, .5, .22, .2]], "frasco-arana": [[.47, .13, .1, .06]],
};

/** ¿Cae (x, y), en píxeles de una figura w×h, dentro de alguna cara? */
export const inFace = (faces, x, y, w, h) => !!faces?.some(([cx, cy, rx, ry]) => ((x / w - cx) / rx) ** 2 + ((y / h - cy) / ry) ** 2 <= 1);

if (import.meta.url === `file://${process.argv[1]}`) for (const file of process.argv.slice(2)) {
  const figs = unpackFigures(fs.readFileSync(file, "utf8"));
  let n = 0;
  for (const f of figs) {
    if (!FACES[f.name] || !/Gemini/.test(f.source)) continue;
    let m = 0;
    for (let i = 0; i < f.cls.length; i++) if ((f.cls[i] === 1 || f.cls[i] === 3) && inFace(FACES[f.name], i % f.w, (i / f.w) | 0, f.w, f.h)) { f.cls[i] = 4; m++; }
    if (m) n++;
  }
  if (n) fs.writeFileSync(file, JSON.stringify(packFigures(figs)));
  console.log(file, "caras marcadas:", n);
}
