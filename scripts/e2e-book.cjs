// Prueba de punta a punta: abre la app en Chromium, pide un libro de 28 mandalas, guarda el PDF
// y comprueba el aviso final, el número de páginas y que la app no dio errores.
// Los archivos de la app se sirven desde la propia prueba (sin servidor ni red).
//   npm run e2e            (español e inglés)
//   node scripts/e2e-book.cjs <carpeta de salida> [es|en]
// Requiere Playwright con Chromium (en los entornos de Claude Code ya viene instalado).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ico": "image/x-icon", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const serve = (route, file) => {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: "no" });
  route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file), headers: { "access-control-allow-origin": "*" } });
};
(async () => {
  const out = process.argv[2] || fs.mkdtempSync(path.join(require("os").tmpdir(), "mandala-e2e-")), lang = process.argv[3] || "es";
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error" && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  p.on("pageerror", (e) => errs.push("PAGEERROR " + e.message.slice(0, 200)));
  await p.route("http://app.local/**", (r) => { const u = new URL(r.request().url()); serve(r, path.join(ROOT, decodeURIComponent(u.pathname))); });
  await p.goto("http://app.local/index.html", { waitUntil: "load" });
  await p.waitForFunction(() => !!customElements.get("sl-button") && !!window.jspdf, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  // Pestaña del libro, 28 mandalas, idioma
  await p.click('#mainNav [data-panel="libro"]');
  // Tocar otra tarjeta de tema cambia también las ilustraciones y el título, no sólo la tarjeta
  for (const [key, title] of [["mexico", "México"], ["egipto", "Egipto"], ["none", ""]]) {
    await p.evaluate((k) => document.querySelector(`[data-theme-card="${k}"]`).click(), key);
    await p.waitForTimeout(300);
    await p.waitForFunction(() => !document.getElementById("btnApplyThemePackage").loading, null, { timeout: 60000 });
    await p.waitForTimeout(500);
    const now = await p.evaluate(() => ({ title: document.getElementById("bookTitle").value, n: document.querySelectorAll("#medallionList img").length }));
    if ((title && lang === "es" && !now.title.includes(title)) || (!title && now.title) || (key === "none") !== (now.n === 0)) errs.push(`tema ${key}: ${JSON.stringify(now)}`);
  }
  await p.evaluate((lang) => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new CustomEvent("sl-change", { bubbles: true })); el.dispatchEvent(new CustomEvent("sl-input", { bubbles: true })); };
    set("bookPages", "28"); set("bookLanguage", lang);
  }, lang);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/e2e_libro_${lang}.png` });
  // La hoja grande enseña las páginas del libro: se pasan y se cambian desde ahí
  const view = () => p.evaluate(() => ({ pos: document.getElementById("bookPos").textContent, svg: document.getElementById("stage").innerHTML }));
  const v1 = await view();
  await p.click("#bookNext"); await p.waitForTimeout(400);
  const v2 = await view();
  await p.click("#bookSwap"); await p.waitForTimeout(600);
  const v3 = await view();
  // Edición final: quitar una página acorta el libro, y deshacer la devuelve
  const total = (v) => +v.pos.match(/de (\d+)/)[1];
  await p.click("#bookDrop"); await p.waitForTimeout(500);
  const v4 = await view();
  await p.click("#bookUndo"); await p.waitForTimeout(500);
  const v5 = await view();
  await p.click("#bookDrop"); await p.waitForTimeout(500);
  const editOk = total(v4) === total(v3) - 1 && total(v5) === total(v3) && v5.svg === v3.svg;
  const previewOk = /^Dibujo 1 de \d+$/.test(v1.pos) && /^Dibujo 2 de /.test(v2.pos) && v1.svg !== v2.svg && v2.svg !== v3.svg && v3.pos === v2.pos;
  const t0 = Date.now();
  const dl = p.waitForEvent("download", { timeout: 240000 });
  await p.evaluate(() => document.getElementById("downloadBook").click());
  const d = await dl;
  const file = `${out}/libro_${lang}.pdf`;
  await d.saveAs(file);
  await p.waitForTimeout(1500);
  const toasts = await p.evaluate(() => [...document.querySelectorAll("sl-alert")].map((a) => a.textContent.trim().replace(/\s+/g, " ").slice(0, 240)));
  console.log(JSON.stringify({ nombre: d.suggestedFilename(), MB: +(fs.statSync(file).size / 1e6).toFixed(1), segundos: Math.round((Date.now() - t0) / 1000) }));
  console.log("avisos:", JSON.stringify(toasts.slice(-3)));
  console.log("errores de la app:", JSON.stringify(errs.slice(0, 8)));
  await p.screenshot({ path: `${out}/e2e_fin_${lang}.png` });
  await b.close();
  // Criterios: sin errores de la app, aviso final «Listo para KDP», sin páginas flojas, PDF real
  const last = toasts.at(-1) || "";
  const problems = [];
  if (!previewOk) problems.push(`la vista previa del libro no pasa o no cambia páginas (${v1.pos} → ${v2.pos})`);
  if (!editOk) problems.push(`quitar o deshacer una página no funciona (${v3.pos} → ${v4.pos} → ${v5.pos})`);
  if (errs.length) problems.push("la app dio errores en consola");
  if (!/Libro creado \((\d+) páginas\)/.test(last)) problems.push("no apareció el aviso «Libro creado»");
  if (!/Listo para KDP/.test(last)) problems.push("el aviso final no dice «Listo para KDP»");
  if (!/ninguna floja/.test(last)) problems.push("el control de calidad dejó páginas flojas");
  if (fs.statSync(file).size < 2e6 || fs.readFileSync(file).subarray(0, 5).toString() !== "%PDF-") problems.push("el PDF no es válido");
  if (problems.length) { console.error("FALLO:", problems.join("; ")); process.exit(1); }
  console.log(`OK (${lang}): ${file}`);
})().catch((e) => { console.error("FALLO", e.message.slice(0, 400)); process.exit(1); });
