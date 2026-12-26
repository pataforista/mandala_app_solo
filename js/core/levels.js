// js/core/levels.js
// Niveles preconfigurados de dificultad y coloreo (fuente única de verdad para la app,
// el banco de pruebas scripts/bench-book.mjs y las pruebas de márgenes tests/margins.test.mjs).

export const COLORING_PRESETS = {
  ninos: {
    // Niños pequeños (5-8 años) - Muy simple
    // Motor clásico en modo contornos: pocas bandas y formas grandes.
    // En "layers" la intensidad controla el TAMAÑO, así que se mantiene alta
    // y solo se apagan las capas de detalle fino (L5 ranuras, L8 texturas).
    generatorType: "classic",
    complexity: 40,
    organic: 0.1,
    strokeWidth: 0.8,
    spacing: 0.6,
    densityFactor: 0.35,
    minCellArea: 6.0,
    detailSimplification: 0.85,
    textures: false,
    frames: false,
    pageBorder: true,
    layer1Intensity: 0.7,
    layer2Intensity: 0.9,
    layer3Intensity: 0.8,
    layer4Intensity: 0.8,
    layer5Intensity: 0,
    layer6Intensity: 0.85,
    layer7Intensity: 0.6,
    layer8Intensity: 0,
    outlineMode: true,
  },
  ninos_grande: {
    // Niños grandes (9-12 años) - Simple
    generatorType: "classic",
    complexity: 70,
    organic: 0.15,
    strokeWidth: 0.7,
    spacing: 0.45,
    densityFactor: 0.5,
    minCellArea: 4.5,
    detailSimplification: 0.7,
    textures: false,
    frames: true,
    pageBorder: true,
    layer1Intensity: 0.8,
    layer2Intensity: 0.85,
    layer3Intensity: 0.85,
    layer4Intensity: 0.8,
    layer5Intensity: 0.35,
    layer6Intensity: 0.85,
    layer7Intensity: 0.7,
    layer8Intensity: 0,
    outlineMode: true,
  },
  adulto: {
    // Adulto - Balanceado (default)
    complexity: 110,
    organic: 0.2,
    strokeWidth: 0.8,
    spacing: 0.4,
    densityFactor: 0.65,
    minCellArea: 5.0,
    detailSimplification: 0.6,
    textures: false,
    frames: true,
    pageBorder: true,
    layer1Intensity: 0.85,
    layer2Intensity: 0.75,
    layer3Intensity: 0.8,
    layer4Intensity: 0.7,
    layer5Intensity: 0.55,
    layer6Intensity: 0.8,
    layer7Intensity: 0.65,
    layer8Intensity: 0.35,
    outlineMode: false,
  },
  bestseller: {
    // Lo que más vende en Amazon KDP: trazo grueso, celdas grandes y sin texturas finas
    generatorType: "classic",
    complexity: 95,
    organic: 0.2,
    strokeWidth: 0.9,
    spacing: 0.45,
    densityFactor: 0.6,
    minCellArea: 6.0,
    detailSimplification: 0.65,
    textures: false,
    frames: true,
    pageBorder: true,
    layer1Intensity: 0.85,
    layer2Intensity: 0.85,
    layer3Intensity: 0.8,
    layer4Intensity: 0.75,
    layer5Intensity: 0.2,
    layer6Intensity: 0.85,
    layer7Intensity: 0.6,
    layer8Intensity: 0,
    outlineMode: false,
  },
  letra_grande: {
    // Adulto · Trazo grueso («large print»): el segmento que más se vende en Amazon.
    // Diseños de detalle moderado con línea de 1 mm, celdas amplias y sin texturas
    // (las texturas finas son justo lo que empasta una página de trazo grueso).
    // Sigue siendo adulto: más bandas y simetría que el nivel infantil.
    generatorType: "classic",
    complexity: 85,
    organic: 0.2,
    strokeWidth: 1.1,
    spacing: 0.5,
    densityFactor: 0.5,
    minCellArea: 7.0,
    detailSimplification: 0.75,
    textures: false,
    frames: true,
    pageBorder: true,
    layer1Intensity: 0.85,
    layer2Intensity: 0.85,
    layer3Intensity: 0.85,
    layer4Intensity: 0.8,
    layer5Intensity: 0.3,
    layer6Intensity: 0.85,
    layer7Intensity: 0.65,
    layer8Intensity: 0,
    outlineMode: false,
  },
  experto: {
    // Experto - Detallado: casi el doble de celdas que Adulto, con el mismo contorno imprimible.
    // Con 0,4 mm y 2 mm² el motor ya subía el contorno a 0,8 mm, y las celdas de menos de 5 mm²
    // (un 4 % del total) no se podían colorear
    complexity: 220,
    organic: 0.3,
    strokeWidth: 0.8,
    spacing: 0.15,
    densityFactor: 1.0,
    minCellArea: 5.0,
    detailSimplification: 0.2,
    textures: true,
    frames: true,
    pageBorder: true,
    layer1Intensity: 0.95,
    layer2Intensity: 0.9,
    layer3Intensity: 0.95,
    layer4Intensity: 0.9,
    layer5Intensity: 0.8,
    layer6Intensity: 0.9,
    layer7Intensity: 0.85,
    layer8Intensity: 0.6,
    outlineMode: false,
  },
  zen: {
    // Zen - Minimalista
    generatorType: "classic",
    complexity: 50,
    organic: 0.2,
    strokeWidth: 0.9,
    spacing: 0.7,
    densityFactor: 0.3,
    minCellArea: 7.0,
    detailSimplification: 0.9,
    textures: false,
    frames: false,
    pageBorder: false,
    layer1Intensity: 0.4,
    layer2Intensity: 0.25,
    layer3Intensity: 0.15,
    layer4Intensity: 0.25,
    layer5Intensity: 0.1,
    layer6Intensity: 0.2,
    layer7Intensity: 0.1,
    layer8Intensity: 0.05,
    outlineMode: true,
  },
};

/**
 * Convierte un nivel de COLORING_PRESETS al formato de opciones de los generadores
 * (strokeWidthMm, minCellAreaMm2, includeFrames, etc.).
 */
export function levelToGeneratorOpts(key) {
  const p = COLORING_PRESETS[key];
  if (!p) return null;
  return {
    complexity: p.complexity,
    densityFactor: p.densityFactor,
    strokeWidthMm: p.strokeWidth,
    spacing: p.spacing,
    minCellAreaMm2: p.minCellArea,
    detailSimplification: p.detailSimplification,
    outlineMode: !!p.outlineMode,
    includeFrames: !!p.frames,
  };
}
