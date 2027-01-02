// js/generators/motifs.js
// Motivos pequeños de cada tema, como datos. Coordenadas locales (u, v) ∈ [-1, 1], v hacia abajo.
//   main:   contorno (siempre). detail: líneas interiores, sólo si hay sitio.
//   min:    radio (mm) por debajo del cual sus celdas no se podrían colorear; entonces sale `alt`.
// Trazado: M L Q C Z absolutos como en SVG y «O u v k» = círculo de radio k. Un tramo que empieza
// por & se dibuja también reflejado (u → −u).
export const MOTIFS = {
  // --- Boho ---
  atrapasuenos: { min: 7, alt: "feather", main: ["O 0 -0.38 0.58", "O 0 -0.38 0.2", "M 0 0.2 C -0.2 0.42 -0.2 0.72 0 0.98 C 0.2 0.72 0.2 0.42 0 0.2 Z", "&M 0.36 0.08 C 0.28 0.35 0.36 0.6 0.56 0.76 C 0.68 0.5 0.6 0.22 0.36 0.08 Z"], detail: ["M 0 -0.58 L 0 -0.96", "M 0 -0.18 L 0 0.2", "&M 0.2 -0.38 L 0.58 -0.38"] },
  arcoiris: { min: 5.5, alt: "cloud", main: ["M -0.95 0.7 L -0.95 0.1 C -0.95 -1.1 0.95 -1.1 0.95 0.1 L 0.95 0.7 L 0.6 0.7 L 0.6 0.12 C 0.6 -0.62 -0.6 -0.62 -0.6 0.12 L -0.6 0.7 Z", "M -0.6 0.7 L -0.25 0.7 L -0.25 0.16 C -0.25 -0.18 0.25 -0.18 0.25 0.16 L 0.25 0.7 L 0.6 0.7"] },
  cactus: { min: 6, alt: "drop", main: ["M -0.5 0.4 L 0.5 0.4 L 0.36 0.96 L -0.36 0.96 Z", "M -0.24 0.4 L -0.24 -0.66 C -0.24 -1.02 0.24 -1.02 0.24 -0.66 L 0.24 0.4", "M -0.24 0.08 C -0.72 0.1 -0.8 -0.1 -0.78 -0.42 C -0.76 -0.58 -0.52 -0.58 -0.5 -0.42 C -0.5 -0.24 -0.44 -0.22 -0.24 -0.22", "M 0.24 -0.1 C 0.7 -0.08 0.8 -0.26 0.78 -0.56 C 0.76 -0.72 0.52 -0.72 0.5 -0.56 C 0.5 -0.4 0.44 -0.38 0.24 -0.38"], detail: ["M 0 -0.6 L 0 0.2"] },
  borla: { min: 5.5, alt: "drop", main: ["O 0 -0.72 0.22", "M -0.26 -0.3 C -0.26 -0.56 0.26 -0.56 0.26 -0.3 L 0.5 0.95 L -0.5 0.95 Z", "M -0.27 -0.22 L 0.27 -0.22"], detail: ["M -0.1 -0.05 L -0.18 0.8", "M 0.1 -0.05 L 0.18 0.8"] },
  ojo: { min: 5, alt: "gem", main: ["M -0.98 0 C -0.5 -0.75 0.5 -0.75 0.98 0 C 0.5 0.75 -0.5 0.75 -0.98 0 Z", "O 0 0 0.38"], detail: ["O 0 0 0.15"] },
  jarron: { min: 5.5, alt: "drop", main: ["M -0.3 -0.9 L 0.3 -0.9 L 0.22 -0.5 C 0.85 -0.2 0.75 0.7 0.35 0.92 L -0.35 0.92 C -0.75 0.7 -0.85 -0.2 -0.22 -0.5 Z"], detail: ["M -0.6 0 L 0.6 0", "M -0.62 0.38 L 0.62 0.38"] },
  // --- Casa y campo ---
  tetera: { min: 6.5, alt: "strawberry", main: ["M -0.5 -0.3 C -0.85 0.2 -0.6 0.75 -0.3 0.8 L 0.34 0.8 C 0.64 0.75 0.85 0.2 0.5 -0.3 Z", "M -0.4 -0.3 C -0.35 -0.66 0.35 -0.66 0.4 -0.3", "O 0 -0.72 0.14", "M 0.66 0.1 C 0.8 0.05 0.78 -0.3 0.98 -0.35", "M 0.62 0.48 C 0.9 0.4 0.86 0 0.98 -0.35", "M -0.62 -0.08 C -1.05 -0.3 -1.1 0.5 -0.62 0.45"] },
  taza: { min: 5.5, alt: "drop", main: ["M -0.75 -0.35 L 0.5 -0.35 C 0.5 0.35 0.3 0.62 0.05 0.62 L -0.3 0.62 C -0.55 0.62 -0.75 0.35 -0.75 -0.35 Z", "M 0.48 -0.15 C 1.05 -0.25 1.0 0.38 0.36 0.32", "M -0.85 0.62 L 0.6 0.62 L 0.42 0.84 L -0.67 0.84 Z"], detail: ["M -0.34 -0.52 C -0.5 -0.7 -0.18 -0.78 -0.34 -0.96", "M 0.06 -0.52 C -0.1 -0.7 0.22 -0.78 0.06 -0.96"] },
  strawberry: { min: 4, alt: "drop", main: ["M -0.68 -0.35 C -0.8 0.3 -0.3 0.85 0 0.96 C 0.3 0.85 0.8 0.3 0.68 -0.35 C 0.4 -0.62 -0.4 -0.62 -0.68 -0.35 Z", "M -0.68 -0.35 L -0.34 -0.08 L 0 -0.34 L 0.34 -0.08 L 0.68 -0.35", "M 0 -0.56 C 0 -0.8 0.15 -0.95 0.3 -0.98"], detail: ["M -0.25 0.1 L -0.25 0.22", "M 0.25 0.1 L 0.25 0.22", "M 0 0.42 L 0 0.54"] },
  cereza: { min: 4.5, alt: "drop", main: ["O -0.45 0.5 0.42", "O 0.5 0.35 0.42", "M -0.4 0.08 C -0.3 -0.35 -0.05 -0.65 0.2 -0.8", "M 0.45 -0.07 C 0.42 -0.4 0.35 -0.6 0.2 -0.8", "M 0.2 -0.8 C -0.1 -1.05 -0.55 -0.95 -0.72 -0.6 C -0.35 -0.45 0 -0.55 0.2 -0.8 Z"] },
  frasco: { min: 5.5, alt: "strawberry", main: ["M -0.42 -0.95 L 0.42 -0.95 L 0.42 -0.65 L -0.42 -0.65 Z", "M -0.42 -0.65 C -0.68 -0.55 -0.66 -0.4 -0.66 -0.2 L -0.66 0.7 C -0.66 0.9 -0.56 0.95 -0.42 0.95 L 0.42 0.95 C 0.56 0.95 0.66 0.9 0.66 0.7 L 0.66 -0.2 C 0.66 -0.4 0.68 -0.55 0.42 -0.65"], detail: ["M 0 0.6 C -0.55 0.25 -0.3 -0.15 0 0.1 C 0.3 -0.15 0.55 0.25 0 0.6 Z"] },
  casita: { min: 6, alt: "tulip", main: ["M -0.7 -0.05 L -0.7 0.9 L 0.7 0.9 L 0.7 -0.05", "M 0 -0.92 L 0.96 -0.05 L -0.96 -0.05 Z", "M -0.2 0.9 L -0.2 0.45 C -0.2 0.2 0.2 0.2 0.2 0.45 L 0.2 0.9"], detail: ["O 0 -0.38 0.16"] },
  canasta: { min: 6, alt: "apple", main: ["M -0.85 0 L 0.85 0 L 0.6 0.88 L -0.6 0.88 Z", "M -0.7 0 C -0.66 -1.2 0.66 -1.2 0.7 0", "M -0.48 0 C -0.42 -0.86 0.42 -0.86 0.48 0"], detail: ["M -0.76 0.42 L 0.76 0.42", "M -0.28 0 L -0.22 0.88", "M 0.28 0 L 0.22 0.88"] },
  apple: { min: 4, alt: "drop", main: ["M 0 -0.42 C 0.4 -0.72 0.95 -0.45 0.88 0.15 C 0.82 0.7 0.35 1.05 0 0.82 C -0.35 1.05 -0.82 0.7 -0.88 0.15 C -0.95 -0.45 -0.4 -0.72 0 -0.42 Z", "M 0 -0.42 C 0 -0.95 0.35 -1 0.55 -0.9 C 0.5 -0.6 0.25 -0.45 0 -0.42 Z"] },
  abeja: { min: 6, alt: "daisy", main: ["M 0 -0.35 C 0.5 -0.35 0.5 0.4 0 0.92 C -0.5 0.4 -0.5 -0.35 0 -0.35 Z", "O 0 -0.6 0.25", "&M 0.3 -0.16 C 0.55 -0.75 1.05 -0.55 0.96 -0.15 C 0.88 0.2 0.55 0.18 0.37 0.06", "&M 0.12 -0.82 L 0.26 -0.98"], detail: ["M -0.38 0.08 L 0.38 0.08", "M -0.3 0.4 L 0.3 0.4"] },
  catarina: { min: 5, alt: "daisy", main: ["M -0.72 -0.1 C -0.9 1.2 0.9 1.2 0.72 -0.1 C 0.5 -0.5 -0.5 -0.5 -0.72 -0.1 Z", "M -0.5 -0.34 C -0.45 -0.9 0.45 -0.9 0.5 -0.34", "M 0 -0.4 L 0 0.88"], detail: ["O -0.36 0.12 0.14", "O 0.36 0.12 0.14", "O -0.3 0.54 0.13", "O 0.3 0.54 0.13"] },
  caracol: { min: 6, alt: "leaf", main: ["O -0.1 -0.12 0.62", "M -0.5 0.36 C -0.75 0.5 -0.9 0.6 -0.98 0.72 L 0.55 0.72 C 0.9 0.72 0.98 0.3 0.9 -0.18 C 0.84 -0.42 0.6 -0.42 0.58 -0.18 C 0.58 0.1 0.52 0.25 0.38 0.28", "M 0.66 -0.36 L 0.58 -0.72", "M 0.82 -0.36 L 0.92 -0.7"], detail: ["M 0.3 -0.12 C 0.3 -0.62 -0.5 -0.6 -0.48 -0.1 C -0.46 0.26 0.04 0.26 0.04 -0.08"] },
  mono: { min: 4.5, alt: "heart", main: ["M -0.16 -0.14 C -0.5 -0.7 -1 -0.6 -0.95 0 C -1 0.55 -0.5 0.6 -0.16 0.14 Z", "M 0.16 -0.14 C 0.5 -0.7 1 -0.6 0.95 0 C 1 0.55 0.5 0.6 0.16 0.14 Z", "M -0.16 -0.14 L 0.16 -0.14 L 0.16 0.14 L -0.16 0.14 Z", "&M 0.08 0.14 L 0.5 0.9 L 0.16 0.8 L 0 0.3"] },
  // --- Gótico y místico ---
  murcielago: { min: 5, alt: "crescent", main: ["M 0 -0.3 L 0.12 -0.55 L 0.2 -0.25 C 0.5 -0.6 0.8 -0.6 1 -0.45 C 0.82 -0.2 0.8 0 0.84 0.3 C 0.7 0.12 0.52 0.14 0.44 0.36 C 0.3 0.2 0.14 0.3 0 0.62 C -0.14 0.3 -0.3 0.2 -0.44 0.36 C -0.52 0.14 -0.7 0.12 -0.84 0.3 C -0.8 0 -0.82 -0.2 -1 -0.45 C -0.8 -0.6 -0.5 -0.6 -0.2 -0.25 L -0.12 -0.55 Z"] },
  vela: { min: 5, alt: "flame", main: ["M -0.34 -0.2 C -0.2 -0.3 0.2 -0.3 0.34 -0.2 L 0.34 0.7 L -0.34 0.7 Z", "M 0 -0.34 C -0.3 -0.5 -0.1 -0.75 0 -0.98 C 0.1 -0.75 0.3 -0.5 0 -0.34 Z", "M -0.7 0.7 L 0.7 0.7 L 0.5 0.95 L -0.5 0.95 Z"], detail: ["M -0.34 0.05 C -0.15 0.05 -0.2 0.4 -0.06 0.4 C 0.08 0.4 0 0 0.34 0.05"] },
  calavera: { min: 6, alt: "gem", main: ["M -0.4 0.45 C -0.95 0.25 -0.95 -0.92 0 -0.92 C 0.95 -0.92 0.95 0.25 0.4 0.45 L 0.4 0.85 L -0.4 0.85 Z", "O -0.34 -0.12 0.22", "O 0.34 -0.12 0.22"], detail: ["M -0.13 0.45 L -0.13 0.85", "M 0.13 0.45 L 0.13 0.85"] },
  pocion: { min: 5, alt: "drop", main: ["M -0.2 -0.62 L -0.2 -0.2 C -0.95 0.1 -0.8 0.95 -0.3 0.95 L 0.3 0.95 C 0.8 0.95 0.95 0.1 0.2 -0.2 L 0.2 -0.62 Z", "M -0.3 -0.95 L 0.3 -0.95 L 0.3 -0.62 L -0.3 -0.62 Z", "M -0.66 0.32 C -0.3 0.15 0.3 0.5 0.66 0.32"], detail: ["O -0.1 0.64 0.13"] },
  llave: { min: 6, alt: "gem", main: ["O 0 -0.58 0.38", "O 0 -0.58 0.17", "M -0.11 -0.21 L -0.11 0.95 L 0.11 0.95 L 0.5 0.95 L 0.5 0.7 L 0.11 0.7 L 0.11 0.5 L 0.42 0.5 L 0.42 0.26 L 0.11 0.26 L 0.11 -0.21"] },
  gato: { min: 6, alt: "crescent", main: ["M -0.48 -0.52 L -0.46 -0.96 L -0.16 -0.76 L 0.16 -0.76 L 0.46 -0.96 L 0.48 -0.52 C 0.48 -0.28 0.38 -0.16 0.28 -0.1 C 0.6 0.2 0.62 0.6 0.5 0.95 L -0.5 0.95 C -0.62 0.6 -0.6 0.2 -0.28 -0.1 C -0.38 -0.16 -0.48 -0.28 -0.48 -0.52 Z", "M 0.52 0.86 C 1 0.86 1 0.2 0.76 0.06"], detail: ["M -0.24 -0.48 L -0.12 -0.48", "M 0.24 -0.48 L 0.12 -0.48", "M 0 0.5 L 0 0.95"] },
  sombrero: { min: 5.5, alt: "crescent", main: ["M -0.45 0.42 C -0.3 -0.2 -0.25 -0.6 0.3 -0.95 C 0.18 -0.4 0.35 0 0.45 0.42", "M -0.98 0.62 C -0.6 0.34 0.6 0.34 0.98 0.62 C 0.6 0.92 -0.6 0.92 -0.98 0.62 Z", "M -0.36 0.14 C -0.1 0.24 0.15 0.24 0.38 0.14"] },
  libro: { min: 5.5, alt: "gem", main: ["M 0 -0.55 C -0.3 -0.78 -0.7 -0.78 -0.95 -0.62 L -0.95 0.62 C -0.7 0.46 -0.3 0.46 0 0.7 C 0.3 0.46 0.7 0.46 0.95 0.62 L 0.95 -0.62 C 0.7 -0.78 0.3 -0.78 0 -0.55 Z", "M 0 -0.55 L 0 0.7"], detail: ["&M 0.22 -0.22 L 0.72 -0.34", "&M 0.22 0.12 L 0.72 0"] },
  orbe: { min: 5.5, alt: "gem", main: ["O 0 -0.25 0.68", "M -0.42 0.3 L -0.62 0.9 L 0.62 0.9 L 0.42 0.3"], detail: ["M -0.36 -0.3 C -0.3 -0.56 -0.1 -0.66 0.08 -0.66"] },
  cristales: { min: 6, alt: "gem", main: ["M -0.28 0.8 L -0.28 -0.55 L 0 -0.96 L 0.28 -0.55 L 0.28 0.8 Z", "&M 0.28 0.02 L 0.5 -0.28 L 0.84 0 L 0.66 0.8 L 0.28 0.8"], detail: ["M -0.28 -0.55 L 0.28 -0.55"] },
  polilla: { min: 6, alt: "crescent", main: ["M 0 -0.5 C 0.16 -0.4 0.16 0.4 0 0.7 C -0.16 0.4 -0.16 -0.4 0 -0.5 Z", "&M 0.11 -0.25 C 0.4 -0.7 0.8 -0.72 1 -0.6 C 0.98 -0.1 0.6 0.12 0.12 0.1", "&M 0.3 0.1 C 0.75 0.3 0.68 0.72 0.42 0.82 C 0.25 0.7 0.14 0.5 0.1 0.35", "&M 0.03 -0.5 C 0.1 -0.75 0.25 -0.85 0.36 -0.86"], detail: ["O -0.58 -0.34 0.14", "O 0.58 -0.34 0.14"] },
  // --- Mar ---
  medusa: { min: 5.5, alt: "drop", main: ["M -0.8 0 C -0.8 -1.2 0.8 -1.2 0.8 0 C 0.55 0.2 0.45 0.02 0.27 0.1 C 0.1 0.2 -0.1 0.2 -0.27 0.1 C -0.45 0.02 -0.55 0.2 -0.8 0 Z", "&M 0.5 0.12 C 0.75 0.4 0.35 0.6 0.58 0.92", "M 0 0.18 C 0.2 0.45 -0.2 0.65 0 0.96"], detail: ["O 0 -0.42 0.16"] },
  ballena: { min: 6, alt: "fish", main: ["M -0.95 0.1 C -0.9 -0.6 0.2 -0.7 0.45 0.05 C 0.6 0.15 0.7 0 0.68 -0.2 C 0.5 -0.3 0.48 -0.5 0.52 -0.6 C 0.68 -0.56 0.76 -0.46 0.78 -0.36 C 0.84 -0.46 0.92 -0.5 1 -0.48 C 1.02 -0.3 0.94 -0.2 0.86 -0.16 C 0.9 0.5 0.3 0.7 -0.2 0.68 C -0.7 0.66 -0.95 0.5 -0.95 0.1 Z", "M -0.93 0.25 C -0.5 0.4 0 0.4 0.25 0.5"], detail: ["O -0.52 -0.06 0.1"] },
  ancla: { min: 6.5, alt: "shell", main: ["O 0 -0.72 0.24", "M -0.12 -0.5 L -0.12 -0.34 L -0.45 -0.34 L -0.45 -0.08 L -0.12 -0.08 L -0.12 0.58 C -0.42 0.52 -0.6 0.3 -0.66 0.1 L -0.96 0.3 C -0.8 0.72 -0.4 0.95 0 0.96 C 0.4 0.95 0.8 0.72 0.96 0.3 L 0.66 0.1 C 0.6 0.3 0.42 0.52 0.12 0.58 L 0.12 -0.08 L 0.45 -0.08 L 0.45 -0.34 L 0.12 -0.34 L 0.12 -0.5"] },
  coral: { min: 6, alt: "starfish", main: ["M -0.14 0.95 L -0.12 0.42 C -0.5 0.32 -0.78 0.05 -0.95 -0.28 C -1 -0.48 -0.78 -0.54 -0.7 -0.4 L -0.54 -0.14 L -0.57 -0.6 C -0.57 -0.8 -0.31 -0.8 -0.31 -0.6 L -0.27 0.02 L -0.13 0.1 L -0.14 -0.8 C -0.14 -1 0.14 -1 0.14 -0.8 L 0.13 0.1 L 0.27 0.02 L 0.31 -0.6 C 0.31 -0.8 0.57 -0.8 0.57 -0.6 L 0.54 -0.14 L 0.7 -0.4 C 0.78 -0.54 1 -0.48 0.95 -0.28 C 0.78 0.05 0.5 0.32 0.12 0.42 L 0.14 0.95 Z"] },
  cangrejo: { min: 6.5, alt: "shell", main: ["M -0.6 0.15 C -0.6 -0.4 0.6 -0.4 0.6 0.15 C 0.6 0.7 -0.6 0.7 -0.6 0.15 Z", "&M 0.48 -0.12 C 0.62 -0.2 0.66 -0.3 0.66 -0.4", "&M 0.66 -0.4 C 0.4 -0.6 0.5 -0.92 0.72 -0.92 L 0.72 -0.68 L 0.96 -0.8 C 1 -0.55 0.86 -0.4 0.66 -0.4 Z", "&M 0.58 0.3 L 0.94 0.36", "&M 0.48 0.48 L 0.8 0.74"], detail: ["O -0.2 0.05 0.1", "O 0.2 0.05 0.1"] },
  tortuga: { min: 6, alt: "shell", main: ["M 0 -0.5 C 0.75 -0.5 0.75 0.7 0 0.7 C -0.75 0.7 -0.75 -0.5 0 -0.5 Z", "M -0.18 -0.48 C -0.3 -1.05 0.3 -1.05 0.18 -0.48", "&M 0.4 -0.3 C 0.7 -0.62 0.95 -0.5 0.96 -0.3 C 0.85 -0.18 0.7 -0.1 0.54 -0.06", "&M 0.46 0.42 C 0.76 0.5 0.8 0.7 0.72 0.84 C 0.5 0.82 0.36 0.72 0.28 0.6"], detail: ["M 0 -0.22 L 0.28 -0.04 L 0.28 0.26 L 0 0.44 L -0.28 0.26 L -0.28 -0.04 Z"] },
  // --- Espacio ---
  cohete: { min: 5.5, alt: "star", main: ["M 0 -0.98 C 0.45 -0.6 0.42 0.1 0.3 0.5 L -0.3 0.5 C -0.42 0.1 -0.45 -0.6 0 -0.98 Z", "&M 0.37 0.06 C 0.7 0.2 0.75 0.5 0.7 0.78 L 0.3 0.5", "M -0.18 0.5 C -0.25 0.75 -0.05 0.8 0 0.98 C 0.05 0.8 0.25 0.75 0.18 0.5", "O 0 -0.25 0.17"] },
  cometa: { min: 5, alt: "star", main: ["O 0.45 0.45 0.45", "M 0.1 0.17 L -0.95 -0.55 L -0.3 -0.38 L -0.6 -0.95 L 0.17 0.1", ], detail: ["O 0.45 0.45 0.2"] },
  ovni: { min: 5.5, alt: "planet", main: ["M -0.98 0.15 C -0.6 -0.2 0.6 -0.2 0.98 0.15 C 0.6 0.55 -0.6 0.55 -0.98 0.15 Z", "M -0.46 -0.09 C -0.44 -0.8 0.44 -0.8 0.46 -0.09"], detail: ["O -0.5 0.16 0.12", "O 0 0.2 0.12", "O 0.5 0.16 0.12"] },
  telescopio: { min: 6, alt: "planet", main: ["M -0.9 -0.05 L 0.5 -0.75 L 0.78 -0.25 L -0.7 0.35 Z", "M 0.5 -0.75 L 0.7 -0.9 L 0.98 -0.35 L 0.78 -0.25", "M -0.05 0.1 L -0.4 0.95", "M 0.08 0.04 L 0.45 0.95"] },
  // --- Mitos ---
  escudo: { min: 5, alt: "gem", main: ["M -0.8 -0.75 C -0.4 -0.7 -0.2 -0.8 0 -0.95 C 0.2 -0.8 0.4 -0.7 0.8 -0.75 C 0.85 0.1 0.6 0.65 0 0.96 C -0.6 0.65 -0.85 0.1 -0.8 -0.75 Z"], detail: ["M 0 -0.6 L 0 0.66", "M -0.62 -0.1 L 0.62 -0.1"] },
  ala: { min: 5.5, alt: "feather", main: ["M -0.9 0.6 C -0.95 -0.3 -0.3 -0.9 0.95 -0.75 C 0.9 -0.45 0.75 -0.3 0.55 -0.25 C 0.6 -0.02 0.4 0.15 0.18 0.14 C 0.2 0.4 -0.05 0.52 -0.25 0.46 C -0.3 0.7 -0.6 0.75 -0.9 0.6 Z"], detail: ["M 0.55 -0.25 C 0.2 -0.35 -0.1 -0.3 -0.35 -0.15", "M 0.18 0.14 C -0.05 0 -0.3 0.02 -0.5 0.14"] },
  columna: { min: 6, alt: "crown", main: ["M -0.75 -0.95 L 0.75 -0.95 L 0.75 -0.68 L -0.75 -0.68 Z", "M -0.45 -0.68 L -0.45 0.68", "M 0.45 -0.68 L 0.45 0.68", "M -0.75 0.68 L 0.75 0.68 L 0.75 0.95 L -0.75 0.95 Z"], detail: ["M -0.15 -0.68 L -0.15 0.68", "M 0.15 -0.68 L 0.15 0.68"] },
  // --- Lugares ---
  maraca: { min: 5.5, alt: "chili", main: ["M -0.48 -0.4 C -0.48 -1.15 0.48 -1.15 0.48 -0.4 C 0.48 -0.05 0.2 0.1 0.12 0.2 L 0.12 0.92 L -0.12 0.92 L -0.12 0.2 C -0.2 0.1 -0.48 -0.05 -0.48 -0.4 Z", "M -0.47 -0.5 L 0.47 -0.5", "M -0.44 -0.22 L 0.44 -0.22"] },
  aguacate: { min: 4.5, alt: "drop", main: ["M 0 -0.95 C 0.42 -0.9 0.3 -0.35 0.58 0 C 0.95 0.5 0.5 0.95 0 0.95 C -0.5 0.95 -0.95 0.5 -0.58 0 C -0.3 -0.35 -0.42 -0.9 0 -0.95 Z", "O 0 0.36 0.3"] },
  papelpicado: { min: 5.5, alt: "heart", main: ["M -0.85 -0.8 L 0.85 -0.8 L 0.85 0.5 L 0.57 0.85 L 0.28 0.5 L 0 0.85 L -0.28 0.5 L -0.57 0.85 L -0.85 0.5 Z", "M 0 0.25 C -0.6 -0.1 -0.35 -0.6 0 -0.3 C 0.35 -0.6 0.6 -0.1 0 0.25 Z"] },
  sombreroancho: { min: 6, alt: "leaf", main: ["M -0.48 0.2 C -0.42 -0.6 -0.25 -0.7 0 -0.58 C 0.25 -0.7 0.42 -0.6 0.48 0.2", "M -0.98 0.1 C -0.7 0.3 -0.3 0.2 0 0.2 C 0.3 0.2 0.7 0.3 0.98 0.1 C 0.8 0.7 -0.8 0.7 -0.98 0.1 Z"], detail: ["M -0.46 -0.05 C -0.2 0.03 0.2 0.03 0.46 -0.05"] },
  platano: { min: 5, alt: "leaf", main: ["M -0.75 -0.7 C -0.6 0.2 0 0.6 0.85 0.45 L 0.95 0.68 C -0.1 1.05 -1 0.4 -0.98 -0.62 Z"], detail: ["M -0.82 -0.4 C -0.6 0.35 0 0.72 0.7 0.64"] },
  torii: { min: 6, alt: "cloud", main: ["M -0.98 -0.85 C -0.4 -0.7 0.4 -0.7 0.98 -0.85 L 0.9 -0.52 C 0.4 -0.44 -0.4 -0.44 -0.9 -0.52 Z", "M -0.78 -0.2 L 0.78 -0.2 L 0.78 0.05 L -0.78 0.05 Z", "&M 0.35 -0.47 L 0.35 -0.2", "&M 0.6 -0.49 L 0.6 -0.2", "&M 0.35 0.05 L 0.35 0.95 L 0.62 0.95 L 0.6 0.05"] },
  monte: { min: 4.5, alt: "cloud", main: ["M -0.98 0.7 C -0.6 0.4 -0.4 -0.2 -0.24 -0.72 L 0.24 -0.72 C 0.4 -0.2 0.6 0.4 0.98 0.7 Z", "M -0.42 -0.2 L -0.2 -0.02 L 0 -0.24 L 0.2 -0.02 L 0.42 -0.2"] },
  bambu: { min: 6, alt: "leaf", main: ["M -0.25 0.95 L -0.25 0.35 L 0.05 0.35 L 0.05 0.95 Z", "M -0.25 0.35 L -0.25 -0.3 L 0.05 -0.3 L 0.05 0.35", "M -0.25 -0.3 L -0.25 -0.92 L 0.05 -0.92 L 0.05 -0.3", "M 0.05 -0.3 C 0.25 -0.75 0.6 -0.8 0.9 -0.72 C 0.75 -0.4 0.4 -0.2 0.05 -0.3 Z", "M 0.05 0.35 C 0.3 0 0.6 0 0.88 0.12 C 0.7 0.4 0.35 0.5 0.05 0.35 Z", "M -0.25 0.35 C -0.4 0.05 -0.65 0 -0.9 0.1 C -0.8 0.38 -0.5 0.5 -0.25 0.35 Z"] },
  // --- Prehistoria ---
  hueso: { min: 4.5, alt: "egg", main: ["M -0.5 -0.18 C -0.55 -0.6 -1.05 -0.45 -0.9 0 C -1.05 0.45 -0.55 0.6 -0.5 0.18 L 0.5 0.18 C 0.55 0.6 1.05 0.45 0.9 0 C 1.05 -0.45 0.55 -0.6 0.5 -0.18 Z"] },
  volcan: { min: 5, alt: "egg", main: ["M -0.98 0.85 L -0.32 -0.15 L 0.32 -0.15 L 0.98 0.85 Z", "M -0.3 -0.15 C -0.75 -0.3 -0.6 -0.75 -0.28 -0.66 C -0.15 -1.02 0.35 -0.98 0.36 -0.66 C 0.7 -0.7 0.72 -0.25 0.3 -0.15"], detail: ["M -0.1 -0.15 C -0.05 0.15 -0.3 0.3 -0.2 0.55", "M 0.12 -0.15 C 0.1 0.1 0.3 0.2 0.25 0.4"] },
  amonita: { min: 5.5, alt: "egg", main: ["M 0.95 0.3 C 0.9 1.05 -0.95 1.2 -0.95 0 C -0.95 -1.15 0.72 -1.1 0.72 0 C 0.72 0.1 0.7 0.2 0.66 0.3 Z", "M 0.72 0.08 C 0.5 0.75 -0.5 0.62 -0.48 0 C -0.46 -0.55 0.3 -0.5 0.28 0.02 C 0.24 0.26 -0.08 0.24 -0.08 0"] },
  // --- Infantil ---
  globo: { min: 4.5, alt: "drop", main: ["M 0 0.45 C -0.9 0 -0.75 -0.96 0 -0.96 C 0.75 -0.96 0.9 0 0 0.45 Z", "M 0 0.45 L -0.14 0.64 L 0.14 0.64 Z", "M 0 0.64 C 0.2 0.75 -0.15 0.85 0 0.98"], detail: ["M -0.4 -0.3 C -0.42 -0.5 -0.3 -0.68 -0.12 -0.74"] },
  helado: { min: 5, alt: "drop", main: ["M -0.48 0 L 0 0.97 L 0.48 0 Z", "M -0.48 0 C -0.98 -0.05 -0.75 -0.95 0 -0.95 C 0.75 -0.95 0.98 -0.05 0.48 0"] },
  pastelito: { min: 5, alt: "heart", main: ["M -0.6 0.1 L 0.6 0.1 L 0.42 0.92 L -0.42 0.92 Z", "M -0.7 0.1 C -1 -0.15 -0.75 -0.45 -0.5 -0.4 C -0.45 -0.75 0.45 -0.75 0.5 -0.4 C 0.75 -0.45 1 -0.15 0.7 0.1 Z", "O 0 -0.8 0.16"], detail: ["M -0.2 0.1 L -0.14 0.92", "M 0.2 0.1 L 0.14 0.92"] },
  papalote: { min: 5, alt: "star", main: ["M 0 -0.96 L 0.62 -0.3 L 0 0.5 L -0.62 -0.3 Z", "M -0.62 -0.3 L 0.62 -0.3", "M 0 -0.96 L 0 0.5", "M 0 0.5 C 0.35 0.65 -0.3 0.78 0.05 0.97"] },
};

/** Dibuja un motivo de la tabla. tools: { M, L, Q, C, O } del que llama (ya giran y escalan). */
export function drawMotif(m, main, detail, tools, withDetail) {
  const run = (pb, str) => {
    for (const flip of str[0] === "&" ? [1, -1] : [1]) {
      const t = str.replace("&", "").match(/[A-Z]|-?[\d.]+/g);
      for (let i = 0; i < t.length;) {
        const op = t[i++];
        if (op === "Z") { pb.close(); continue; }
        const n = { M: 2, L: 2, Q: 4, C: 6, O: 3 }[op];
        const a = t.slice(i, i + n).map((v, k) => +v * (k % 2 === 0 && !(op === "O" && k === 2) ? flip : 1));
        i += n;
        tools[op](pb, ...a);
      }
    }
  };
  m.main.forEach(s => run(main, s));
  if (withDetail) (m.detail || []).forEach(s => run(detail, s));
}

// Vocabulario de cada tema: una docena o más de motivos, para que un libro de 100 páginas no dé
// vueltas a los mismos cuatro. El peso es la frecuencia relativa.
export const THEME_MOTIFS = {
  boho: { feather: 2, crescent: 1.5, sun: 1, leaf: 1, atrapasuenos: 1.5, arcoiris: 1.5, cactus: 1.5, borla: 1, ojo: 1, jarron: 1.2, cristales: 1, polilla: 1, vela: 0.8, tulip: 0.8, mushroom: 0.8, gem: 0.8 },
  cottagecore: { mushroom: 2, strawberry: 1.5, daisy: 1.5, leaf: 1, tulip: 1, tetera: 1.2, taza: 1.2, cereza: 1.2, frasco: 1, casita: 1, canasta: 1, apple: 1, abeja: 1.2, catarina: 1, caracol: 1, butterfly: 1, mono: 0.8, acorn: 0.8 },
  gotico: { crescent: 1.5, murcielago: 1.8, star: 1, vela: 1.3, calavera: 1.3, pocion: 1.3, llave: 1, gato: 1.3, sombrero: 1.2, libro: 1, orbe: 1, cristales: 1, polilla: 1.2, ojo: 0.8, mushroom: 0.8, flame: 0.8, gem: 0.8, feather: 0.8 },
  hongos: { mushroom: 2.5, leaf: 1.5, fern: 1, acorn: 1.2, caracol: 1.5, catarina: 1.2, abeja: 0.8, clover: 1, drop: 0.8, pine: 0.8, polilla: 1, daisy: 1, crescent: 0.8, butterfly: 0.8 },
  insectos: { daisy: 1.5, leaf: 1.5, tulip: 1.2, abeja: 1.3, catarina: 1.3, caracol: 1, butterfly: 1, polilla: 1, clover: 1, mushroom: 1, drop: 0.8, cereza: 0.8, acorn: 0.8, sun: 0.8 },
  oceano: { fish: 2, shell: 1.5, starfish: 1.5, bubble: 1.2, medusa: 1.5, ballena: 1.3, tortuga: 1.3, coral: 1.2, cangrejo: 1, ancla: 0.9, drop: 0.6, seigaiha: 0.9, amonita: 0.8 },
  espacio: { star: 2, planet: 1.8, crescent: 1.3, sun: 1, bubble: 0.6, cohete: 1.5, cometa: 1.5, ovni: 1.3, telescopio: 1, gem: 0.5, cloud: 0.5, cristales: 0.6 },
  mistico: { crescent: 1.8, star: 1.3, gem: 1.2, sun: 1.2, ojo: 1.5, orbe: 1.2, llave: 1, pocion: 1, vela: 1.2, polilla: 1.2, cristales: 1.2, libro: 1, lotus: 0.8, feather: 0.8, gato: 0.8, drop: 0.5 },
  mitologia: { flame: 1.8, sun: 1.2, crescent: 1.2, gem: 1, star: 0.8, escudo: 1.3, ala: 1.3, columna: 1, crown: 1, feather: 1, egg: 1, ojo: 0.8, cloud: 0.8, llave: 0.7, libro: 0.6 },
  egipto: { lotus: 2, ankh: 1.6, pyramid: 1.5, scarab: 1.5, sun: 1, palm: 0.8, ojo: 1.3, jarron: 1.2, gato: 1.2, feather: 1, columna: 0.9, crescent: 0.7, gem: 0.7 },
  mexico: { marigold: 2, nopal: 1.3, chili: 1.3, calavera: 1.3, papelpicado: 1.2, maraca: 1.2, aguacate: 1.1, cactus: 1, sombreroancho: 1, heart: 0.8, sun: 1, butterfly: 1, jarron: 0.9, vela: 0.8 },
  colombia: { orchid: 2, coffee: 1.8, platano: 1.2, sombreroancho: 1.2, taza: 1.1, butterfly: 1.2, leaf: 1, palm: 0.8, gem: 1, canasta: 0.9, cereza: 1, maraca: 0.9, feather: 0.8, monte: 0.8 },
  japon: { sakura: 2, fan: 1.3, lantern: 1.3, cloud: 1, seigaiha: 1, torii: 1.3, monte: 1.2, bambu: 1.2, fish: 1, taza: 0.8, crescent: 0.7, lotus: 0.9, gato: 0.8, butterfly: 0.7 },
  prehistorico: { palm: 1.6, fern: 1.5, egg: 1.4, footprint: 1.4, pterosaur: 1.2, leaf: 1, hueso: 1.4, volcan: 1.4, amonita: 1.2, cloud: 0.8, sun: 0.7, mushroom: 0.7, pine: 0.8, shell: 0.6 },
  bosque: { mushroom: 1.5, leaf: 1.3, daisy: 1, acorn: 1.3, pine: 1.2, fern: 0.8, caracol: 1.2, abeja: 1, catarina: 1, butterfly: 1, feather: 1, clover: 0.9, tulip: 0.8, apple: 0.7, drop: 0.5 },
  infantil: { heart: 1, star: 1.2, daisy: 1, butterfly: 1, bubble: 0.8, fish: 1, globo: 1.4, helado: 1.3, pastelito: 1.3, papalote: 1.3, cohete: 1.2, cloud: 1, arcoiris: 1.2, gato: 1, crown: 0.8, apple: 0.8, catarina: 0.9 },
  // Libro sin tema ni ilustraciones: un surtido neutro
  general: { daisy: 1.5, leaf: 1.3, star: 1, sun: 1, heart: 0.7, butterfly: 1.1, feather: 1.1, tulip: 1, clover: 1, crescent: 1, drop: 0.7, gem: 0.8, shell: 0.8, cloud: 0.8, lotus: 1, mono: 0.7, sakura: 1, marigold: 1, acorn: 0.7, arcoiris: 0.7 },
};
// Campo «theme» de los paquetes que comparten vocabulario con otro tema
const ALIAS = { naturaleza: "bosque", paginas: "cottagecore", composiciones: "insectos", adornos: "insectos" };
export const motifVocabulary = (theme) => THEME_MOTIFS[theme] || THEME_MOTIFS[ALIAS[theme]] || null;

// Invitados: motivos neutros que acompañan a cualquier tema. Entran de uno en uno, cada tres
// páginas, y ninguno vuelve hasta que han pasado todos.
const GUESTS = ["butterfly", "cloud", "tulip", "feather", "gem", "clover", "sakura", "drop", "lotus", "crescent", "mono", "marigold", "sun"];
/** Motivos que también se leen en huecos pequeños: cada página lleva al menos uno. */
export const isSimpleMotif = (k) => !(MOTIFS[k]?.min > 4.5) && !["palm", "fern", "nopal", "ankh", "scarab", "lotus", "orchid", "fan", "lantern", "seigaiha", "pterosaur", "footprint"].includes(k);

/**
 * Reparte los motivos de relleno a lo largo del libro, como una baraja: cada página recibe cuatro o
 * cinco del vocabulario de su tema, primero los menos usados y nunca los de la página anterior
 * (si el vocabulario da para ello). Devuelve (tema) ⇒ { motivo: peso }.
 */
export function motifDealer(rng) {
  const used = new Map(), cut = (t) => used.get(t) || used.set(t, new Map()).get(t);
  let last = [], guests = [], page = 0;
  return (theme) => {
    const W = motifVocabulary(theme) || THEME_MOTIFS.general, kinds = Object.keys(W), n = cut(W);
    const size = Math.min(kinds.length, 4 + (rng() < 0.5 ? 1 : 0));
    // Los de más peso vuelven antes: se ordena por (veces usado ÷ peso)
    const order = kinds.map(k => ({ k, c: ((n.get(k) || 0) + rng() * 0.9) / Math.sqrt(W[k]) + (last.includes(k) ? 100 : 0) })).sort((a, b) => a.c - b.c).map(o => o.k);
    const pick = [order.find(isSimpleMotif) || order[0]];
    for (const k of order) { if (pick.length >= size) break; if (!pick.includes(k)) pick.push(k); }
    pick.forEach(k => n.set(k, (n.get(k) || 0) + 1));
    last = pick.slice();
    const out = Object.fromEntries(pick.map(k => [k, 0.8 + rng() * 0.6]));
    if (++page % 3 === 0) {
      if (!guests.length) guests = GUESTS.map(k => [rng(), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      const i = guests.findIndex(k => !W[k]);
      if (i >= 0) { const [g] = guests.splice(i, 1); out[g] = 0.5; last.push(g); } else guests = [];
    }
    return out;
  };
}
