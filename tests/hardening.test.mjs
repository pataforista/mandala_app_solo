// Guardias de la revisión de diciembre de 2026: favoritos sin CDN, avisos sin HTML y portapapeles.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { saveToFavorites, getFavorites, deleteFavorite } from "../js/core/storage.js";

test("favoritos: guardar, leer y borrar sin librerías externas", async () => {
  const a = await saveToFavorites({ seed: 1, styleMode: "floral" }, null);
  await new Promise((r) => setTimeout(r, 2));
  const b = await saveToFavorites({ seed: 2, styleMode: "celtico" }, "data:image/png;base64,AA");
  let favs = await getFavorites();
  assert.deepEqual(favs.map((f) => f.state.seed), [2, 1], "el más reciente va primero");
  await deleteFavorite(a.id);
  favs = await getFavorites();
  assert.deepEqual(favs.map((f) => f.id), [b.id]);
  const code = fs.readFileSync("js/core/storage.js", "utf8");
  assert.ok(!/import\(\s*['"]https?:/.test(code), "storage.js no debe cargar módulos desde la red");
});

test("avisos y lista de proyectos no interpretan nombres como HTML", () => {
  const app = fs.readFileSync("js/app.js", "utf8");
  const toast = app.slice(app.indexOf("export function showToast"), app.indexOf("export async function copyText"));
  assert.ok(!/innerHTML/.test(toast), "showToast debe poner el mensaje como texto");
  assert.match(app, /escapeXml\(item\.name/, "el nombre del proyecto se escapa en la lista");
});

test("el portapapeles se usa sólo a través de copyText (con respaldo sin contexto seguro)", () => {
  const app = fs.readFileSync("js/app.js", "utf8");
  const start = app.indexOf("export async function copyText"), end = app.indexOf("\n}\n", start);
  const outside = app.slice(0, start) + app.slice(end);
  assert.ok(start > 0 && !/navigator\.clipboard/.test(outside), "fuera de copyText nadie toca navigator.clipboard");
  assert.match(app.slice(start, end), /navigator\.clipboard\?\.writeText/, "copyText comprueba que exista antes de usarlo");
});

test("jsPDF se carga del repositorio y está en la caché sin conexión", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const sw = fs.readFileSync("sw.js", "utf8");
  assert.ok(!/cdnjs\.cloudflare\.com\/ajax\/libs\/jspdf/.test(html), "index.html no debe pedir jsPDF a un CDN");
  assert.match(html, /<script src="vendor\/jspdf-2\.5\.1\.umd\.min\.js"><\/script>/);
  assert.ok(fs.existsSync("vendor/jspdf-2.5.1.umd.min.js"));
  assert.match(sw, /url: 'vendor\/jspdf-2\.5\.1\.umd\.min\.js'/);
});

test("guardar mis imágenes deja fuera las figuras de los paquetes de la app", () => {
  const app = fs.readFileSync("js/app.js", "utf8");
  assert.equal((app.match(/fromLibrary: true/g) || []).length, 1, "el cargador de paquetes marca sus figuras");
  assert.equal((app.match(/unpackFigures\(await res\.json/g) || []).length, 1, "los botones comparten un solo cargador");
  assert.match(app, /userFigures\.filter\(m => !m\.fromLibrary\)/);
});

test("las descargas de página salen del mismo dibujo que la vista previa", () => {
  const code = fs.readFileSync("js/app.js", "utf8");
  // El PDF se generaba aparte, en un cuadrado, y era otro mandala
  assert.match(code, /if \(layout === "classic"\) await downloadPdf\(filename, designSvg\(\), wMm, hMm\)/);
  assert.match(code, /downloadPng\(filename, designSvg\(\)/);
  assert.match(code, /downloadTextFile\(`mandala_[^`]*\.svg`, designSvg\(\)\)/);
  assert.match(code, /stage\.innerHTML = svgStr/);
});

test("el estado que llega de fuera se ajusta a las opciones de la pantalla", () => {
  const code = fs.readFileSync("js/app.js", "utf8");
  const html = fs.readFileSync("index.html", "utf8");
  const listOf = (name) => [...new RegExp(`${name}(?: =|:) \\[([^\\]]*)\\]`).exec(code)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]).sort();
  const optionsOf = (id) => [...new RegExp(`<sl-select id="${id}"[\\s\\S]*?</sl-select>`).exec(html)[0].matchAll(/<sl-option value="([^"]+)"/g)].map(m => m[1]).sort();
  // Si un selector gana una opción y la lista no, al recargar se perdería la elección
  for (const [name, id] of [["COMPOSITIONS", "composition"], ["FRAME_STYLES", "frameStyle"], ["generatorType", "generatorType"],
    ["previewQuality", "previewQuality"], ["layoutMode", "layoutMode"], ["layerPreset", "layerPreset"], ["structurePreset", "structurePreset"]]) {
    assert.deepEqual(listOf(name), optionsOf(id), id);
  }
  assert.equal((code.match(/Object\.assign\(state, (?:data\.state|design)\)/g) || []).length,
    (code.match(/sanitizeState\(Object\.assign\(state, (?:data\.state|design)\)\)/g) || []).length);
});

test("interfaz: cada id que busca app.js con flujo nuevo existe una sola vez en index.html", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, `ids repetidos: ${ids.filter((x, i) => ids.indexOf(x) !== i)}`);
  for (const id of ["bookPrev", "bookNext", "bookPos", "bookPosPdf", "bookPageInfo", "bookSwap", "bookShuffle", "bookShuffleBack", "goToBook", "figuresToBook"]) {
    assert.ok(ids.includes(id), `falta #${id}`);
  }
});
