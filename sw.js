// Service worker propio, sin librerías: toda la app (código, interfaz, iconos y fuentes) queda
// guardada en la primera visita y funciona sin conexión desde entonces.
// Antes dependía de Workbox y Shoelace desde un CDN: la interfaz pedía ~250 archivos sueltos y
// la caché sólo guardaba 50, así que sin conexión podía no arrancar.
//
// Estrategia: con conexión manda siempre la red (nunca se ve una versión vieja) y la copia
// guardada responde si la red falla o tarda demasiado.
// La lista la mantiene «npm run sw:rev»; tests/sw.test.mjs exige que esté al día.
const PRECACHE = [
  { url: 'assets/icons/icon-192.png', revision: '40b39ab008' },
  { url: 'assets/icons/icon-512.png', revision: 'bbf769826f' },
  { url: 'assets/miniaturas/adornos.webp', revision: 'b64b21a89d' },
  { url: 'assets/miniaturas/animales.webp', revision: '4d1ae30b0d' },
  { url: 'assets/miniaturas/boho.webp', revision: 'adc7c9cdb8' },
  { url: 'assets/miniaturas/colombia.webp', revision: 'a479b01707' },
  { url: 'assets/miniaturas/composiciones.webp', revision: 'f554d13202' },
  { url: 'assets/miniaturas/cottagecore.webp', revision: '7d06719ae5' },
  { url: 'assets/miniaturas/dinosaurios.webp', revision: 'a01a02e656' },
  { url: 'assets/miniaturas/egipto.webp', revision: '0b1fd2fe77' },
  { url: 'assets/miniaturas/espacio.webp', revision: '2a5e8fbde8' },
  { url: 'assets/miniaturas/gotico.webp', revision: 'c15a32c002' },
  { url: 'assets/miniaturas/hongos.webp', revision: '5e001a3461' },
  { url: 'assets/miniaturas/infantiles.webp', revision: 'e2681349e6' },
  { url: 'assets/miniaturas/insectos.webp', revision: 'a8b136080d' },
  { url: 'assets/miniaturas/japon.webp', revision: '3a6b6816c8' },
  { url: 'assets/miniaturas/marinas.webp', revision: '8ac5141950' },
  { url: 'assets/miniaturas/mexico.webp', revision: '9715b31241' },
  { url: 'assets/miniaturas/misticas.webp', revision: '018fd12c11' },
  { url: 'assets/miniaturas/mitologia.webp', revision: 'aeee410cd2' },
  { url: 'assets/miniaturas/naturaleza.webp', revision: '82d8181d47' },
  { url: 'assets/miniaturas/paginas.webp', revision: '0da9306985' },
  { url: 'assets/sekaiwo/SekaiwoRegular.ttf', revision: '18b91dca8a' },
  { url: 'favicon.ico', revision: '82b6de504a' },
  { url: 'index.html', revision: 'faca605c43' },
  { url: 'js/app.js', revision: '624d98ebda' },
  { url: 'js/core/bandMetrics.js', revision: '6bf1239a82' },
  { url: 'js/core/bookCurator.js', revision: 'c7fc456e60' },
  { url: 'js/core/bookEdits.js', revision: '830a7eb67e' },
  { url: 'js/core/bookPlan.js', revision: 'a6c0afb7fa' },
  { url: 'js/core/bookTexts.js', revision: 'dae41da707' },
  { url: 'js/core/commercialMetrics.js', revision: '15869b665b' },
  { url: 'js/core/export.js', revision: 'e6466f12a1' },
  { url: 'js/core/figureChecks.js', revision: '325606c50f' },
  { url: 'js/core/figureImport.js', revision: 'e96291397a' },
  { url: 'js/core/figureNames.js', revision: 'f20d241f55' },
  { url: 'js/core/figurePack.js', revision: 'dadf5db3cb' },
  { url: 'js/core/geometry.js', revision: 'f31624b54e' },
  { url: 'js/core/grayPng.js', revision: '59c33165da' },
  { url: 'js/core/history.js', revision: 'c54f43de90' },
  { url: 'js/core/imageProcessor.js', revision: '470683e321' },
  { url: 'js/core/imageWorker.js', revision: '94e983dabd' },
  { url: 'js/core/kdp.js', revision: '823c3ab29a' },
  { url: 'js/core/levels.js', revision: 'e923199b3a' },
  { url: 'js/core/lineArt.js', revision: '908dee931d' },
  { url: 'js/core/mysteryThemes.js', revision: 'cc0b396374' },
  { url: 'js/core/pageTexts.js', revision: 'bd8d1b44ff' },
  { url: 'js/core/pathBuilder.js', revision: '7c772dbd60' },
  { url: 'js/core/prng.js', revision: 'd5555758df' },
  { url: 'js/core/projects.js', revision: 'fe3a2aeb7c' },
  { url: 'js/core/storage.js', revision: '60d4eff0ae' },
  { url: 'js/core/svgDoc.js', revision: '8fc44b1f4c' },
  { url: 'js/core/svgRender.js', revision: '09cf57fbda' },
  { url: 'js/core/svgText.js', revision: '96d87dbe10' },
  { url: 'js/core/textPages.js', revision: 'ff170ce181' },
  { url: 'js/core/thinLines.js', revision: 'bcc341d0f9' },
  { url: 'js/core/urlState.js', revision: 'c78423eb93' },
  { url: 'js/core/variety.js', revision: '2941ccb324' },
  { url: 'js/generators/figureFill.js', revision: 'f8d8ed9ffd' },
  { url: 'js/generators/mandalaClassic.js', revision: 'bf50800d60' },
  { url: 'js/generators/mandalaLayers.js', revision: 'bb8c4541d6' },
  { url: 'js/generators/mandalaRadial.js', revision: 'fc040bc564' },
  { url: 'js/generators/motifs.js', revision: 'a4c3f171ae' },
  { url: 'js/generators/muralPage.js', revision: '5558466007' },
  { url: 'js/generators/mysteryIconos.js', revision: 'ba83dcfd76' },
  { url: 'js/generators/mysteryInsectos.js', revision: 'b87008821a' },
  { url: 'js/generators/mysteryKawaii.js', revision: '3c38ff8e06' },
  { url: 'js/generators/mysteryMandala.js', revision: 'c369aedb94' },
  { url: 'js/generators/mysteryMasks.js', revision: '3ac358de3a' },
  { url: 'js/generators/mysterySimbolos.js', revision: 'e2234e9e65' },
  { url: 'js/generators/natureSymmetry.js', revision: '508ffcbb01' },
  { url: 'js/generators/pageComposer.js', revision: '1d2bc421d0' },
  { url: 'js/generators/recinto.js', revision: 'c3780cfd35' },
  { url: 'js/generators/specialPages.js', revision: '850b8c798d' },
  { url: 'js/generators/styles/azteca.js', revision: '4faa8cacab' },
  { url: 'js/generators/styles/boho.js', revision: 'aac5b305e2' },
  { url: 'js/generators/styles/celtico.js', revision: '1badfe67db' },
  { url: 'js/generators/styles/common.js', revision: 'ced6084dc4' },
  { url: 'js/generators/styles/floral.js', revision: '9a04343667' },
  { url: 'js/generators/styles/geometric.js', revision: '551f2b4abc' },
  { url: 'js/generators/styles/index.js', revision: 'c4ae054859' },
  { url: 'js/generators/styles/islamico.js', revision: 'b93ee15613' },
  { url: 'js/generators/styles/sashiko.js', revision: 'd7b01e0ee9' },
  { url: 'js/generators/styles/yantra.js', revision: 'c505e83bcc' },
  { url: 'js/ui/bookTextsDialog.js', revision: '2f6ef312e7' },
  { url: 'manifest.json', revision: 'e190fef8be' },
  { url: 'offline.html', revision: 'e3f75ca34c' },
  { url: 'preprocesar.html', revision: 'fbad94ebb3' },
  { url: 'vendor/fonts/dm-sans.woff2', revision: 'c57593e0ad' },
  { url: 'vendor/fonts/rubik.woff2', revision: 'ea3f56e306' },
  { url: 'vendor/jspdf-2.5.1.umd.min.js', revision: 'e53ce4fac9' },
  { url: 'vendor/shoelace/assets/icons/arrow-clockwise.svg', revision: '3efeafe18a' },
  { url: 'vendor/shoelace/assets/icons/arrow-counterclockwise.svg', revision: '0790d33f9c' },
  { url: 'vendor/shoelace/assets/icons/arrow-left.svg', revision: '71288b4301' },
  { url: 'vendor/shoelace/assets/icons/arrow-right.svg', revision: '4a2a37047f' },
  { url: 'vendor/shoelace/assets/icons/arrow-up-right-circle.svg', revision: '5b7ffa3863' },
  { url: 'vendor/shoelace/assets/icons/arrows-fullscreen.svg', revision: '4af702520e' },
  { url: 'vendor/shoelace/assets/icons/back.svg', revision: 'e2e9fa0dcd' },
  { url: 'vendor/shoelace/assets/icons/book.svg', revision: 'f7a3c9b8e8' },
  { url: 'vendor/shoelace/assets/icons/bookmark-star.svg', revision: '8f1677f9af' },
  { url: 'vendor/shoelace/assets/icons/box-arrow-in-down.svg', revision: '27face3dd1' },
  { url: 'vendor/shoelace/assets/icons/brush.svg', revision: 'e9bee4a8f7' },
  { url: 'vendor/shoelace/assets/icons/check-circle.svg', revision: 'a23570f88f' },
  { url: 'vendor/shoelace/assets/icons/check2-circle.svg', revision: '610f6bd34a' },
  { url: 'vendor/shoelace/assets/icons/chevron-left.svg', revision: '490eecee9d' },
  { url: 'vendor/shoelace/assets/icons/chevron-right.svg', revision: '797939fa89' },
  { url: 'vendor/shoelace/assets/icons/clipboard-check.svg', revision: 'cd7d05237e' },
  { url: 'vendor/shoelace/assets/icons/clipboard.svg', revision: '5969f2928b' },
  { url: 'vendor/shoelace/assets/icons/collection.svg', revision: '3ee6602c20' },
  { url: 'vendor/shoelace/assets/icons/copy.svg', revision: 'b49ccbbaeb' },
  { url: 'vendor/shoelace/assets/icons/dash.svg', revision: 'f27a0e5ca2' },
  { url: 'vendor/shoelace/assets/icons/dice-5.svg', revision: 'b550ae25b1' },
  { url: 'vendor/shoelace/assets/icons/download.svg', revision: 'b67d1bfee5' },
  { url: 'vendor/shoelace/assets/icons/exclamation-octagon.svg', revision: '075fd0c5cc' },
  { url: 'vendor/shoelace/assets/icons/exclamation-triangle.svg', revision: '0d998d2641' },
  { url: 'vendor/shoelace/assets/icons/file-earmark-pdf.svg', revision: '5098695b63' },
  { url: 'vendor/shoelace/assets/icons/file.svg', revision: 'b58c8bb345' },
  { url: 'vendor/shoelace/assets/icons/files.svg', revision: '365c7a4fbb' },
  { url: 'vendor/shoelace/assets/icons/flower1.svg', revision: 'a0fc1340ee' },
  { url: 'vendor/shoelace/assets/icons/folder2-open.svg', revision: 'dfca261dcc' },
  { url: 'vendor/shoelace/assets/icons/gear.svg', revision: '16067ea936' },
  { url: 'vendor/shoelace/assets/icons/grid-1x2.svg', revision: '439a937fc3' },
  { url: 'vendor/shoelace/assets/icons/grid-3x3-gap.svg', revision: '7f6819f106' },
  { url: 'vendor/shoelace/assets/icons/grid-3x3.svg', revision: '5ce140b70a' },
  { url: 'vendor/shoelace/assets/icons/grid.svg', revision: '26851c4241' },
  { url: 'vendor/shoelace/assets/icons/heart.svg', revision: '85846b321e' },
  { url: 'vendor/shoelace/assets/icons/image.svg', revision: '870e27bfac' },
  { url: 'vendor/shoelace/assets/icons/info-circle.svg', revision: '352eb887fc' },
  { url: 'vendor/shoelace/assets/icons/journal-bookmark.svg', revision: 'bc34de9c41' },
  { url: 'vendor/shoelace/assets/icons/layers.svg', revision: 'b2543f2390' },
  { url: 'vendor/shoelace/assets/icons/layout-sidebar.svg', revision: '60e31136b2' },
  { url: 'vendor/shoelace/assets/icons/medium.svg', revision: '87beec6dc6' },
  { url: 'vendor/shoelace/assets/icons/meta.svg', revision: 'c26079b288' },
  { url: 'vendor/shoelace/assets/icons/palette.svg', revision: '5eff1704f3' },
  { url: 'vendor/shoelace/assets/icons/pencil-square.svg', revision: 'f244467b8b' },
  { url: 'vendor/shoelace/assets/icons/people.svg', revision: 'b936c080cb' },
  { url: 'vendor/shoelace/assets/icons/pin-angle-fill.svg', revision: '20c1467345' },
  { url: 'vendor/shoelace/assets/icons/pin-angle.svg', revision: '21f1d6010f' },
  { url: 'vendor/shoelace/assets/icons/plus-lg.svg', revision: '54ae887e0b' },
  { url: 'vendor/shoelace/assets/icons/plus.svg', revision: '6f412148bf' },
  { url: 'vendor/shoelace/assets/icons/printer.svg', revision: 'acc11e9524' },
  { url: 'vendor/shoelace/assets/icons/save.svg', revision: 'b2922b85f9' },
  { url: 'vendor/shoelace/assets/icons/share.svg', revision: '29702e2e21' },
  { url: 'vendor/shoelace/assets/icons/shield-check.svg', revision: 'b1074a4a0a' },
  { url: 'vendor/shoelace/assets/icons/shuffle.svg', revision: 'f187ebc954' },
  { url: 'vendor/shoelace/assets/icons/slash-circle.svg', revision: '4bc50748c9' },
  { url: 'vendor/shoelace/assets/icons/sliders.svg', revision: '1c2da0bb5d' },
  { url: 'vendor/shoelace/assets/icons/star-fill.svg', revision: 'a0082c38f1' },
  { url: 'vendor/shoelace/assets/icons/star.svg', revision: 'f02986dc7e' },
  { url: 'vendor/shoelace/assets/icons/stars.svg', revision: '6d1dc5feb3' },
  { url: 'vendor/shoelace/assets/icons/textarea.svg', revision: '8b0a6620cf' },
  { url: 'vendor/shoelace/assets/icons/trash.svg', revision: '7e5165b994' },
  { url: 'vendor/shoelace/assets/icons/upload.svg', revision: '4c0b523490' },
  { url: 'vendor/shoelace/assets/icons/x-circle.svg', revision: '29dd2b4443' },
  { url: 'vendor/shoelace/light.css', revision: '5ef63a7d1e' },
  { url: 'vendor/shoelace/shoelace.js', revision: 'f17f5c5598' },
];

const CACHE = 'mandala-app-v1';
const PACKAGES = 'figure-packages';
// Versión de cada paquete de figuras (la escribe «npm run sw:rev»)
const PACKAGE_REVS = {
  'assets/adornos-infantiles.json': 'd959982434',
  'assets/adornos-naturaleza.json': '71a9da8a84',
  'assets/catalogo.json': 'd5c62af0dc',
  'assets/figuras-adornos.json': 'a2e5b993cd',
  'assets/figuras-animales.json': '2925334d62',
  'assets/figuras-boho.json': 'd297138bb3',
  'assets/figuras-colombia.json': 'e1620258d0',
  'assets/figuras-composiciones.json': '09fc198041',
  'assets/figuras-cottagecore.json': '3528b2f2d9',
  'assets/figuras-dinosaurios.json': 'bc5fb439fa',
  'assets/figuras-egipto.json': 'a5bbcbde1b',
  'assets/figuras-espacio.json': '57a848d595',
  'assets/figuras-gotico.json': 'cf06356a75',
  'assets/figuras-hongos.json': '7919937aae',
  'assets/figuras-insectos.json': '203a2abdf3',
  'assets/figuras-japon.json': '9a1303ebb6',
  'assets/figuras-marinas.json': 'f7462c41bc',
  'assets/figuras-mexico.json': '13ecc73569',
  'assets/figuras-misticas.json': '7c6a35c69e',
  'assets/figuras-mitologia.json': 'ce29af0c7f',
  'assets/figuras-paginas.json': '3cbcb6bead',
};
const NETWORK_TIMEOUT_MS = 4000;

// Algunos alojamientos (Cloudflare Pages) redirigen index.html a «/» y x.html a «/x». El navegador
// no acepta una copia redirigida al abrir una página: se guarda sólo el contenido.
async function plain(res) {
  return res.redirected ? new Response(await res.blob(), { status: res.status, headers: { 'Content-Type': res.headers.get('Content-Type') || '' } }) : res;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (e) => {
      const res = await fetch(e.url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${e.url}: HTTP ${res.status}`);
      await cache.put(e.url, await plain(res));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Retira las cachés de versiones anteriores (Workbox y CDN)
    for (const name of await caches.keys()) {
      if (/^workbox-|^cdn-assets$|^static-resources$/.test(name) || (name.startsWith('mandala-app-') && name !== CACHE)) await caches.delete(name);
    }
    // Y los archivos que ya no forman parte de la app
    const cache = await caches.open(CACHE);
    const keep = new Set(PRECACHE.map(e => new URL(e.url, self.registration.scope).href));
    for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
    await self.clients.claim();
  })());
});

// La copia guardada, sin mirar los parámetros (el diseño va en la URL: index.html?seed=…)
async function cached(request) {
  const hit = await caches.match(request, { ignoreSearch: true });
  if (hit || request.mode !== 'navigate') return hit;
  const { pathname } = new URL(request.url);
  // «/» es index.html y «/preprocesar» es preprocesar.html
  return caches.match(pathname === new URL(self.registration.scope).pathname ? 'index.html' : `${pathname}.html`);
}

async function networkFirst(event) {
  const { request } = event;
  const network = fetch(request);
  const saved = await cached(request);
  if (!saved) {
    try { return await network; } catch (err) {
      const offline = request.mode === 'navigate' && await caches.match('offline.html');
      if (offline) return offline;
      throw err;
    }
  }
  const slow = new Promise(resolve => setTimeout(() => resolve(saved), NETWORK_TIMEOUT_MS));
  const fresh = network.then(async (res) => {
    if (!res.ok) return res.status >= 500 ? saved : res;
    if (!new URL(request.url).search && !res.redirected && res.type === 'basic') {
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then(c => c.put(request, copy)).catch(() => {}));
    }
    return res;
  }).catch(() => saved);
  return Promise.race([fresh, slow]);
}

// Paquetes de figuras (varios MB): se guardan al primer uso con su versión. La copia vale mientras la
// versión coincida; si el paquete cambió se descarga, y sin conexión se usa la copia que haya.
async function packageByRevision(event) {
  const { pathname } = new URL(event.request.url);
  const file = Object.keys(PACKAGE_REVS).find(f => pathname.endsWith(`/${f}`)) || pathname;
  const key = new Request(new URL(`${file}?rev=${PACKAGE_REVS[file] || 0}`, self.registration.scope));
  const cache = await caches.open(PACKAGES);
  const saved = await cache.match(key);
  if (saved) return saved;
  try {
    const res = await fetch(event.request, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const copy = res.clone();
    event.waitUntil((async () => {
      for (const old of await cache.keys(key, { ignoreSearch: true })) await cache.delete(old);
      await cache.put(key, copy);
    })().catch(() => {}));
    return res;
  } catch (err) {
    const old = await cache.match(key, { ignoreSearch: true });
    if (old) return old;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(/\/assets\/.+\.json$/.test(url.pathname) ? packageByRevision(event) : networkFirst(event));
});
