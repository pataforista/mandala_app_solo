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
  const norm = (s) => s.replace(/\r\n/g, "\n");
  assert.equal(norm(withPrecache(sw)), norm(sw), "falta o sobra algún archivo: ejecuta «npm run sw:rev»");
  assert.ok(!/importScripts|https?:\/\//.test(sw), "el service worker no debe cargar nada de fuera");
  const urls = precacheEntries(sw).map(e => e.url);
  for (const f of ["js/app.js", "js/core/imageWorker.js", "vendor/shoelace/shoelace.js", "vendor/fonts/rubik.woff2"]) assert.ok(urls.includes(f), f);
});

test("sw.js: no guarda respuestas redirigidas (Cloudflare Pages), que romperían la app sin conexión", () => {
  const sw = fs.readFileSync("sw.js", "utf8");
  assert.match(sw, /cache\.put\(e\.url, await plain\(res\)\)/);
  assert.ok(!/\.addAll\(/.test(sw), "addAll guarda las respuestas tal cual, redirigidas incluidas");
});

test("sw.js: un paquete de figuras cambiado se descarga a la primera; sin conexión sirve la copia vieja", async () => {
  const { packageFiles } = await import("../scripts/sw-revisions.mjs");
  const vm = await import("node:vm");
  const src = fs.readFileSync("sw.js", "utf8"), file = "assets/figuras-dinosaurios.json";
  assert.ok(packageFiles().includes(file) && src.includes(`'${file}': '${fileRevision(file)}'`), "ejecuta «npm run sw:rev»");
  const store = new Map(), listeners = {}, bare = (u) => u.split("?")[0], url = (r) => typeof r === "string" ? r : r.url;
  const cache = {
    match: async (r, o) => { for (const [k, v] of store) if (o?.ignoreSearch ? bare(k) === bare(url(r)) : k === url(r)) return v.clone(); },
    keys: async (r) => [...store.keys()].filter(k => bare(k) === bare(url(r))).map(u => new Request(u)),
    delete: async (r) => store.delete(url(r)), put: async (r, v) => { store.set(url(r), v); },
  };
  let online = true, body = "v1", hits = 0;
  const load = (code) => vm.runInNewContext(code, {
    self: { addEventListener: (n, f) => { listeners[n] = f; }, registration: { scope: "https://app.test/m/" }, location: { origin: "https://app.test" } },
    caches: { open: async () => cache }, fetch: async () => { hits++; if (!online) throw new TypeError("sin red"); return new Response(body); }, URL, Request, Response, setTimeout, Set, Promise,
  });
  const get = async () => {
    let answer; const waits = [];
    listeners.fetch({ request: new Request(`https://app.test/m/${file}`), respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const text = await (await answer).text(); await Promise.all(waits); return text;
  };
  load(src);
  assert.equal(await get(), "v1"); assert.equal(await get(), "v1"); assert.equal(hits, 1, "la segunda vez sale de la copia, sin volver a descargar");
  load(src.replace(fileRevision(file), "otra")); body = "v2"; online = false;
  assert.equal(await get(), "v1", "sin conexión, la copia anterior");
  online = true;
  assert.equal(await get(), "v2", "versión nueva a la primera"); assert.equal(store.size, 1, "la copia anterior se borra");
});
