// js/core/textPages.js
// Dibuja en un lienzo las páginas de texto del libro. Lo usan el PDF y la vista previa del editor
// de textos: lo que se ve al escribir es lo que se imprime. Un texto largo reduce su letra hasta
// caber en su hueco; nunca invade el margen ni otro elemento.

// Texto dibujado como imagen: KDP exige fuentes incrustadas y las estándar de jsPDF no se
// incrustan. Georgia y Times New Roman están en todos los sistemas operativos.
export const BOOK_FONT = "Georgia, 'Times New Roman', serif";

const setFont = (ctx, sizePx, weight, font, italic) => { ctx.font = `${italic ? "italic " : ""}${weight} ${Math.round(sizePx * 100) / 100}px ${font}`; };

/** Líneas que caben en maxW con la letra puesta en ctx. Una palabra más ancha queda sola. */
function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = word; } else line = t;
    }
    lines.push(line);
  }
  return lines;
}

/** Mayor letra (≤ sizePx) con la que el texto cabe en maxW × maxH, y sus líneas. */
export function fitText(ctx, text, { maxW, maxH = Infinity, sizePx, weight = "normal", font = BOOK_FONT, lineGap = 1.25, italic = false }) {
  let size = sizePx, lines;
  for (let i = 0; i < 80; i++) {
    setFont(ctx, size, weight, font, italic);
    lines = wrap(ctx, text, maxW);
    if (lines.length * size * lineGap <= maxH && lines.every(l => ctx.measureText(l).width <= maxW)) break;
    size *= 0.96;
  }
  return { size, lines, height: lines.length * size * lineGap };
}

/** Bloque centrado en x cuya primera línea base es y. Devuelve la y de la línea siguiente. */
export function drawTextBlock(ctx, text, { x, y, color = "#000", ...o }) {
  const { size, lines } = fitText(ctx, text, o), step = size * (o.lineGap ?? 1.25);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * step));
  return y + lines.length * step;
}

/** Estrella de 5 puntas centrada en (cx, cy). */
export function drawStar(ctx, cx, cy, size) {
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

/** Mandala de portadilla: coronas de pétalos de fuera adentro; cada una tapa a la anterior. */
function drawOrnament(ctx, cx, cy, r, lineW) {
  ctx.strokeStyle = "#000"; ctx.fillStyle = "#fff"; ctx.lineWidth = lineW; ctx.lineJoin = "round";
  const ring = (n, r0, r1, w, off = 0) => {
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(((i + off) / n) * Math.PI * 2);
      for (const k of [1, 0.55]) { // pétalo y su eco
        const a = -r * (r0 + (1 - k) * (r1 - r0) * 0.35), b = -r * (r1 - (1 - k) * (r1 - r0) * 0.45), h = b - a, x = r * w * k;
        ctx.beginPath(); ctx.moveTo(0, a);
        ctx.bezierCurveTo(x * 1.2, a + h * 0.3, x, a + h * 0.75, 0, b);
        ctx.bezierCurveTo(-x, a + h * 0.75, -x * 1.2, a + h * 0.3, 0, a);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  };
  const circle = (x, y, rr) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
  const beads = (n, at, rr, off = 0) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * Math.PI * 2; circle(cx + Math.sin(a) * r * at, cy - Math.cos(a) * r * at, r * rr); } };
  ring(16, 0.55, 0.94, 0.12, 0.5);
  ring(16, 0.5, 1, 0.12);
  circle(cx, cy, r * 0.62); circle(cx, cy, r * 0.5);
  beads(24, 0.56, 0.035);
  ring(8, 0.12, 0.47, 0.13, 0.5);
  ring(8, 0.1, 0.47, 0.13);
  circle(cx, cy, r * 0.16); circle(cx, cy, r * 0.08);
}

/** Texto completo de la página de derechos. */
export function copyrightLines(t, { title = "", author = "" } = {}, year = new Date().getFullYear()) {
  const holder = t.publisher || author || title;
  return [
    `${t.copyrightPrefix} ${t.year || year} ${holder}`.trim(),
    ...(author && t.publisher && t.publisher !== author ? [`${t.authorPrefix} ${author}`] : []),
    t.copyrightNotice,
    ...(t.email ? [`${t.contactPrefix} ${t.email}`] : []),
    ...(t.web ? [t.web] : []),
  ].join("\n");
}

/**
 * Dibuja una página de texto: kind = title | copyright | belongs | welcome | review | colorTest.
 * page: { wMm, hMm, marginMm, pxPerMm }; book: { title, subtitle, author, texts } (texts, de resolveTexts).
 */
export function drawTextPage(ctx, kind, { wMm, hMm, marginMm, pxPerMm }, { title = "", subtitle = "", author = "", texts: t }) {
  const wPx = ctx.canvas.width, hPx = ctx.canvas.height, x = wPx / 2, mm = pxPerMm;
  const maxW = (wMm - 2 * marginMm - 20) * mm, wideW = (wMm - 2 * marginMm - 10) * mm, bottom = hPx - marginMm * mm;
  if (kind === "title") {
    // Mandala arriba y título debajo; el radio deja libres el margen y la primera línea
    const sizePx = Math.min(wMm, hMm) / 11 * mm, top = marginMm * mm + 4 * mm, floor = hPx * 0.57 - sizePx * 1.4;
    const r = Math.min(wPx * 0.3, (floor - top) / 2);
    drawOrnament(ctx, x, floor - r, r, 0.45 * mm);
    const y = drawTextBlock(ctx, title || t.defaultTitle, { x, y: hPx * 0.57, maxW: wideW, maxH: hPx * 0.13, sizePx, weight: "bold" });
    if (subtitle) drawTextBlock(ctx, subtitle, { x, y: y + 4 * mm, maxW: wideW, maxH: hPx * 0.77 - y - 4 * mm, sizePx: 6 * mm });
    if (author) drawTextBlock(ctx, author, { x, y: hPx * 0.8, maxW: wideW, maxH: bottom - hPx * 0.8, sizePx: 5 * mm });
  } else if (kind === "copyright") {
    // Empieza al 70 % de la hoja; un texto largo crece hacia arriba
    const o = { maxW, maxH: hPx - 2 * marginMm * mm - 8 * mm, sizePx: 3.4 * mm, lineGap: 1.45 };
    const text = copyrightLines(t, { title: title || t.defaultTitle, author }), { height } = fitText(ctx, text, o);
    drawTextBlock(ctx, text, { ...o, x, y: Math.min(hPx * 0.7, bottom - height) });
  } else if (kind === "belongs") {
    // El encabezado crece hacia arriba: la línea para el nombre no se mueve
    const head = { maxW, maxH: hPx * 0.2, sizePx: 7 * mm, weight: "bold" }, { height, size } = fitText(ctx, t.belongsTitle, head);
    drawTextBlock(ctx, t.belongsTitle, { ...head, x, y: hPx * 0.35 - height + size * 1.25 });
    const lineY = hPx * 0.48, lineW = maxW * 0.6, lineX = (wPx - lineW) / 2, dotR = 2 * mm;
    ctx.strokeStyle = "#333"; ctx.lineWidth = 0.8 * mm;
    ctx.beginPath(); ctx.moveTo(lineX, lineY); ctx.lineTo(lineX + lineW, lineY); ctx.stroke();
    ctx.fillStyle = "#333";
    for (const cx of [lineX - dotR * 1.5, lineX + lineW + dotR * 1.5]) { ctx.beginPath(); ctx.arc(cx, lineY, dotR, 0, Math.PI * 2); ctx.fill(); }
    if (t.dedication) {
      const top = hPx * 0.57;
      drawTextBlock(ctx, t.dedication, { x, y: top, maxW, maxH: bottom - top, sizePx: 4.8 * mm, lineGap: 1.5, italic: true, color: "#333" });
    } else {
      // Sin dedicatoria, un pequeño mandala decorativo
      ctx.strokeStyle = "#999"; ctx.lineWidth = 0.4 * mm;
      const cy = hPx * 0.62, r = 12 * mm;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, r * 0.35, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, cy, r * 0.25, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (kind === "welcome") {
    drawTextBlock(ctx, t.welcomeTitle, { x, y: hPx * 0.2, maxW, maxH: hPx * 0.12, sizePx: 9 * mm, weight: "bold" });
    drawTextBlock(ctx, t.welcomeText, { x, y: hPx * 0.35, maxW, maxH: bottom - hPx * 0.35, sizePx: 4 * mm, lineGap: 1.6, color: "#333" });
  } else if (kind === "review") {
    const starY = hPx * 0.72, starSize = 5 * mm;
    drawTextBlock(ctx, t.reviewTitle, { x, y: hPx * 0.25, maxW, maxH: hPx * 0.12, sizePx: 7 * mm, weight: "bold" });
    drawTextBlock(ctx, t.reviewText, { x, y: hPx * 0.4, maxW, maxH: starY - starSize - hPx * 0.4, sizePx: 4 * mm, lineGap: 1.6, color: "#333" });
    ctx.fillStyle = "#333";
    for (let i = 0; i < 5; i++) drawStar(ctx, x + (i - 2) * starSize * 2.5, starY, starSize);
  } else if (kind === "colorTest") {
    // 24 círculos en rejilla
    const usableW = wMm - 2 * marginMm - 10, cols = 4, rows = 6;
    const cell = Math.min(usableW / cols, (hMm - 2 * marginMm - 40) / rows);
    const x0 = (wMm - cell * cols) / 2, y0 = marginMm + 30;
    drawTextBlock(ctx, t.colorTestTitle, { x, y: (marginMm + 18) * mm, maxW: usableW * mm, maxH: 10 * mm, sizePx: 7 * mm, weight: "bold" });
    ctx.strokeStyle = "#000"; ctx.lineWidth = 0.5 * mm;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      ctx.beginPath();
      ctx.arc((x0 + (c + 0.5) * cell) * mm, (y0 + (r + 0.5) * cell) * mm, cell * 0.38 * mm, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
