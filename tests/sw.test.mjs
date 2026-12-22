// El precache del service worker debe llevar el hash real de cada archivo. Si falla:
//   npm run sw:rev
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileRevision, precacheEntries, withPrecache } from "../scripts/sw-revisions.mjs";

test("sw.js: cada archivo del precache lleva la revisión de su contenido actual", () => {
  const entries = precacheEntries(fs.readFileSync("sw.js", "utf8"));
  assert.ok(entries.some(e => e.url === "index.html"), "index.html debe estar en el precache");
  const stale = entries.filter(e => !fs.existsSync(e.url) || fileRevision(e.url) !== e.revision).map(e => e.url);
  assert.deepEqual(stale, [], `Revisiones desactualizadas (ejecuta «npm run sw:rev»): ${stale.join(", ")}`);
});

test("sw.js: guarda todos los archivos de la app y no depende de otros servidores", () => {
  const sw = fs.readFileSync("sw.js", "utf8");
  assert.equal(withPrecache(sw), sw, "falta o sobra algún archivo: ejecuta «npm run sw:rev»");
  assert.ok(!/importScripts|https?:\/\//.test(sw), "el service worker no debe cargar nada de fuera");
  const urls = precacheEntries(sw).map(e => e.url);
  for (const f of ["js/app.js", "js/core/imageWorker.js", "vendor/shoelace/shoelace.js", "vendor/fonts/rubik.woff2"]) assert.ok(urls.includes(f), f);
});

test("sw.js: no guarda respuestas redirigidas (Cloudflare Pages), que romperían la app sin conexión", () => {
  const sw = fs.readFileSync("sw.js", "utf8");
  assert.match(sw, /cache\.put\(e\.url, await plain\(res\)\)/);
  assert.ok(!/\.addAll\(/.test(sw), "addAll guarda las respuestas tal cual, redirigidas incluidas");
});
