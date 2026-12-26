// js/core/kdp.js
// Reglas de Amazon KDP para el interior de un libro de tapa blanda (paperback),
// según la guía "Set trim size, bleed, and margins" de KDP. Funciones puras: sin DOM,
// para poder probarlas en Node y reutilizarlas en la interfaz.
const IN = 25.4;

export const KDP_MIN_PAGES = 24;   // mínimo para tapa blanda
export const KDP_MAX_PAGES = 828;  // máximo en blanco y negro sobre papel blanco
/** Máximo de páginas en B/N. En 8.5×11 in KDP admite menos: 590 en papel blanco y 550 en crema. */
export const kdpMaxPages = (wMm = 0, hMm = 0, paper = "white") =>
  Math.abs(wMm - 8.5 * IN) < 1 && Math.abs(hMm - 11 * IN) < 1 ? (paper === "cream" ? 550 : 590) : KDP_MAX_PAGES;
export const KDP_MIN_DPI = 300;
export const KDP_OUTSIDE_MARGIN_MM = 0.25 * IN; // superior, inferior y exterior (sin sangrado)

// Margen interior (medianil) mínimo según el número de páginas
const GUTTER_TABLE = [
  [150, 0.375], [300, 0.5], [500, 0.625], [700, 0.75], [828, 0.875],
];

export function kdpGutterMm(pages) {
  for (const [max, inches] of GUTTER_TABLE) if (pages <= max) return inches * IN;
  return GUTTER_TABLE[GUTTER_TABLE.length - 1][1] * IN;
}

/**
 * Margen uniforme que cumple a la vez el medianil y el margen exterior.
 * Uniforme porque el mandala va centrado: si el margen alternara entre páginas
 * pares e impares, el diseño "bailaría" al pasar la hoja.
 * base: el margen que el usuario ya usa (nunca lo reducimos).
 */
export function kdpSafeMarginMm(pages, base = 10) {
  return Math.max(base, kdpGutterMm(pages), KDP_OUTSIDE_MARGIN_MM);
}

/** KDP imprime pliegos: un número impar de páginas se completa con una en blanco. */
export function evenPageCount(pages) {
  return pages + (pages % 2);
}

/**
 * Páginas del libro en orden. Cada entrada: { kind: "title"|"copyright"|"mandala"|"blank", index? }
 * Con reverso en blanco, cada mandala queda en página impar (derecha) y su reverso vacío,
 * para que el marcador que traspasa el papel no arruine el siguiente dibujo.
 */
export function bookLayout({ mandalas, blankBack = true, titlePage = true, copyrightPage = false, belongsPage = false, welcomePage = false, reviewPage = false, quotePage = false, keepBack = [], pad = true }) {
  // keepBack: mandalas que conservan el reverso en blanco aunque el libro sea a doble cara
  // (las hojas del mural se recortan: un dibujo al reverso se destruiría)
  const keep = new Set(keepBack);
  const pages = [];
  if (titlePage) pages.push({ kind: "title" });
  if (copyrightPage) pages.push({ kind: "copyright" });
  else if (titlePage && blankBack) pages.push({ kind: "blank" });
  // Si sólo hay copyright (sin título), el primer mandala debe caer en página impar
  if (!titlePage && copyrightPage && blankBack) pages.push({ kind: "blank" });
  // Página "Este libro pertenece a" (después de título/derechos, antes del contenido)
  if (belongsPage) {
    pages.push({ kind: "belongs" });
    if (blankBack) pages.push({ kind: "blank" });
  }
  // Página de bienvenida/introducción (antes del primer mandala)
  if (welcomePage) {
    pages.push({ kind: "welcome" });
    if (blankBack) pages.push({ kind: "blank" });
  }
  // Página de frase (afirmación o cita con letras decoradas)
  if (quotePage) {
    pages.push({ kind: "quote" });
    if (blankBack) pages.push({ kind: "blank" });
  }
  for (let i = 0; i < mandalas; i++) {
    // Una hoja que se recorta va siempre a la derecha: en una página izquierda, su dorso sería el
    // dibujo anterior (o la guía del mural) y se perdería al cortarla
    if (!blankBack && keep.has(i) && pages.length % 2) pages.push({ kind: "blank" });
    pages.push({ kind: "mandala", index: i });
    if (blankBack || keep.has(i)) pages.push({ kind: "blank" });
  }
  // Página de reseña/invitación al final (antes de la página de relleno)
  if (reviewPage) {
    pages.push({ kind: "review" });
    if (blankBack) pages.push({ kind: "blank" });
  }
  // pad = false: sin la página de relleno, para saber si el total natural es impar
  if (pad && pages.length % 2) pages.push({ kind: "blank" });
  return pages;
}

/**
 * Lista de comprobación previa a la subida. Devuelve [{ ok, level, msg }].
 * level: "error" (KDP rechazará el archivo), "warn" (recomendación), "info".
 */
export function kdpChecklist({ pages, marginMm, dpi = 300, consecutiveBlanks = 1, maxPages = KDP_MAX_PAGES }) {
  const out = [];
  const add = (ok, level, msg) => out.push({ ok, level: ok ? "info" : level, msg });
  add(pages >= KDP_MIN_PAGES, "error", `Páginas: ${pages} (mínimo ${KDP_MIN_PAGES}).`);
  add(pages <= maxPages, "error", `Páginas: ${pages} (máximo ${maxPages} en B/N).`);
  add(pages % 2 === 0, "warn", "Número de páginas par.");
  const gutter = kdpGutterMm(pages);
  add(marginMm + 1e-6 >= gutter, "error", `Margen ${marginMm.toFixed(1)} mm ≥ medianil exigido ${gutter.toFixed(1)} mm.`);
  add(dpi >= KDP_MIN_DPI, "error", `Resolución ${dpi} DPI (mínimo ${KDP_MIN_DPI}).`);
  add(consecutiveBlanks <= 2, "warn", "Como máximo 2 páginas en blanco seguidas en el cuerpo del libro.");
  return out;
}

/**
 * Dimensiones exactas de la portada completa para Canva o Photoshop según KDP.
 * pages: total de páginas del libro (número par)
 * trimWidthMm, trimHeightMm: tamaño de corte del libro (ej. 215.9 x 279.4 mm para 8.5x11 in)
 * paperType: "white" (0.002252 in/pág) o "cream" (0.0025 in/pág)
 */
export function kdpCoverDimensions({ pages, trimWidthMm, trimHeightMm, paperType = "white" }) {
  const bleedIn = 0.125;
  const spineMultiplierIn = paperType === "cream" ? 0.0025 : 0.002252;
  const spineIn = pages * spineMultiplierIn;
  const trimWidthIn = trimWidthMm / IN;
  const trimHeightIn = trimHeightMm / IN;

  const totalWidthIn = 2 * trimWidthIn + spineIn + 2 * bleedIn;
  const totalHeightIn = trimHeightIn + 2 * bleedIn;

  const spineMm = spineIn * IN;
  const totalWidthMm = totalWidthIn * IN;
  const totalHeightMm = totalHeightIn * IN;

  const spineTextAllowed = pages >= 80;

  return {
    pages,
    spineIn,
    spineMm,
    totalWidthIn,
    totalHeightIn,
    totalWidthMm,
    totalHeightMm,
    bleedIn,
    bleedMm: bleedIn * IN,
    spineTextAllowed,
    widthPx300: Math.round(totalWidthIn * 300),
    heightPx300: Math.round(totalHeightIn * 300),
  };
}
