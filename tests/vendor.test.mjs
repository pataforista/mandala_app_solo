// La interfaz se sirve entera desde el repositorio. Si falla: npm run vendor && npm run sw:rev
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");

test("la app no pide nada a otros servidores al arrancar", () => {
  for (const f of ["index.html", "preprocesar.html", "offline.html"]) {
    const external = [...fs.readFileSync(f, "utf8").matchAll(/<(?:script|link|img)\b[^>]*(?:src|href)="(https?:[^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(external, [], f);
  }
});

test("vendor/shoelace trae todos los componentes e iconos que usa la interfaz", () => {
  const bundle = fs.readFileSync("vendor/shoelace/shoelace.js", "utf8");
  const tags = new Set([...(html + app).matchAll(/(?:<|createElement\(["'])(sl-[a-z-]+)/g)].map(m => m[1]));
  assert.ok(tags.size >= 15, "la búsqueda de etiquetas no encuentra los componentes"); // hoy son 20
  for (const t of tags) assert.ok(bundle.includes(`"${t}"`), `falta el componente ${t}`);
  const icons = new Set([
    ...[...(html + app).matchAll(/<sl-icon(?:-button)?\b[^>]*?\bname="([a-z0-9-]+)"/g)].map(m => m[1]),
    ...[...app.matchAll(/showToast\(.*?"(?:primary|success|neutral|warning|danger)", "([a-z0-9-]+)"/g)].map(m => m[1]),
    ...[...app.matchAll(/addPill\(.*?, "([a-z0-9-]+)", \d/g)].map(m => m[1]),
  ]);
  assert.ok(icons.size > 40);
  for (const i of icons) assert.ok(fs.existsSync(`vendor/shoelace/assets/icons/${i}.svg`), `falta el icono ${i}`);
});
