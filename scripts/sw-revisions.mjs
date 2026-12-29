// Actualiza la lista de archivos de sw.js, con un hash del contenido de cada uno.
//   node scripts/sw-revisions.mjs          (reescribe sw.js)
//   node scripts/sw-revisions.mjs --check  (sólo comprueba; sale con error si alguna no coincide)
// La revisión hace que sw.js cambie con cada versión: así el navegador renueva la copia guardada.
import fs from "node:fs";
import crypto from "node:crypto";

export function fileRevision(path) {
  const buf = fs.readFileSync(path);
  const data = /\.(html|m?js|json|css|svg)$/i.test(path)
    ? buf.toString("utf8").replace(/\r\n/g, "\n")
    : buf;
  return crypto.createHash("sha1").update(data).digest("hex").slice(0, 10);
}

export function precacheEntries(swSource) {
  return [...swSource.matchAll(/\{\s*url:\s*'([^']+)',\s*revision:\s*'([^']*)'\s*\}/g)].map(m => ({ url: m[1], revision: m[2], raw: m[0] }));
}

// Todo lo que la app necesita para arrancar sin conexión. Los paquetes de figuras (assets/*.json,
// varios MB) no van aquí: el service worker los guarda la primera vez que se cargan.
export function appFiles() {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
  return ["index.html", "offline.html", "preprocesar.html", "manifest.json", "favicon.ico", "assets/sekaiwo/SekaiwoRegular.ttf",
    ...walk("assets/icons"), ...walk("assets/miniaturas"), ...walk("js"), ...walk("vendor").filter(f => !/LICENSE/.test(f))].sort();
}

/** Paquetes de figuras: el service worker sólo guarda su versión, para saber cuándo renovarlos. */
export const packageFiles = () => fs.readdirSync("assets").filter(f => f.endsWith(".json")).sort().map(f => `assets/${f}`);

/** sw.js con la lista de archivos y revisiones al día. */
export function withPrecache(swSource) {
  const list = appFiles().map(url => `  { url: '${url}', revision: '${fileRevision(url)}' },`).join("\n");
  const packs = packageFiles().map(f => `  '${f}': '${fileRevision(f)}',`).join("\n");
  return swSource.replace(/const PRECACHE = \[[\s\S]*?\];/, () => `const PRECACHE = [\n${list}\n];`)
    .replace(/const PACKAGE_REVS = \{[\s\S]*?\};/, () => `const PACKAGE_REVS = {\n${packs}\n};`);
}

if (process.argv[1] && process.argv[1].endsWith("sw-revisions.mjs")) {
  const sw = fs.readFileSync("sw.js", "utf8");
  const next = withPrecache(sw);
  const norm = (s) => s.replace(/\r\n/g, "\n");
  if (process.argv.includes("--check")) {
    if (norm(next) !== norm(sw)) { console.error("La lista de sw.js no está al día: ejecuta «npm run sw:rev»"); process.exit(1); }
    console.log("sw.js al día");
  } else {
    const out = sw.includes("\r\n") ? next.replace(/\r?\n/g, "\r\n") : next;
    if (norm(next) !== norm(sw)) fs.writeFileSync("sw.js", out);
    console.log(norm(next) === norm(sw) ? "sw.js ya estaba al día" : "sw.js actualizado");
  }
}
