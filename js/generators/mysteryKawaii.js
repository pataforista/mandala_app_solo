// js/generators/mysteryKawaii.js
// Siluetas kawaii originales del mandala misterioso, hechas con formas simples en [-1,1]² (y hacia arriba).
// Regla de dibujo: masa oscura grande, cabeza generosa y la cara recortada en blanco. La rejilla
// borra los detalles de menos de ~0,2 de ancho: ojos y bocas deben superar ese tamaño.

export const ell = (cx, cy, a, b = a, rot = 0) => {
  const c = Math.cos(rot), s = Math.sin(rot);
  return (x, y) => { const X = (x - cx) * c + (y - cy) * s, Y = -(x - cx) * s + (y - cy) * c; return (X / a) ** 2 + (Y / b) ** 2 <= 1; };
};
export const poly = (...p) => (x, y) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i], [c, d] = p[j];
    if ((b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a) r = !r;
  }
  return r;
};
export const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
export const any = (...f) => (x, y) => f.some((g) => g(x, y));
export const cut = (base, ...holes) => (x, y) => base(x, y) && !holes.some((g) => g(x, y));
export const both = (f) => (x, y) => f(x, y) || f(-x, y); // simetría izquierda-derecha
export const star = (cx, cy, R, n = 5, k = 0.5) => poly(...Array.from({ length: 2 * n }, (_, i) => {
  const r = i % 2 ? R * k : R, a = Math.PI / 2 + (i * Math.PI) / n;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));

// Cara kawaii: dos ojos grandes y un hocico pequeño
export const eyes = (y, dx = 0.34, a = 0.17, b = 0.21) => both(ell(dx, y, a, b));
export const nose = (y, w = 0.15) => poly([-w, y], [w, y], [0, y - 1.1 * w]);
export const face = (y) => any(eyes(y), nose(y - 0.3));

const catEars = both(poly([0.3, 0.45], [0.86, 1.05], [0.94, 0.05]));
const catHead = any(ell(0, -0.1, 0.96, 0.78), catEars);

export const KAWAII_SHAPES = {
  // ---------- Animales ----------
  gato: { name: "gato", test: cut(catHead, face(0.02)) },
  gatito: {
    name: "gatito sentado",
    test: any(
      cut(any(ell(0, 0.38, 0.68, 0.54), both(poly([0.2, 0.8], [0.64, 1.15], [0.68, 0.4]))), eyes(0.38, 0.28, 0.17, 0.2)),
      cut(ell(0, -0.55, 0.5, 0.6), ell(0, -0.55, 0.22, 0.36)),
      cut(ell(0.55, -0.62, 0.45, 0.42), ell(0.52, -0.48, 0.27, 0.28), box(-2, -2, 0.4, 2)),
    ),
  },
  perro: {
    name: "perrito",
    // Orejas caídas separadas de la cabeza por una franja blanca
    test: any(cut(ell(0, -0.05, 0.62, 0.76), eyes(0.15, 0.26, 0.15, 0.18), ell(0, -0.38, 0.27, 0.2)),
      cut(both(ell(0.83, 0.02, 0.28, 0.72, 0.22)), ell(0, -0.05, 0.78, 0.92))),
  },
  conejo: { name: "conejo", test: cut(any(ell(0, -0.35, 0.74, 0.62), both(ell(0.34, 0.6, 0.2, 0.55))), face(-0.24)) },
  oso: { name: "osito", test: cut(any(ell(0, -0.1, 0.82, 0.76), both(ell(0.66, 0.66, 0.34))), eyes(0.08), ell(0, -0.42, 0.3, 0.22)) },
  panda: {
    name: "panda",
    // Antifaz: dos anillos blancos con la pupila dentro
    test: cut(any(ell(0, -0.1, 0.86, 0.78), both(ell(0.68, 0.66, 0.34))),
      cut(both(ell(0.38, 0.02, 0.3, 0.36, 0.5)), eyes(0.02, 0.34, 0.11, 0.13)), nose(-0.42, 0.18)),
  },
  koala: { name: "koala", test: cut(any(ell(0, -0.15, 0.66, 0.68), cut(both(ell(0.72, 0.4, 0.45)), both(ell(0.78, 0.45, 0.2)))), eyes(0.04, 0.3, 0.13, 0.15), ell(0, -0.3, 0.17, 0.27)) },
  zorro: {
    name: "zorro",
    test: cut(poly([-1.0, 1.05], [-0.36, 0.56], [0.36, 0.56], [1.0, 1.05], [0.98, -0.02], [0, -1.0], [-0.98, -0.02]),
      eyes(0.14, 0.36, 0.17, 0.19), both(poly([0.2, -0.3], [0.9, -0.05], [0.36, -0.66]))),
  },
  raton: { name: "ratón", test: cut(any(ell(0, -0.3, 0.58, 0.6), both(ell(0.62, 0.46, 0.46))), both(ell(0.66, 0.5, 0.2)), face(-0.18)) },
  leon: {
    name: "león",
    test: cut(any(star(0, 0.02, 1.06, 12, 0.78), both(ell(0.62, 0.68, 0.24))),
      eyes(0.14, 0.26, 0.13, 0.16), poly([-0.18, -0.08], [0.18, -0.08], [0, -0.28]), cut(ell(0, -0.36, 0.28, 0.16), box(-2, -0.38, 2, 2))),
  },
  elefante: {
    name: "elefante",
    test: cut(any(ell(0, 0.1, 0.55, 0.62), both(ell(0.68, 0.18, 0.42, 0.55)), box(-0.17, -0.95, 0.17, -0.2), box(-0.17, -0.95, 0.46, -0.7)),
      eyes(0.2, 0.25, 0.12, 0.15)),
  },
  rana: { name: "ranita", test: cut(any(ell(0, -0.25, 0.95, 0.62), both(ell(0.48, 0.42, 0.36))), both(ell(0.48, 0.44, 0.19)), cut(ell(0, -0.2, 0.55, 0.36), box(-2, -0.32, 2, 2))) },
  pollito: {
    name: "pollito",
    test: cut(any(ell(0, -0.05, 0.75, 0.8), both(ell(0.76, -0.2, 0.24, 0.36, -0.6)), ell(0, 0.82, 0.12, 0.25), both(box(0.16, -1.02, 0.42, -0.7))),
      eyes(0.2, 0.32), poly([-0.26, -0.14], [0, 0.04], [0.26, -0.14], [0, -0.34])),
  },
  pinguino: { name: "pingüino", test: cut(any(ell(0, 0, 0.66, 0.98), both(ell(0.72, -0.15, 0.18, 0.45, 0.45))), ell(0, -0.34, 0.4, 0.5), eyes(0.42, 0.25, 0.15, 0.17)) },
  ballena: {
    name: "ballena",
    test: cut(any(ell(-0.2, -0.3, 0.82, 0.62), poly([0.35, -0.2], [0.68, 0.4], [1.08, 0.2], [1.02, 0.75], [0.75, 0.55], [0.48, 0.78], [0.38, 0.2]),
      box(-0.42, 0.25, -0.24, 0.72), both((x, y) => ell(-0.05, 0.82, 0.3, 0.17)(x + 0.33, y))),
      ell(-0.55, -0.2, 0.16, 0.19)),
  },

  // ---------- Naturaleza ----------
  cactus: {
    name: "cactus",
    test: cut(any(box(-0.42, -0.45, 0.42, 0.62), ell(0, 0.62, 0.42, 0.4), box(-0.95, -0.05, -0.4, 0.22), box(-0.95, 0.1, -0.65, 0.62), ell(-0.8, 0.62, 0.15),
      box(0.4, -0.25, 0.95, 0.02), box(0.65, -0.1, 0.95, 0.42), ell(0.8, 0.42, 0.15), poly([-0.65, -0.55], [0.65, -0.55], [0.48, -1.05], [-0.48, -1.05])),
      eyes(0.3, 0.19, 0.12, 0.17), box(-0.8, -0.58, 0.8, -0.44)),
  },
  girasol: {
    name: "girasol",
    test: any(cut(star(0, 0.3, 0.74, 10, 0.52), ell(0, 0.3, 0.26)),
      box(-0.09, -1.02, 0.09, -0.25), ell(-0.42, -0.68, 0.36, 0.17, -0.45), ell(0.42, -0.68, 0.36, 0.17, 0.45)),
  },
  seta: {
    name: "hongo",
    test: any(cut(ell(0, 0.08, 1.02, 0.9), box(-2, -2, 2, 0.08), ell(-0.5, 0.45, 0.2), ell(0.5, 0.45, 0.2), ell(0, 0.72, 0.17)),
      cut(any(box(-0.55, -0.72, 0.55, -0.08), ell(0, -0.7, 0.55, 0.28)), eyes(-0.44, 0.24, 0.13, 0.18))),
  },
  maceta: {
    name: "brote en maceta",
    test: any(cut(poly([-0.62, -0.08], [0.62, -0.08], [0.45, -0.98], [-0.45, -0.98]), eyes(-0.45, 0.24, 0.12, 0.15)),
      box(-0.7, -0.08, 0.7, 0.1), box(-0.09, 0.1, 0.09, 0.55), both(ell(0.42, 0.62, 0.45, 0.24, 0.45))),
  },
  caracol: {
    name: "caracol",
    test: any(cut(ell(0.22, 0.05, 0.75), ell(0.22, 0.05, 0.34)), ell(0.22, 0.05, 0.13), box(-0.95, -0.95, 0.95, -0.62),
      cut(ell(-0.72, -0.28, 0.34, 0.55), ell(-0.74, -0.14, 0.13, 0.15)), ell(-0.95, 0.55, 0.15), box(-0.9, 0.1, -0.74, 0.55)),
  },
  abeja: {
    name: "abeja",
    // Abejita kawaii de frente: cuerpo gordito, dos alas redondas arriba a los lados, antenitas y ojos grandes
    test: cut(any(
      ell(0, -0.14, 0.56, 0.66),
      both(ell(0.76, 0.16, 0.36, 0.24, 0.25)),
      both(ell(0.28, 0.78, 0.14, 0.14)),
      both(poly([0.14, 0.44], [0.24, 0.74], [0.34, 0.7], [0.24, 0.4])),
    ), eyes(0.14, 0.22, 0.13, 0.15), box(-0.52, -0.44, 0.52, -0.28)),
  },
  catarina: {
    name: "catarina",
    test: cut(any(ell(0, -0.15, 0.82, 0.78), ell(0, 0.66, 0.42, 0.3), both(ell(0.42, 0.98, 0.13))),
      box(-0.07, -2, 0.07, 0.4), both(ell(0.42, 0.08, 0.19)), both(ell(0.36, -0.48, 0.17)), box(-0.8, 0.4, 0.8, 0.5)),
  },

  // ---------- Cielo y clima ----------
  nube: { name: "nube", test: cut(any(ell(-0.55, -0.15, 0.45), ell(0.55, -0.15, 0.45), ell(-0.05, 0.2, 0.62, 0.58), box(-0.55, -0.6, 0.55, 0)), face(0.08)) },
  lluvia: {
    name: "nube con lluvia",
    test: any(cut(any(ell(-0.45, 0.3, 0.48, 0.4), ell(0.45, 0.3, 0.48, 0.4), ell(0, 0.55, 0.52, 0.48)), eyes(0.38, 0.28, 0.14, 0.15)),
      ell(-0.55, -0.45, 0.16, 0.27), ell(0, -0.65, 0.16, 0.27), ell(0.55, -0.45, 0.16, 0.27)),
  },
  arcoiris: {
    name: "arcoíris",
    test: any(cut(ell(0, -0.35, 1.05), box(-2, -2, 2, -0.35), cut(ell(0, -0.35, 0.8), ell(0, -0.35, 0.55)), ell(0, -0.35, 0.3)),
      both(ell(0.75, -0.45, 0.35, 0.25))),
  },
  lunacara: { name: "luna dormida", test: cut(ell(-0.08, 0, 0.98), ell(0.62, 0.22, 0.72), ell(-0.48, 0.15, 0.24, 0.11), ell(-0.2, -0.45, 0.22, 0.12)) },
  estrellita: { name: "estrella feliz", test: cut(star(0, -0.05, 1.12, 5, 0.55), eyes(0.04, 0.22, 0.12, 0.17), ell(0, -0.32, 0.14, 0.1)) },

  // ---------- Tarot místico ----------
  gatomago: {
    name: "gato mago",
    test: any(cut(any(ell(0, -0.35, 0.72, 0.58), both(poly([0.3, 0], [0.82, 0.3], [0.7, -0.35]))), eyes(-0.3, 0.3), nose(-0.6, 0.12)),
      cut(poly([-0.48, 0.3], [0.05, 1.12], [0.48, 0.3]), star(0, 0.55, 0.2)), box(-0.85, 0.2, 0.85, 0.36)),
  },
  solmistico: { name: "el sol", test: cut(star(0, 0, 1.12, 8, 0.6), cut(ell(0, 0, 0.55), eyes(0.1, 0.24, 0.13, 0.15), ell(0, -0.24, 0.2, 0.09))) },
  lunaestrella: { name: "luna y estrella", test: any(cut(ell(-0.15, 0, 0.98), ell(0.32, 0.2, 0.8)), star(0.48, 0.15, 0.52, 5, 0.52)) },
  bola: {
    name: "bola de cristal",
    test: any(cut(ell(0, 0.18, 0.76), star(-0.18, 0.34, 0.34, 4, 0.4), ell(0.32, -0.05, 0.14)),
      poly([-0.5, -0.66], [0.5, -0.66], [0.78, -1.0], [-0.78, -1.0])),
  },
  sombrero: {
    name: "sombrero de bruja",
    test: any(cut(poly([-0.55, -0.45], [-0.15, 0.55], [0.55, 1.0], [0.3, 0.45], [0.55, -0.45]), box(-0.8, -0.32, 0.8, -0.14), star(0, 0.2, 0.26)), ell(0, -0.55, 1.05, 0.2)),
  },
  calaverita: {
    name: "calaverita",
    test: cut(any(ell(0, 0.18, 0.82, 0.76), box(-0.45, -0.9, 0.45, -0.3)), both(ell(0.34, 0.08, 0.23, 0.26)), nose(-0.26, 0.13),
      box(-0.22, -0.95, -0.1, -0.62), box(0.1, -0.95, 0.22, -0.62)),
  },
  copa: {
    name: "copa",
    test: any(cut(any(cut(ell(0, 0.55, 0.72, 0.85), box(-2, 0.55, 2, 2)), box(-0.72, 0.55, 0.72, 0.7)), star(0, 0.18, 0.3)),
      box(-0.12, -0.75, 0.12, -0.2), ell(0, -0.82, 0.55, 0.18)),
  },
  reloj: {
    name: "reloj de arena",
    test: any(box(-0.75, 0.78, 0.75, 1.0), box(-0.75, -1.0, 0.75, -0.78),
      cut(poly([-0.6, 0.8], [0.6, 0.8], [0.12, 0], [0.6, -0.8], [-0.6, -0.8], [-0.12, 0]), poly([-0.3, 0.62], [0.3, 0.62], [0, 0.18]))),
  },
  llave: {
    name: "llave",
    test: any(cut(ell(0, 0.52, 0.5), ell(0, 0.52, 0.23)), box(-0.13, -0.95, 0.13, 0.1), box(0, -0.95, 0.52, -0.72), box(0, -0.5, 0.42, -0.28)),
  },
  vela: {
    name: "vela",
    test: any(cut(ell(0, 0.66, 0.26, 0.4), ell(0, 0.56, 0.1, 0.18)), cut(box(-0.4, -0.72, 0.4, 0.16), eyes(-0.2, 0.18, 0.11, 0.14)),
      ell(0, -0.8, 0.8, 0.2)),
  },
  ojo: {
    name: "ojo místico",
    test: any((x, y) => Math.abs(x) <= 1.05 && Math.abs(y) <= 0.62 * (1 - (x / 1.05) ** 2) && !ell(0, 0, 0.42)(x, y), ell(0, 0, 0.2),
      box(-0.09, 0.7, 0.09, 1.05), both(ell(0.55, 0.74, 0.09, 0.22, -0.55))),
  },

  // ---------- Monstruitos ----------
  fantasma: {
    name: "fantasmita",
    test: cut((x, y) => ell(0, 0.25, 0.7, 0.72)(x, y) || (Math.abs(x) <= 0.7 && y <= 0.25 && y > -0.7 - 0.22 * Math.abs(Math.cos(x * 6.7))),
      eyes(0.3, 0.28, 0.16, 0.22), ell(0, -0.18, 0.17)),
  },
  monstruo: {
    name: "monstruo de un ojo",
    test: any(cut(any(ell(0, -0.08, 0.82, 0.76), both(ell(0.58, 0.72, 0.14, 0.38, -0.6)), both(box(0.22, -1.05, 0.5, -0.6))),
      ell(0, 0.14, 0.36), box(-0.46, -0.52, 0.46, -0.32)), ell(0, 0.14, 0.17)),
  },
  alien: {
    name: "marcianito",
    test: cut(any(ell(0, 0.05, 0.62, 0.55), box(-0.4, -0.85, 0.4, -0.3), both(box(0.14, -1.05, 0.38, -0.8)),
      both(ell(0.52, -0.55, 0.3, 0.12, -0.6)), both(ell(0.5, 0.82, 0.17)), both(poly([0.14, 0.45], [0.42, 0.82], [0.56, 0.74], [0.3, 0.4]))),
      eyes(0.12, 0.27, 0.19, 0.19), box(-0.2, -0.34, 0.2, -0.2)),
  },
  pulpo: {
    name: "pulpito",
    test: cut(any(ell(0, 0.28, 0.72, 0.68), box(-0.72, -0.25, 0.72, 0.28), ...[-0.72, -0.24, 0.24, 0.72].map((x) => ell(x, -0.55, 0.19, 0.38))),
      face(0.3)),
  },

  // ---------- Redibujos kawaii de siluetas que no se reconocían ----------
  buho: {
    name: "búho",
    test: cut(any(ell(0, -0.08, 0.8, 0.9), both(poly([0.2, 0.6], [0.78, 1.08], [0.78, 0.3]))), cut(eyes(0.22, 0.35, 0.3, 0.3), eyes(0.22, 0.35, 0.13, 0.13)),
      poly([-0.15, -0.08], [0.15, -0.08], [0, -0.34]), ell(0, -0.64, 0.36, 0.22)),
  },
  caballo: {
    name: "caballito",
    // Carita kawaii de caballito: hocico ovalado con dos fositas, ojitos, orejas puntiagudas y copete
    test: cut(any(
      ell(0, 0.08, 0.56, 0.56),
      ell(0, -0.48, 0.46, 0.38),
      both(poly([0.22, 0.48], [0.56, 1.02], [0.64, 0.34])),
      ell(0, 0.66, 0.24, 0.22),
    ), eyes(0.18, 0.24, 0.12, 0.15), both(ell(0.16, -0.54, 0.09, 0.1))),
  },
  ciervo: {
    name: "ciervo",
    // Carita kawaii de ciervo: cara tierna, orejas a los lados y astas grandes en Y arriba
    test: cut(any(
      ell(0, -0.26, 0.54, 0.58),
      both(ell(0.68, 0.02, 0.32, 0.16, 0.3)),
      both(poly([0.16, 0.22], [0.46, 0.96], [0.62, 0.88], [0.32, 0.18])),
      both(poly([0.36, 0.58], [0.84, 0.78], [0.88, 0.62], [0.42, 0.44])),
      both(poly([0.32, 0.68], [0.16, 1.02], [0.32, 1.04], [0.46, 0.72])),
    ), eyes(-0.14, 0.22, 0.12, 0.15), ell(0, -0.54, 0.14, 0.11)),
  },
  llama: {
    name: "llama",
    // Carita kawaii de llama: cabeza esponjosa y dos orejas muy altas y redondeadas
    test: cut(any(
      ell(0, -0.26, 0.62, 0.54),
      ell(0, 0.08, 0.54, 0.34),
      both(ell(0.28, 0.64, 0.19, 0.46, -0.1)),
      box(-0.26, -0.96, 0.26, -0.58),
    ), eyes(-0.14, 0.24, 0.12, 0.15), ell(0, -0.44, 0.15, 0.11)),
  },
  camello: {
    name: "camello",
    // Camello tierno con dos jorobas grandes y redondas, cuello curvo y cuerpo robusto
    test: cut(any(
      ell(0.08, -0.24, 0.72, 0.34),
      ell(-0.22, 0.28, 0.24, 0.44),
      ell(0.42, 0.26, 0.24, 0.44),
      poly([-0.54, -0.22], [-0.84, 0.12], [-0.74, 0.64], [-0.46, 0.56], [-0.56, 0.14], [-0.34, -0.06]),
      ell(-0.74, 0.66, 0.28, 0.2),
      box(-0.48, -0.88, -0.24, -0.34),
      box(0.34, -0.88, 0.58, -0.34),
    ), ell(-0.78, 0.7, 0.08, 0.08)),
  },
  cocodrilo: {
    name: "cocodrilo",
    // Carita kawaii de cocodrilo de frente: dos ojos saltones arriba, hocico ancho y sonrisa
    test: cut(any(
      ell(0, -0.16, 0.92, 0.56),
      both(ell(0.42, 0.44, 0.28, 0.3)),
    ), both(ell(0.42, 0.46, 0.13, 0.15)), both(ell(0.34, -0.02, 0.1, 0.09)),
      cut(ell(0, -0.36, 0.62, 0.24), box(-2, -0.32, 2, 2))),
  },
  jirafa: {
    name: "jirafa",
    test: cut(any(ell(0, 0.05, 0.52, 0.62), ell(0, -0.6, 0.56, 0.4), both(box(0.16, 0.5, 0.34, 1.05)), both(ell(0.25, 1.02, 0.17)),
      both(ell(0.72, 0.42, 0.36, 0.17, 0.4))), eyes(0.14, 0.24, 0.13, 0.17), both(ell(0.22, -0.55, 0.12, 0.12))),
  },
  pino: {
    name: "pino",
    test: cut(any(poly([0, 1.08], [0.52, 0.4], [-0.52, 0.4]), poly([0, 0.75], [0.75, -0.1], [-0.75, -0.1]),
      poly([0, 0.35], [1.0, -0.68], [-1.0, -0.68]), box(-0.2, -1.02, 0.2, -0.6)), eyes(-0.3, 0.27, 0.13, 0.16)),
  },
  casa: {
    name: "casita",
    test: any(cut(poly([-1.05, 0.15], [0, 1.08], [1.05, 0.15]), ell(0, 0.52, 0.2)),
      cut(box(-0.75, -0.95, 0.75, 0.02), box(-0.2, -0.95, 0.2, -0.36), both(box(0.34, -0.45, 0.6, -0.16)))),
  },
  sandia: {
    name: "sandía",
    // Media luna con la corteza separada por una franja blanca
    test: any(cut(ell(0, 0.45, 0.82), box(-2, 0.45, 2, 2), eyes(0.14, 0.32, 0.13, 0.16)),
      cut(ell(0, 0.45, 1.12), ell(0, 0.45, 0.94), box(-2, 0.45, 2, 2))),
  },
  ovni: {
    name: "ovni",
    test: any(cut(ell(0, 0.25, 0.5, 0.6), box(-2, -2, 2, 0.2), eyes(0.48, 0.2, 0.11, 0.14)),
      cut(ell(0, -0.08, 1.1, 0.36), ...[-0.62, 0, 0.62].map((x) => ell(x, -0.1, 0.14))),
      both(poly([0.22, -0.4], [0.42, -0.4], [0.75, -1.0], [0.55, -1.0]))),
  },
  montana: {
    name: "sol y montaña",
    test: any(cut(poly([-1.05, -0.8], [-0.3, 0.5], [0.05, -0.05], [0.4, 0.3], [1.05, -0.8]), poly([-0.53, 0.1], [-0.3, 0.5], [-0.07, 0.12], [-0.3, 0.2])),
      ell(0.5, 0.72, 0.28)),
  },
  avion: {
    name: "avión",
    test: any(ell(0, 0.05, 0.2, 1.02), poly([-0.1, 0.4], [-1.1, -0.2], [-1.1, -0.42], [0, -0.12], [1.1, -0.42], [1.1, -0.2], [0.1, 0.4]),
      poly([-0.08, -0.55], [-0.52, -0.95], [0.52, -0.95], [0.08, -0.55])),
  },
  colibri: {
    name: "colibrí",
    test: cut(any(ell(-0.05, -0.15, 0.42, 0.55, -0.6), ell(0.3, 0.35, 0.36), poly([0.55, 0.45], [1.12, 0.62], [0.58, 0.24]),
      poly([-0.15, 0.05], [-0.85, 1.0], [-0.02, 0.55]), poly([-0.3, -0.45], [-0.95, -0.95], [-0.55, -0.2])), ell(0.33, 0.4, 0.12)),
  },
};
