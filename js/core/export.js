// js/core/export.js
import { createDoc } from "./svgDoc.js";
import { renderDocToSvgString } from "./svgRender.js";
import { bookLayout } from "./kdp.js";
import { encodeGrayPng, rgbaToGray } from "./grayPng.js";
import { mulberry32 } from "./prng.js";


// Traducciones para las páginas internas del libro
export const BOOK_TEXTS = {
  es: {
    belongsTitle: "Este libro pertenece a",
    welcomeTitle: "Bienvenido",
    welcomeText: "Este libro es una invitación a ralentizar el ritmo, soltar la prisa y dejarte llevar por el placer de colorear.\n\nCada página ha sido diseñada para ofrecerte un espacio de calma, con trazos claros y diseños que te guiarán sin exigirte.\n\nNo hay reglas. Colorea como quieras, cuando quieras. Lo importante es que disfrutes del proceso.\n\nQue estas páginas te traigan momentos de paz y creatividad.",
    reviewTitle: "¿Te ha gustado este libro?",
    reviewText: "Tu opinión nos ayuda a seguir creando.\n\nSi este libro te ha acompañado en momentos de calma y creatividad, te agradeceríamos que dejaras una reseña.\n\nCada reseña es un regalo para nosotros y una ayuda para otros amantes del coloreo que buscan su próximo libro.\n\n¡Gracias por colorear con nosotros!",
    copyrightPrefix: "Copyright ©",
    copyrightRights: "Todos los derechos reservados.",
    copyrightNotice: "Ninguna parte de esta publicación puede reproducirse, almacenarse en un sistema de recuperación o transmitida en cualquier forma o por cualquier medio, sin el permiso previo por escrito del editor.",
    defaultTitle: "Mandalas para Colorear",
    defaultQuote: "Respira y sonríe",
    colorTestTitle: "Prueba tus colores",
  },
  en: {
    belongsTitle: "This book belongs to",
    welcomeTitle: "Welcome",
    welcomeText: "This book is an invitation to slow down, let go of the rush, and lose yourself in the pleasure of coloring.\n\nEach page has been designed to offer you a space of calm, with clear lines and designs that will guide you without demanding.\n\nThere are no rules. Color however you like, whenever you like. What matters is that you enjoy the process.\n\nMay these pages bring you moments of peace and creativity.",
    reviewTitle: "Did you enjoy this book?",
    reviewText: "Your opinion helps us keep creating.\n\nIf this book has accompanied you in moments of calm and creativity, we would appreciate you leaving a review.\n\nEach review is a gift to us and a help to other coloring lovers looking for their next book.\n\nThank you for coloring with us!",
    copyrightPrefix: "Copyright ©",
    copyrightRights: "All rights reserved.",
    copyrightNotice: "No part of this publication may be reproduced, stored in a retrieval system, or transmitted in any form or by any means, without the prior written permission of the publisher.",
    defaultTitle: "Mandala Coloring Book",
    defaultQuote: "Breathe and smile",
    colorTestTitle: "Color Test",
  },
};

export function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  saveBlob(blob, filename);
}

/**
 * Convert SVG string to canvas image data URL
 */
export async function svgStringToImageData(svgString, widthPx, heightPx) {
  const canvas = await svgToCanvas(svgString, widthPx, heightPx);
  const url = canvas.toDataURL("image/png");
  canvas.width = canvas.height = 0;
  return url;
}

/**
 * Descarga un PNG del SVG, rasterizado con el lienzo del navegador (sin CDN ni WASM).
 * Si el equipo no admite un lienzo tan grande (Safari en iPhone/iPad limita a ~16 Mpx),
 * baja la resolución hasta que quepa y devuelve los DPI realmente usados.
 */
export async function downloadPng(filename, svgString, widthMm, heightMm, dpi = 300) {
  const { dpi: usedDpi, wPx, hPx } = fittingCanvas(widthMm, heightMm, dpi);
  // Tamaño explícito en píxeles: un SVG con width="100%" no tiene tamaño propio como imagen
  const sized = svgString.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    const clean = attrs.replace(/\s(width|height)="[^"]*"/g, "");
    return `<svg${clean} width="${wPx}" height="${hPx}">`;
  });
  const canvas = await svgToCanvas(sized, wPx, hPx);
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error("No se pudo crear el PNG"))), "image/png"));
  canvas.width = canvas.height = 0;
  saveBlob(blob, filename);
  return usedDpi;
}

/**
 * PDF de una página con el SVG a tamaño completo, en grises y sin transparencias (como el libro).
 */
export async function downloadPdf(filename, svgString, widthMm, heightMm, dpi = 300) {
  if (!window.jspdf || !window.jspdf.jsPDF) throw new Error("jsPDF no está cargado correctamente");
  const { dpi: usedDpi, wPx, hPx } = fittingCanvas(widthMm, heightMm, dpi);
  const canvas = await svgToCanvas(svgString, wPx, hPx);
  const png = await canvasToGrayPng(canvas);
  canvas.width = canvas.height = 0;
  const pdf = new window.jspdf.jsPDF({
    orientation: widthMm > heightMm ? "landscape" : "portrait",
    unit: "mm",
    format: [widthMm, heightMm],
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.addImage(png, "PNG", 0, 0, widthMm, heightMm, undefined, "NONE");
  pdf.save(filename);
  return usedDpi;
}

/**
 * Batch PDF Export (multiple mandalas per PDF)
 * options: { dpi, coverPage: { title, coverState } | null, pageNumbers, onProgress }
 */
export async function downloadBatchPdf(filename, states, generateFn, widthMm, heightMm, layout = "classic", quotes = [], options = {}) {
  try {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error("jsPDF no está cargado correctamente");
    }

    const { onProgress = null, coverPage = null, pageNumbers = false, signal = null } = options;
    const dpi = options.dpi ?? 300; // 150 DPI deja bordes dentados en impresión

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: widthMm > heightMm ? "landscape" : "portrait",
      unit: "mm",
      format: [widthMm, heightMm]
    });

    const margin = 12;

    const makeSvgEl = (state, w, h, mirrorX = false) => {
      const docData = { page: { wMm: w, hMm: h, marginMm: 5 }, defs: [], body: [] };
      generateFn(docData, state);

      const finalSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      finalSvg.setAttribute("width", w);
      finalSvg.setAttribute("height", h);
      finalSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);

      const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      docData.defs.forEach(d => defs.innerHTML += d);
      finalSvg.appendChild(defs);

      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      if (mirrorX) g.setAttribute("transform", `scale(-1, 1) translate(-${w}, 0)`);
      docData.body.forEach(b => g.innerHTML += b);
      finalSvg.appendChild(g);

      return finalSvg;
    };

    // Load custom font when needed for text rendering
    if (layout === "inspirational" || coverPage) {
      try {
        const response = await fetch("assets/sekaiwo/SekaiwoRegular.ttf");
        const fontArrayBuffer = await response.arrayBuffer();
        const fontBase64 = arrayBufferToBase64(fontArrayBuffer);
        doc.addFileToVFS("SekaiwoRegular.ttf", fontBase64);
        doc.addFont("SekaiwoRegular.ttf", "Sekaiwo", "normal");
      } catch (e) {
        console.warn("Could not load custom font, falling back to Times", e);
      }
    }

    const drawMandala = async (state, x, y, w, h, quote = null, mirrorX = false) => {
      const svgEl = makeSvgEl(state, w, h, mirrorX);
      const svgString = new XMLSerializer().serializeToString(svgEl);

      const pixelDensity = dpi / 25.4;
      const wPx = Math.ceil(w * pixelDensity);
      const hPx = Math.ceil(h * pixelDensity);

      const imageData = await svgStringToImageData(svgString, wPx, hPx);
      doc.addImage(imageData, "PNG", x, y, w, h);

      if (quote) {
        const textWidth = w * 0.8;
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.15);
        doc.line(x + w * 0.15, y + h + 5, x + w * 0.85, y + h + 5);

        const hasSekaiwo = doc.getFontList()["Sekaiwo"];
        doc.setFont(hasSekaiwo ? "Sekaiwo" : "times", hasSekaiwo ? "normal" : "italic");
        doc.setFontSize(hasSekaiwo ? 15 : 13);
        doc.setTextColor(30, 30, 30);

        const splitText = doc.splitTextToSize(quote.frase, textWidth);
        const lineHeight = hasSekaiwo ? 7 : 5.5;
        const textHeight = splitText.length * lineHeight;
        let textY = y + h + 13;

        doc.text(splitText, x + w / 2, textY, { align: "center", lineHeightFactor: 1.2 });
        textY += textHeight + 4;

        doc.setFontSize(10);
        doc.setFont("times", "normal");
        doc.setTextColor(110, 110, 110);

        let attribution = quote.autor || "Centro de Salud Integral Taoísta";
        if (!quote.autor && quote.linaje) {
          const linaje = quote.linaje.charAt(0).toUpperCase() + quote.linaje.slice(1);
          const categoria = quote.categoria
            ? " • " + quote.categoria.charAt(0).toUpperCase() + quote.categoria.slice(1)
            : "";
          attribution = linaje + categoria;
        }

        doc.text("— " + attribution + " —", x + w / 2, textY + 2, { align: "center" });
        doc.setTextColor(0, 0, 0);
      }
    };

    const yieldUI = () => new Promise(r => setTimeout(r, 0));

    const addPageNum = (num) => {
      if (!pageNumbers) return;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(160, 160, 160);
      doc.text(String(num), widthMm / 2, heightMm - 4, { align: "center" });
      doc.setTextColor(0, 0, 0);
    };

    let rendered = 0;
    let contentPage = 0;

    const report = async (label) => {
      onProgress?.(rendered, states.length, label);
      await yieldUI();
      if (signal?.aborted) {
        const err = new Error("Descarga cancelada por el usuario");
        err.name = "AbortError";
        throw err;
      }
    };

    // === Cover page ===
    if (coverPage) {
      const { title = "Mandalas para Colorear", coverState } = coverPage;
      const cs = coverState || states[0];
      const ms = Math.min(widthMm, heightMm) * 0.68;
      const mx = (widthMm - ms) / 2;
      const my = margin + 10;

      await drawMandala(cs, mx, my, ms, ms);

      const hasSekaiwo = doc.getFontList()["Sekaiwo"];
      doc.setFont(hasSekaiwo ? "Sekaiwo" : "times", "normal");
      doc.setFontSize(hasSekaiwo ? 22 : 20);
      doc.setTextColor(30, 30, 30);

      const ty = my + ms + 14;
      doc.setDrawColor(170, 170, 170);
      doc.setLineWidth(0.25);
      doc.line(widthMm * 0.2, ty - 7, widthMm * 0.8, ty - 7);
      doc.text(title, widthMm / 2, ty, { align: "center" });
      doc.setTextColor(0, 0, 0);

      doc.addPage();
      if (onProgress) { onProgress(0, states.length, "Portada lista..."); await yieldUI(); }
    }

    // === Content pages ===
    if (layout === "classic" || layout === "inspirational") {
      for (let i = 0; i < states.length; i++) {
        if (i > 0) doc.addPage();
        const quote = layout === "inspirational" ? (quotes[i % quotes.length] || null) : null;
        const size = Math.min(widthMm, heightMm) - margin * 3.5;
        const x = (widthMm - size) / 2;
        const y = (heightMm - size) / 2 - (quote ? 12 : 0);
        await drawMandala(states[i], x, y, size, size, quote);
        rendered++;
        contentPage++;
        addPageNum(contentPage);
        await report(`Página ${contentPage}`);
      }
    } else if (layout === "duo" || layout === "mirror") {
      const itemsPerPage = 2;
      for (let i = 0; i < states.length; i += itemsPerPage) {
        if (i > 0) doc.addPage();
        const size = (heightMm - margin * 3) / 2.2;
        for (let j = 0; j < itemsPerPage && (i + j) < states.length; j++) {
          const x = (widthMm - size) / 2;
          const y = margin + j * (size + margin * 2);
          const mirrorX = layout === "mirror" && j === 1;
          await drawMandala(states[i + j], x, y, size, size, null, mirrorX);
          rendered++;
          await report(`Mandala ${rendered} de ${states.length}`);
        }
        contentPage++;
        addPageNum(contentPage);
      }
    } else if (layout === "trio") {
      const itemsPerPage = 3;
      for (let i = 0; i < states.length; i += itemsPerPage) {
        if (i > 0) doc.addPage();
        const size = (heightMm - margin * 4) / 3.2;
        for (let j = 0; j < itemsPerPage && (i + j) < states.length; j++) {
          const x = (widthMm - size) / 2;
          const y = margin + j * (size + margin);
          await drawMandala(states[i + j], x, y, size, size);
          rendered++;
          await report(`Mandala ${rendered} de ${states.length}`);
        }
        contentPage++;
        addPageNum(contentPage);
      }
    } else if (layout === "collage") {
      const itemsPerPage = 4;
      for (let i = 0; i < states.length; i += itemsPerPage) {
        if (i > 0) doc.addPage();
        const size = (Math.min(widthMm, heightMm) - margin * 3) / 2;
        const startX = (widthMm - size * 2 - margin) / 2;
        const startY = (heightMm - size * 2 - margin) / 2;
        for (let j = 0; j < itemsPerPage && (i + j) < states.length; j++) {
          const col = j % 2;
          const row = Math.floor(j / 2);
          const x = startX + col * (size + margin);
          const y = startY + row * (size + margin);
          await drawMandala(states[i + j], x, y, size, size);
          rendered++;
          await report(`Mandala ${rendered} de ${states.length}`);
        }
        contentPage++;
        addPageNum(contentPage);
      }
    }

    doc.save(filename);
  } catch (error) {
    console.error("Batch PDF download failed:", error);
    throw error;
  }
}

/**
 * Páginas totales de un libro (incluye el relleno a número par que exige la imprenta).
 */
export function bookPageCount({ mandalas, blankBack = true, titlePage = true, copyrightPage = false, belongsPage = false, welcomePage = false, reviewPage = false, quotePage = false, colorTest = false, keepBack = [] }) {
  return bookLayout({ mandalas: mandalas + (colorTest ? 1 : 0), blankBack, titlePage, copyrightPage, belongsPage, welcomePage, reviewPage, quotePage, keepBack }).length;
}

// --- Rasterizado robusto -------------------------------------------------------------
// Dibujar de una vez un SVG complejo en un lienzo de 2550×3300 px (300 DPI) puede salir
// corrupto en algunos móviles (el rasterizador por GPU deja manchas negras enormes y
// franjas cortadas en sitios imprevistos). Tres defensas:
//  1. lienzo por CPU (willReadFrequently): no depende de la GPU del teléfono;
//  2. el SVG se dibuja por franjas de ≤ BAND_PX píxeles, en lugar de un lienzo gigante;
//  3. cada página se compara con una versión pequeña de sí misma; si difiere, se repite
//     con franjas más pequeñas y, si sigue mal, se avisa en vez de guardar un PDF dañado.
const BAND_PX = 2_000_000;
const VERIFY_SCALE = 8;       // la copia de control mide 1/8 por lado
const VERIFY_MIN_PX = 1_000_000; // por debajo de esto no hace falta controlar

const SVG_ROOT = /<svg\b[^>]*>/;

function svgViewBox(svg) {
  const root = SVG_ROOT.exec(svg)?.[0];
  const m = root && /\sviewBox="([^"]+)"/.exec(root);
  if (!m) return null;
  const v = m[1].trim().split(/[\s,]+/).map(Number);
  return v.length === 4 && v.every(Number.isFinite) && v[2] > 0 && v[3] > 0 ? v : null;
}

/** El mismo SVG, pero mostrando sólo la franja [f0, f1] de su alto y dibujado a wPx×hPx. */
export function cropSvg(svg, vb, wPx, hPx, f0 = 0, f1 = 1) {
  const [vx, vy, vw, vh] = vb;
  const attrs = ` width="${wPx}" height="${hPx}" viewBox="${vx} ${vy + vh * f0} ${vw} ${vh * (f1 - f0)}" preserveAspectRatio="none"`;
  return svg.replace(SVG_ROOT, (tag) =>
    tag.replace(/\s(?:width|height|viewBox|preserveAspectRatio)="[^"]*"/g, "").replace(/\s*\/?>$/, (end) => attrs + end));
}

function loadSvgImage(svgString) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svgString], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo rasterizar la página")); };
    img.src = url;
  });
}

/**
 * ¿Difiere la página grande de su copia de control? Compara píxel a píxel (en gris) y cuenta
 * los que cambian más de `thr` (0-1): una mancha negra que no está en la copia suma miles;
 * el antialiasing de las líneas finas, casi ninguno. Devuelve la fracción de píxeles distintos.
 */
export function mismatchFraction(a, b, thr = 0.6) {
  const n = Math.min(a.length, b.length) >> 2;
  let bad = 0;
  for (let i = 0; i < n; i++) if (Math.abs(a[i * 4] - b[i * 4]) > thr * 255) bad++;
  return n ? bad / n : 0;
}
export const MISMATCH_LIMIT = 0.0015; // 0,15 % de la página

async function drawBanded(svgString, vb, widthPx, heightPx, bandPx) {
  const canvas = blankCanvas(widthPx, heightPx);
  const ctx = canvas.getContext("2d");
  if (!vb) { // sin viewBox no se puede recortar: una sola pasada
    ctx.drawImage(await loadSvgImage(svgString), 0, 0, widthPx, heightPx);
    return canvas;
  }
  const rows = Math.max(1, Math.floor(bandPx / widthPx));
  for (let y0 = 0; y0 < heightPx; y0 += rows) {
    const y1 = Math.min(heightPx, y0 + rows);
    const img = await loadSvgImage(cropSvg(svgString, vb, widthPx, y1 - y0, y0 / heightPx, y1 / heightPx));
    ctx.drawImage(img, 0, y0, widthPx, y1 - y0);
  }
  return canvas;
}

async function controlPixels(svgString, vb, widthPx, heightPx) {
  const lw = Math.max(8, Math.round(widthPx / VERIFY_SCALE)), lh = Math.max(8, Math.round(heightPx / VERIFY_SCALE));
  const ref = blankCanvas(lw, lh);
  const rctx = ref.getContext("2d");
  rctx.drawImage(await loadSvgImage(vb ? cropSvg(svgString, vb, lw, lh) : svgString), 0, 0, lw, lh);
  return { lw, lh, data: rctx.getImageData(0, 0, lw, lh).data };
}

/**
 * Rasteriza un SVG en un canvas con fondo blanco, por franjas y comprobando el resultado.
 * Lanza un error si el navegador sigue dibujando la página corrupta tras repetirla.
 */
export async function svgToCanvas(svgString, widthPx, heightPx, { verify = true } = {}) {
  const vb = svgViewBox(svgString);
  const check = verify && vb && widthPx * heightPx >= VERIFY_MIN_PX;
  let ref = null;
  let lastFrac = 0;
  for (const bandPx of [BAND_PX, BAND_PX / 4, BAND_PX / 16]) {
    const canvas = await drawBanded(svgString, vb, widthPx, heightPx, bandPx);
    if (!check) return canvas;
    ref ||= await controlPixels(svgString, vb, widthPx, heightPx);
    const small = blankCanvas(ref.lw, ref.lh);
    const sctx = small.getContext("2d");
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(canvas, 0, 0, ref.lw, ref.lh);
    lastFrac = mismatchFraction(sctx.getImageData(0, 0, ref.lw, ref.lh).data, ref.data);
    small.width = small.height = 0;
    if (lastFrac <= MISMATCH_LIMIT) return canvas;
    canvas.width = canvas.height = 0;
    await new Promise(r => setTimeout(r, 50)); // deja que el navegador libere memoria
  }
  throw new Error(`El navegador dibujó la página con manchas (${(lastFrac * 100).toFixed(1)} % distinto de la copia de control). ` +
    "Baja la resolución a 150 DPI, cierra otras pestañas o crea el PDF en un ordenador.");
}

function blankCanvas(widthPx, heightPx) {
  const canvas = document.createElement("canvas");
  canvas.width = widthPx; canvas.height = heightPx;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }); // lienzo por CPU: no depende de la GPU
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, widthPx, heightPx);
  return canvas;
}

/** Lienzo para widthMm×heightMm a la mayor resolución (≤ dpi) que admite este equipo. */
function fittingCanvas(widthMm, heightMm, dpi) {
  const size = (d) => ({ dpi: d, wPx: Math.ceil(widthMm * d / 25.4), hPx: Math.ceil(heightMm * d / 25.4) });
  let fit = size(dpi);
  while (!canvasWorks(fit.wPx, fit.hPx) && fit.dpi > 72) fit = size(Math.max(72, Math.floor(fit.dpi * 0.75)));
  return fit;
}

/** ¿Puede el navegador dibujar en un lienzo de w×h? (Safari devuelve un lienzo vacío si no.) */
function canvasWorks(w, h) {
  try {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return false;
    ctx.fillStyle = "#000";
    ctx.fillRect(w - 1, h - 1, 1, 1);
    const ok = ctx.getImageData(w - 1, h - 1, 1, 1).data[3] === 255;
    c.width = c.height = 0; // libera la memoria en el acto
    return ok;
  } catch { return false; }
}

/** Canvas → PNG gris de 8 bits sin alfa (sin transparencias en el PDF). */
async function canvasToGrayPng(canvas) {
  const { data, width, height } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  return encodeGrayPng(rgbaToGray(data, width, height), width, height);
}

// Texto dibujado como imagen: KDP exige fuentes incrustadas y las fuentes estándar
// de jsPDF (Helvetica, Times) no se incrustan. Rasterizado, no hay fuente que incrustar.
// Fuente por defecto para textos del libro: serif clásica para impresión
// Georgia y Times New Roman están disponibles en todos los sistemas operativos
export const BOOK_FONT = "Georgia, 'Times New Roman', serif";

function drawTextBlock(ctx, text, { x, y, maxW, sizePx, weight = "normal", font = BOOK_FONT, color = "#000", lineGap = 1.25 }) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${Math.round(sizePx)}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = word; } else line = t;
    }
    lines.push(line);
  }
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * sizePx * lineGap));
  return y + lines.length * sizePx * lineGap;
}

// Dibuja una estrella de 5 puntas centrada en (cx, cy) con el tamaño dado
function drawStar(ctx, cx, cy, size) {
  const spikes = 5, outerR = size, innerR = size * 0.45;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
}

// Dibuja un motivo decorativo pequeño (para rellenar letras en página de frase)
function drawMotif(ctx, type, cx, cy, size, rng) {
  ctx.strokeStyle = "#333";
  ctx.lineWidth = size * 0.15;
  ctx.fillStyle = "#333";
  const r = size * 0.4;
  switch (type) {
    case "flower": {
      // Flor simple: 5 pétalos alrededor de un centro
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const px = cx + Math.cos(a) * r * 0.5;
        const py = cy + Math.sin(a) * r * 0.5;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "star":
      drawStar(ctx, cx, cy, r);
      break;
    case "heart": {
      // Corazón simple
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.3);
      ctx.bezierCurveTo(cx - r * 0.5, cy - r * 0.2, cx - r * 0.8, cy + r * 0.1, cx, cy + r * 0.6);
      ctx.bezierCurveTo(cx + r * 0.8, cy + r * 0.1, cx + r * 0.5, cy - r * 0.2, cx, cy + r * 0.3);
      ctx.stroke();
      break;
    }
    case "leaf": {
      // Hoja simple
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.3, r * 0.6, Math.PI / 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy + r * 0.2);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.2);
      ctx.stroke();
      break;
    }
    case "circle":
    default: {
      // Círculo con punto central
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/**
 * Libro completo para imprimir en Amazon KDP (tapa blanda, interior B/N, sin sangrado).
 * Orden: [título][copyright|blanco][prueba de color][blanco][m1][blanco][m2]…, siempre par.
 * opts: { preset, genOpts(i) -> opciones del generador, title, subtitle, author,
 *         titlePage, copyrightPage, copyrightText, colorTest, blankBack, blackBack, pageNumbers,
 *         dpi, marginMm, onProgress }
 * blackBack: el reverso de cada mandala lleva un panel negro dentro de los márgenes
 * (sin sangrado KDP no admite tinta hasta el corte). Oculta lo que traspase el marcador.
 */
export async function downloadBookPdf(filename, generateFn, count, opts) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    throw new Error("jsPDF no está cargado correctamente");
  }
  const {
    preset, genOpts, title: titleIn = "", subtitle = "", author = "",
    titlePage = true, copyrightPage = false, belongsPage = false, welcomePage = false, reviewPage = false,
    copyrightText = "", colorTest = false, language = "es", quotePage = false, quoteText = "",
    blankBack = true, blackBack = false, keepBack = [], pageNumbers = false, dpi = 300, onProgress = null, marginMm = 10, signal = null,
  } = opts;
  const t = BOOK_TEXTS[language] || BOOK_TEXTS.es;
  // Sin título, el de serie en el idioma del libro (un libro en inglés no lleva título en español)
  const title = String(titleIn || "").trim() || t.defaultTitle;

  const { wMm, hMm } = createDoc({ preset }).page;
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({
    orientation: wMm > hMm ? "landscape" : "portrait",
    unit: "mm",
    format: [wMm, hMm],
    compress: true,
    // Sin esto jsPDF declara las 14 fuentes estándar (no incrustadas) aunque no se usen,
    // y el revisor de KDP las marca como "fuentes no incrustadas".
    putOnlyUsedFonts: true,
  });
  pdf.setProperties({ title, author, creator: "Mandala Studio" });

  const pxPerMm = dpi / 25.4;
  const wPx = Math.ceil(wMm * pxPerMm);
  const hPx = Math.ceil(hMm * pxPerMm);
  // Algunos navegadores (Safari en iPhone/iPad) limitan el lienzo a ~16 Mpx y devuelven
  // una página en blanco sin avisar. Mejor fallar con un mensaje claro.
  if (!canvasWorks(wPx, hPx)) {
    throw new Error(`Este navegador no puede dibujar páginas de ${wPx}×${hPx} px (${dpi} DPI). Elige 300 DPI o usa un ordenador.`);
  }
  // La prueba de color ocupa el lugar de un mandala más (con su reverso)
  const layout = bookLayout({ mandalas: count + (colorTest ? 1 : 0), blankBack, titlePage, copyrightPage, belongsPage, welcomePage, reviewPage, quotePage, keepBack });
  const total = layout.length;
  const yieldUI = () => new Promise(r => setTimeout(r, 0));

  const numberCanvas = (canvas, n) => {
    if (!pageNumbers) return;
    const ctx = canvas.getContext("2d");
    // Dentro del margen inferior, que KDP considera zona segura (≥ 6.4 mm del corte)
    const y = hPx - Math.max(6.4, marginMm * 0.55) * pxPerMm;
    drawTextBlock(ctx, String(n), { x: wPx / 2, y, maxW: wPx, sizePx: 3 * pxPerMm, color: "#555" });
  };

  for (let p = 0; p < layout.length; p++) {
    if (signal?.aborted) {
      const err = new Error("Generación cancelada por el usuario");
      err.name = "AbortError";
      throw err;
    }
    const page = layout[p];
    const pageNo = p + 1;
    let canvas;
    let label;
    if (page.kind === "title") {
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const maxW = (wMm - 2 * marginMm - 10) * pxPerMm;
      let y = drawTextBlock(ctx, title, { x: wPx / 2, y: hPx * 0.4, maxW, sizePx: Math.min(wMm, hMm) / 11 * pxPerMm, weight: "bold" });
      if (subtitle) y = drawTextBlock(ctx, subtitle, { x: wPx / 2, y: y + 4 * pxPerMm, maxW, sizePx: 6 * pxPerMm });
      if (author) drawTextBlock(ctx, author, { x: wPx / 2, y: hPx * 0.8, maxW, sizePx: 5 * pxPerMm });
      label = "Hoja de título";
    } else if (page.kind === "copyright") {
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const year = new Date().getFullYear();
      const text = copyrightText ||
        `${t.copyrightPrefix} ${year} ${author || title}. ${t.copyrightRights}\n` +
        t.copyrightNotice;
      drawTextBlock(ctx, text, { x: wPx / 2, y: hPx * 0.7, maxW: (wMm - 2 * marginMm - 20) * pxPerMm, sizePx: 3.4 * pxPerMm, lineGap: 1.45 });
      label = "Página de derechos";
    } else if (page.kind === "belongs") {
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const maxW = (wMm - 2 * marginMm - 20) * pxPerMm;
      // Título decorativo con línea debajo
      drawTextBlock(ctx, t.belongsTitle, { x: wPx / 2, y: hPx * 0.35, maxW, sizePx: 7 * pxPerMm, weight: "bold" });
      // Línea para escribir el nombre (centrada, con decoraciones en los extremos)
      const lineY = hPx * 0.48;
      const lineW = maxW * 0.6;
      const lineX = (wPx - lineW) / 2;
      ctx.strokeStyle = "#333"; ctx.lineWidth = 0.8 * pxPerMm;
      ctx.beginPath(); ctx.moveTo(lineX, lineY); ctx.lineTo(lineX + lineW, lineY); ctx.stroke();
      // Pequeñas decoraciones en los extremos de la línea
      const dotR = 2 * pxPerMm;
      ctx.fillStyle = "#333";
      ctx.beginPath(); ctx.arc(lineX - dotR * 1.5, lineY, dotR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(lineX + lineW + dotR * 1.5, lineY, dotR, 0, Math.PI * 2); ctx.fill();
      // Pequeño mandala decorativo debajo
      ctx.strokeStyle = "#999"; ctx.lineWidth = 0.4 * pxPerMm;
      const cx = wPx / 2, cy = hPx * 0.62, r = 12 * pxPerMm;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, r * 0.35, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2); ctx.stroke();
      label = "Página «Pertenece a»";
    } else if (page.kind === "welcome") {
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const maxW = (wMm - 2 * marginMm - 20) * pxPerMm;
      drawTextBlock(ctx, t.welcomeTitle, { x: wPx / 2, y: hPx * 0.2, maxW, sizePx: 9 * pxPerMm, weight: "bold" });
      drawTextBlock(ctx, t.welcomeText, { x: wPx / 2, y: hPx * 0.35, maxW, sizePx: 4 * pxPerMm, lineGap: 1.6, color: "#333" });
      label = "Página de bienvenida";
    } else if (page.kind === "review") {
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const maxW = (wMm - 2 * marginMm - 20) * pxPerMm;
      drawTextBlock(ctx, t.reviewTitle, { x: wPx / 2, y: hPx * 0.25, maxW, sizePx: 7 * pxPerMm, weight: "bold" });
      drawTextBlock(ctx, t.reviewText, { x: wPx / 2, y: hPx * 0.4, maxW, sizePx: 4 * pxPerMm, lineGap: 1.6, color: "#333" });
      // Estrellas decorativas
      const starY = hPx * 0.72;
      const starSize = 5 * pxPerMm;
      ctx.fillStyle = "#333";
      for (let i = 0; i < 5; i++) {
        const sx = wPx / 2 + (i - 2) * starSize * 2.5;
        drawStar(ctx, sx, starY, starSize);
      }
      label = "Página de reseña";
    } else if (page.kind === "quote") {
      // Página de frase: letras de contorno para colorear. Una frase larga (las de los temas
      // pasan de 80 caracteres) se corta en varias líneas; antes iba en una sola, la letra
      // quedaba de ~4 mm con un contorno de 1,2 mm y se imprimía como una mancha negra.
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const raw = String(quoteText || t.defaultQuote || "Respira y sonríe").trim();
      const dash = raw.lastIndexOf(" — ");
      const phrase = dash > 0 ? raw.slice(0, dash).trim() : raw;
      const author = dash > 0 ? raw.slice(dash + 3).trim() : "";
      const maxTextW = (wMm - 2 * marginMm - 10) * pxPerMm;
      const maxTextH = (hMm - 2 * marginMm) * 0.6 * pxPerMm;
      const fontOf = (size) => `bold ${Math.round(size)}px ${BOOK_FONT}`;
      const words = phrase.split(/\s+/).filter(Boolean);
      const wrap = (size) => {
        ctx.font = fontOf(size);
        const lines = [];
        let line = "";
        for (const w of words) {
          const next = line ? `${line} ${w}` : w;
          if (line && ctx.measureText(next).width > maxTextW) { lines.push(line); line = w; }
          else line = next;
        }
        if (line) lines.push(line);
        return lines;
      };
      let fontSize = 28 * pxPerMm;
      let lines = wrap(fontSize);
      const LINE_H = 1.18;
      while (fontSize > 3 * pxPerMm &&
        (lines.some(l => ctx.measureText(l).width > maxTextW) || lines.length * fontSize * LINE_H > maxTextH)) {
        fontSize *= 0.92;
        lines = wrap(fontSize);
      }
      const font = fontOf(fontSize);
      const lineGap = fontSize * LINE_H;
      const authorSize = author ? Math.min(8 * pxPerMm, Math.max(4 * pxPerMm, fontSize * 0.4)) : 0;
      const blockH = lines.length * lineGap + (author ? authorSize * 2 : 0);
      const firstY = hPx / 2 - blockH / 2 + lineGap / 2;
      const lineY = (i) => firstY + i * lineGap;
      // Contorno proporcional a la letra: grueso en letra grande, fino pero imprimible en pequeña
      const outlineW = Math.max(0.35 * pxPerMm, Math.min(1.2 * pxPerMm, fontSize * 0.035));

      // Motivos dentro de las letras sólo si la letra es lo bastante grande para colorearlos
      if (fontSize >= 18 * pxPerMm) {
        const tempCanvas = document.createElement("canvas"); // transparente: la máscara son las letras
        tempCanvas.width = wPx; tempCanvas.height = hPx;
        const tempCtx = tempCanvas.getContext("2d");
        tempCtx.font = font;
        tempCtx.textAlign = "center";
        tempCtx.textBaseline = "middle";
        tempCtx.fillStyle = "#000";
        lines.forEach((l, i) => tempCtx.fillText(l, wPx / 2, lineY(i)));
        tempCtx.globalCompositeOperation = "source-in";
        tempCtx.fillStyle = "#fff";
        tempCtx.fillRect(0, 0, wPx, hPx);
        const motifSize = fontSize * 0.18;
        const motifs = ["flower", "star", "heart", "leaf", "circle"];
        const rng = mulberry32(phrase.length * 12345);
        const step = motifSize * 1.5;
        const x0 = wPx / 2 - maxTextW / 2, x1 = wPx / 2 + maxTextW / 2;
        const y0 = lineY(0) - fontSize * 0.8, y1 = lineY(lines.length - 1) + fontSize * 0.8;
        for (let y = y0; y <= y1; y += step) {
          for (let x = x0; x <= x1; x += step) {
            const jx = x + (rng() - 0.5) * motifSize * 0.4;
            const jy = y + (rng() - 0.5) * motifSize * 0.4;
            drawMotif(tempCtx, motifs[Math.floor(rng() * motifs.length)], jx, jy, motifSize, rng);
          }
        }
        ctx.drawImage(tempCanvas, 0, 0);
        tempCanvas.width = tempCanvas.height = 0;
      }

      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = outlineW;
      ctx.lineJoin = "round";
      lines.forEach((l, i) => ctx.strokeText(l, wPx / 2, lineY(i)));
      if (author) {
        ctx.font = `italic ${Math.round(authorSize)}px ${BOOK_FONT}`;
        ctx.fillStyle = "#000";
        ctx.fillText(`— ${author}`, wPx / 2, lineY(lines.length - 1) + lineGap / 2 + authorSize * 1.2);
      }
      label = "Página de frase";
    } else if (page.kind === "mandala" && colorTest && page.index === 0) {
      // Página para probar colores: 24 círculos en rejilla
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const usableW = wMm - 2 * marginMm - 10, cols = 4, rows = 6;
      const cell = Math.min(usableW / cols, (hMm - 2 * marginMm - 40) / rows);
      const x0 = (wMm - cell * cols) / 2, y0 = marginMm + 30;
      drawTextBlock(ctx, t.colorTestTitle || "Prueba tus colores", { x: wPx / 2, y: (marginMm + 18) * pxPerMm, maxW: usableW * pxPerMm, sizePx: 7 * pxPerMm, weight: "bold" });
      ctx.strokeStyle = "#000"; ctx.lineWidth = 0.5 * pxPerMm;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        ctx.beginPath();
        ctx.arc((x0 + (c + 0.5) * cell) * pxPerMm, (y0 + (r + 0.5) * cell) * pxPerMm, cell * 0.38 * pxPerMm, 0, Math.PI * 2);
        ctx.stroke();
      }
      label = "Prueba de color";
    } else if (page.kind === "mandala") {
      const i = page.index - (colorTest ? 1 : 0);
      const doc = createDoc({ preset, seed: i, marginMm });
      const o = genOpts(i);
      doc.seed = o.seed >>> 0;
      generateFn(doc, o);
      canvas = await svgToCanvas(renderDocToSvgString(doc), wPx, hPx);
      numberCanvas(canvas, pageNo);
      label = `Mandala ${i + 1} de ${count}`;
    } else if (blackBack && p > 0 && layout[p - 1].kind === "mandala") {
      // Reverso de un mandala: panel negro dentro de la zona segura
      canvas = blankCanvas(wPx, hPx);
      const ctx = canvas.getContext("2d");
      const m = marginMm * pxPerMm, r = 4 * pxPerMm;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(m, m, wPx - 2 * m, hPx - 2 * m, r);
      else ctx.rect(m, m, wPx - 2 * m, hPx - 2 * m);
      ctx.fill();
      label = "Reverso negro";
    } else {
      label = "Página en blanco";
    }

    if (p > 0) pdf.addPage([wMm, hMm]);
    if (canvas) pdf.addImage(await canvasToGrayPng(canvas), "PNG", 0, 0, wMm, hMm, undefined, "NONE");
    if (onProgress) {
      onProgress(pageNo, total, label);
      await yieldUI();
      if (signal?.aborted) {
        const err = new Error("Generación cancelada por el usuario");
        err.name = "AbortError";
        throw err;
      }
    }
  }

  pdf.save(filename);
  return { pages: total, wMm, hMm };
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

export function flattenSvgElement(svgEl) {
  const idMap = new Map();
  svgEl.querySelectorAll("[id]").forEach((el) => idMap.set(el.getAttribute("id"), el));

  const uses = Array.from(svgEl.querySelectorAll("use"));
  for (const use of uses) {
    const href = use.getAttribute("href") || use.getAttribute("xlink:href");
    if (!href || !href.startsWith("#")) continue;

    const ref = idMap.get(href.slice(1));
    if (!ref) continue;

    const clone = ref.cloneNode(true);

    // Evita IDs duplicados (MUY importante para impresión/conversión)
    stripIdsDeep(clone);

    // Aplica transform del <use>
    const tUse = use.getAttribute("transform");
    const tClone = clone.getAttribute("transform");
    if (tUse && tClone) clone.setAttribute("transform", `${tUse} ${tClone}`);
    else if (tUse) clone.setAttribute("transform", tUse);

    use.replaceWith(clone);
  }

  return svgEl;
}

function stripIdsDeep(node) {
  if (node.nodeType !== 1) return;
  if (node.hasAttribute("id")) node.removeAttribute("id");
  const all = node.querySelectorAll?.("[id]");
  if (all && all.length) all.forEach(el => el.removeAttribute("id"));
}

function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}
