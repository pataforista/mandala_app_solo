// Empaqueta en vendor/ lo que la interfaz necesita de terceros, para no depender de ningún CDN:
//   vendor/shoelace/shoelace.js  sólo los componentes que usa la app, en un archivo (y en español)
//   vendor/shoelace/light.css    tema claro
//   vendor/shoelace/assets/icons sólo los iconos que aparecen en index.html o js/app.js
//   vendor/fonts/*.woff2         Rubik y DM Sans (alfabeto latino)
//   npm run vendor               (tras usar un componente o un icono nuevo; después, npm run sw:rev)
// tests/vendor.test.mjs falla si falta algún componente o icono.
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const SHOE = "node_modules/@shoelace-style/shoelace";
const OUT = "vendor/shoelace";
const source = fs.readFileSync("index.html", "utf8") + fs.readFileSync("js/app.js", "utf8");

const tags = [...new Set([...source.matchAll(/(?:<|createElement\(["'])sl-([a-z-]+)/g)].map(m => m[1]))].sort();
// Cualquier texto entre comillas que coincida con un icono: sobra alguno, pero no falta ninguno
const icons = [...new Set([...source.matchAll(/["']([a-z0-9-]+)["']/g)].map(m => m[1]))]
  .filter(n => fs.existsSync(`${SHOE}/dist/assets/icons/${n}.svg`)).sort();

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(`${OUT}/assets/icons`, { recursive: true });
await build({
  stdin: {
    contents: [
      `import { setBasePath } from "./${SHOE}/dist/utilities/base-path.js";`,
      `import "./${SHOE}/dist/translations/es.js";`,
      ...tags.map(t => `import "./${SHOE}/dist/components/${t}/${t}.js";`),
      `setBasePath(new URL(".", import.meta.url).href);`,
    ].join("\n"),
    resolveDir: ".",
  },
  bundle: true, minify: true, format: "esm", target: "es2021", legalComments: "none",
  banner: { js: "/* Shoelace 2.x (MIT) - generado por scripts/build-vendor.mjs, no editar a mano */" },
  outfile: `${OUT}/shoelace.js`,
});
fs.copyFileSync(`${SHOE}/dist/themes/light.css`, `${OUT}/light.css`);
fs.copyFileSync(`${SHOE}/LICENSE.md`, `${OUT}/LICENSE.md`);
for (const n of icons) fs.copyFileSync(`${SHOE}/dist/assets/icons/${n}.svg`, `${OUT}/assets/icons/${n}.svg`);

fs.mkdirSync("vendor/fonts", { recursive: true });
for (const f of ["rubik", "dm-sans"]) {
  const dir = `node_modules/@fontsource-variable/${f}`;
  fs.copyFileSync(`${dir}/files/${f}-latin-wght-normal.woff2`, `vendor/fonts/${f}.woff2`);
  fs.copyFileSync(path.join(dir, "LICENSE"), `vendor/fonts/LICENSE-${f}.txt`);
}
console.log(`Shoelace: ${tags.length} componentes, ${icons.length} iconos, ${Math.round(fs.statSync(`${OUT}/shoelace.js`).size / 1024)} KB`);
