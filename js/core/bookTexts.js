// js/core/bookTexts.js
// Textos del libro que se pueden editar. El editor los trae ya escritos y guarda sólo lo que
// cambia: { common: {...}, es: {...}, en: {...} }. Si se borra un texto de contenido vuelve el de
// serie; los datos de contacto y la dedicatoria, vacíos, sencillamente no se imprimen.
// Sin DOM: lo usan el editor, el PDF, los proyectos y las pruebas.
import { PAGE_TEXTS } from "./pageTexts.js";

// Textos de serie de las páginas de texto (título, derechos, bienvenida…), por idioma
export const BOOK_TEXTS = {
  es: {
    defaultTitle: "Mandalas para Colorear",
    copyrightPrefix: "Copyright ©",
    authorPrefix: "Autoría:",
    contactPrefix: "Contacto:",
    copyrightNotice: "Todos los derechos reservados. Ninguna parte de esta publicación puede reproducirse, almacenarse en un sistema de recuperación ni transmitirse en ninguna forma ni por ningún medio sin el permiso previo por escrito del editor.",
    belongsTitle: "Este libro pertenece a",
    welcomeTitle: "Bienvenido",
    welcomeText: "Este libro es una invitación a ralentizar el ritmo, soltar la prisa y dejarte llevar por el placer de colorear.\n\nCada página ha sido diseñada para ofrecerte un espacio de calma, con trazos claros y diseños que te guiarán sin exigirte.\n\nNo hay reglas. Colorea como quieras, cuando quieras. Lo importante es que disfrutes del proceso.\n\nQue estas páginas te traigan momentos de paz y creatividad.",
    colorTestTitle: "Prueba tus colores",
    reviewTitle: "¿Te ha gustado este libro?",
    reviewText: "Tu opinión nos ayuda a seguir creando.\n\nSi este libro te ha acompañado en momentos de calma y creatividad, te agradeceríamos que dejaras una reseña.\n\nCada reseña es un regalo para nosotros y una ayuda para otros amantes del coloreo que buscan su próximo libro.\n\n¡Gracias por colorear con nosotros!",
    defaultQuote: "Respira y sonríe",
  },
  en: {
    defaultTitle: "Mandala Coloring Book",
    copyrightPrefix: "Copyright ©",
    authorPrefix: "Author:",
    contactPrefix: "Contact:",
    copyrightNotice: "All rights reserved. No part of this publication may be reproduced, stored in a retrieval system, or transmitted in any form or by any means, without the prior written permission of the publisher.",
    belongsTitle: "This book belongs to",
    welcomeTitle: "Welcome",
    welcomeText: "This book is an invitation to slow down, let go of the rush, and lose yourself in the pleasure of coloring.\n\nEach page has been designed to offer you a space of calm, with clear lines and designs that will guide you without demanding.\n\nThere are no rules. Color however you like, whenever you like. What matters is that you enjoy the process.\n\nMay these pages bring you moments of peace and creativity.",
    colorTestTitle: "Color Test",
    reviewTitle: "Did you enjoy this book?",
    reviewText: "Your opinion helps us keep creating.\n\nIf this book has accompanied you in moments of calm and creativity, we would appreciate you leaving a review.\n\nEach review is a gift to us and a help to other coloring lovers looking for their next book.\n\nThank you for coloring with us!",
    defaultQuote: "Breathe and smile",
  },
};

const CHAPTER_KEYS = Object.keys(PAGE_TEXTS.es.chapterTitles);
const chapterField = (key) => `chapter_${key}`;

// Las páginas con texto, en el orden del libro, y sus campos. `toggle` es la casilla de «Páginas
// extra» que la incluye; `source`, un campo del panel que el editor refleja; `common`, un dato que
// no depende del idioma; `optional`, un texto que vacío no se imprime.
export const TEXT_PAGES = [
  { id: "title", name: "Título", toggle: "bookTitlePage", fields: [
    { key: "title", label: "Título", source: "bookTitle", max: 80 },
    { key: "subtitle", label: "Subtítulo (opcional)", source: "bookSubtitle", max: 120 },
    { key: "author", label: "Autor o sello (opcional)", source: "bookAuthor", max: 60 },
  ] },
  { id: "copyright", name: "Derechos", toggle: "bookCopyright", fields: [
    { key: "publisher", label: "Titular de los derechos o editorial", common: true, optional: true, max: 80, placeholder: "Vacío: el autor o, si no hay, el título" },
    { key: "year", label: "Año", common: true, optional: true, max: 9, placeholder: "Este año" },
    { key: "copyrightNotice", label: "Aviso de derechos", rows: 5, max: 700 },
    { key: "email", label: "Correo de contacto (opcional)", common: true, optional: true, max: 80, placeholder: "Vacío: no se imprime" },
    { key: "web", label: "Web o redes (opcional)", common: true, optional: true, max: 80, placeholder: "Vacío: no se imprime" },
  ] },
  { id: "belongs", name: "Pertenece a", toggle: "bookBelongsPage", fields: [
    { key: "belongsTitle", label: "Encabezado", max: 60 },
    { key: "dedication", label: "Dedicatoria o mensaje (opcional)", rows: 4, optional: true, max: 300, placeholder: "Va debajo de la línea para el nombre" },
  ] },
  { id: "welcome", name: "Bienvenida", toggle: "bookWelcomePage", fields: [
    { key: "welcomeTitle", label: "Título", max: 60 },
    { key: "welcomeText", label: "Texto", rows: 10, max: 1200 },
  ] },
  { id: "colorTest", name: "Prueba de color", toggle: "bookColorTest", fields: [
    { key: "colorTestTitle", label: "Título", max: 60 },
  ] },
  { id: "chapter", name: "Capítulos", toggle: "bookChapters", special: "chapter", missing: "Este libro no lleva capítulos.", fields: CHAPTER_KEYS.map(k => ({
    key: chapterField(k), label: PAGE_TEXTS.es.chapterTitles[k], max: 60, chapter: k })) },
  { id: "mystery", name: "Misteriosos", special: "mystery", missing: "Este libro no lleva mandalas misteriosos: elige cuántos en «Páginas extra» (se ve con la opción «Todas»).", fields: [
    { key: "mysteryHint", label: "Instrucción al pie de cada mandala misterioso", rows: 3, max: 140 },
    { key: "solutionsTitle", label: "Título de la página de soluciones", max: 60, special: "solutions" },
  ] },
  { id: "mural", name: "Mural", special: "mural", missing: "Este libro no lleva mural: elígelo en «Páginas extra» (se ve con la opción «Todas»).", fields: [
    { key: "muralGuideTitle", label: "Título de la hoja guía", max: 60 },
  ] },
  { id: "review", name: "Reseña", toggle: "bookReviewPage", fields: [
    { key: "reviewTitle", label: "Título", max: 80 },
    { key: "reviewText", label: "Texto", rows: 8, max: 900 },
  ] },
];

const FIELDS = new Map(TEXT_PAGES.flatMap(p => p.fields).filter(f => !f.source).map(f => [f.key, f]));
export const TEXT_LANGS = Object.keys(BOOK_TEXTS);
const langOf = (lang) => (BOOK_TEXTS[lang] ? lang : "es");

// Caracteres que un SVG (XML) no admite; llegan al pegar desde otros programas
const clean = (v) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").trim();

/** Texto de serie de un campo ("" si es opcional). */
export function defaultText(key, lang = "es") {
  const f = FIELDS.get(key), L = langOf(lang);
  if (!f || f.optional) return "";
  if (f.chapter) return PAGE_TEXTS[L].chapterTitles[f.chapter];
  return BOOK_TEXTS[L][key] ?? PAGE_TEXTS[L][key] ?? "";
}

/** Texto que se imprime: el del usuario o, si no hay, el de serie. */
export function textOf(edits, key, lang = "es") {
  const f = FIELDS.get(key);
  return edits?.[f?.common ? "common" : langOf(lang)]?.[key] || defaultText(key, lang);
}

/** Copia de los cambios con un campo nuevo. Vacío o igual al de serie: deja de ser un cambio. */
export function setText(edits, key, lang, value) {
  const f = FIELDS.get(key), out = sanitizeTexts(edits);
  if (!f) return out;
  const scope = f.common ? "common" : langOf(lang), v = clean(value).slice(0, f.max);
  if (!v || v === defaultText(key, lang)) { if (out[scope]) delete out[scope][key]; }
  else (out[scope] ??= {})[key] = v;
  if (out[scope] && !Object.keys(out[scope]).length) delete out[scope];
  return out;
}

/** Cambios leídos de un proyecto o del navegador: sólo campos conocidos, limpios y con tope. */
export function sanitizeTexts(edits) {
  const out = {};
  if (!edits || typeof edits !== "object") return out;
  for (const scope of ["common", ...TEXT_LANGS]) {
    const src = edits[scope];
    if (!src || typeof src !== "object") continue;
    for (const [key, f] of FIELDS) {
      if (!!f.common !== (scope === "common") || typeof src[key] !== "string") continue;
      const v = clean(src[key]).slice(0, f.max);
      if (v) (out[scope] ??= {})[key] = v;
    }
  }
  return out;
}

/** Todos los textos de las páginas de texto, resueltos para un idioma. */
export function resolveTexts(edits, lang = "es") {
  const out = { ...BOOK_TEXTS[langOf(lang)] };
  for (const key of FIELDS.keys()) out[key] = textOf(edits, key, lang);
  return out;
}

/** Cambios que afectan a los textos dibujados dentro del SVG: segundo argumento de pageTexts(). */
export function pageTextEdits(edits, lang = "es") {
  const own = edits?.[langOf(lang)] || {}, out = {}, chapterTitles = {};
  for (const k of CHAPTER_KEYS) if (own[chapterField(k)]) chapterTitles[k] = own[chapterField(k)];
  for (const k of ["mysteryHint", "solutionsTitle", "muralGuideTitle"]) if (own[k]) out[k] = own[k];
  if (Object.keys(chapterTitles).length) out.chapterTitles = chapterTitles;
  return Object.keys(out).length ? out : null;
}

/** Cuántos textos ha cambiado el usuario en el idioma del libro. */
export const countTextEdits = (edits, lang = "es") =>
  Object.keys(edits?.common || {}).length + Object.keys(edits?.[langOf(lang)] || {}).length;
