// Semáforo de coloreabilidad de un paquete de figuras: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { packFigures } from "../js/core/figurePack.js";

// Figura sintética: marco cuadrado de tinta (0) con interior (1), más una ranura fina si `slit`
function fig(name, slit) {
  const w = 400, h = 400, cls = new Uint8Array(w * h).fill(2);
  for (let y = 40; y < 360; y++) for (let x = 40; x < 360; x++) cls[y * w + x] = y < 46 || y >= 354 || x < 46 || x >= 354 ? 0 : 1;
  if (slit) for (let y = 46; y < 354; y++) for (let x = 120; x < 126; x++) cls[y * w + x] = 0; // pared que deja una franja fina
  if (slit) for (let y = 46; y < 354; y++) for (let x = 134; x < 140; x++) cls[y * w + x] = 0;
  return { name, href: "x", cls, w, h, use: "anillos" };
}

test("checkFigures: una zona grande es verde; una franja fina entre dos paredes es amarilla o roja", () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "chk-")), "pack.json");
  fs.writeFileSync(f, JSON.stringify(packFigures([fig("grande", false), fig("franja", true)])));
  const r = spawnSync("node", ["scripts/checkFigures.mjs", f, "--json"], { encoding: "utf8" });
  const rows = JSON.parse(r.stdout);
  assert.equal(rows.find((x) => x.name === "grande").estado, "verde");
  assert.notEqual(rows.find((x) => x.name === "franja").estado, "verde");
  assert.ok(rows.find((x) => x.name === "franja").minDiam < rows.find((x) => x.name === "grande").minDiam);
});

test("checkFigure: una figura con negro macizo no entra al libro; un contorno fino sí", async () => {
  const { checkFigure } = await import("../js/core/figureChecks.js");
  const w = 400, h = 400;
  const disk = (solid) => {
    const cls = new Uint8Array(w * h).fill(2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - 200, y - 200);
      if (r < 160) cls[y * w + x] = r > 154 || (solid && r < 90) ? 0 : 1; // contorno de 6 px; disco negro opcional
    }
    return { name: "d", href: "x", cls, w, h };
  };
  const meta = { rightsConfirmed: true };
  const fine = checkFigure(disk(false), "figura", meta);
  const blob = checkFigure(disk(true), "figura", meta);
  assert.equal(fine.ready, true, JSON.stringify(fine.checks.filter(c => !c.ok)));
  assert.equal(blob.ready, false);
  assert.ok(blob.checks.some(c => c.level === "error" && /negras macizas/.test(c.msg)));
});

test("afinado: un trazo fino no cambia; uno grueso queda en dos líneas con hueco; el negro macizo sigue fuera", async () => {
  const { thickInkMask, checkFigure } = await import("../js/core/figureChecks.js");
  const w = 400, h = 400;
  const ring = (thick) => {
    const cls = new Uint8Array(w * h).fill(2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - 200, y - 200);
      if (r < 160) cls[y * w + x] = r > 160 - thick ? 0 : 1;
    }
    return cls;
  };
  assert.equal(thickInkMask(ring(4), w, h).count, 0, "un contorno de 4 px (≈1,9 mm a página completa) no se toca");
  const thick = ring(30);
  const { mask, count } = thickInkMask(thick, w, h);
  assert.ok(count > 0);
  // Por el radio: tinta, hueco blanco, tinta
  const row = Array.from({ length: 30 }, (_, k) => mask[200 * w + (200 + 131 + k)]);
  assert.equal(row[0], 0, "borde interior conservado");
  assert.equal(row[29], 0, "borde exterior conservado");
  assert.ok(row.includes(1), "el centro del trazo se vacía");
  const fig = { name: "t", href: "x", cls: thick, w, h };
  assert.equal(checkFigure({ ...fig }, "figura", { rightsConfirmed: true }).ready, false);
  // El afinado no rescata figuras con negro macizo: siguen fuera del libro
  assert.equal(checkFigure({ ...fig }, "figura", { rightsConfirmed: true, thin: true }).ready, false);
});

test("línea fina: el contorno grueso queda parejo, cerrado y centrado; el ojo suelto se conserva; lo fino no se toca", async () => {
  const { thinLines, THIN_LINE } = await import("../js/core/thinLines.js");
  const n = 600, ring = (thick) => {
    const g = new Uint8Array(n * n).fill(255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - 300, y - 300);
      if (Math.abs(r - 240) < thick / 2 || Math.hypot(x - 260, y - 240) < 9) g[y * n + x] = 0;
    }
    return g;
  };
  assert.equal(thinLines(ring(4), n, n).gray, null, "una línea que ya es fina no se toca");
  const { gray } = thinLines(ring(24), n, n);
  for (let a = 0; a < 360; a += 3) { // todo el círculo: sin huecos, con el grosor pedido
    let w = 0;
    for (let r = 215; r < 265; r += 0.5) if (gray[Math.round(300 + r * Math.sin(a * Math.PI / 180)) * n + Math.round(300 + r * Math.cos(a * Math.PI / 180))] < 128) w += 0.5;
    assert.ok(w >= n * THIN_LINE * 0.5 && w <= n * THIN_LINE * 2, `a ${a}° la línea mide ${w} px`);
  }
  assert.ok(gray[240 * n + 260] < 128 && gray[240 * n + 266] < 128, "el ojo sigue siendo un punto negro");
  // Un bulto pegado al contorno (una nariz): se vacía, salvo que se señale para dejarlo negro
  const face = ring(24);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x - 540, y - 300) < 34) face[y * n + x] = 0;
  assert.ok(thinLines(face, n, n).gray[300 * n + 540] > 128, "sin señalar queda para colorear");
  assert.ok(thinLines(face, n, n, undefined, { noses: [[0.9, 0.5]] }).gray[300 * n + 540] < 128, "señalada queda negra");
});

test("alternar usos: una figura de trazo denso nunca va a página completa y no hay dos iguales seguidas", async () => {
  const { assignFigureUses } = await import("../js/core/bookPlan.js");
  const { mulberry32 } = await import("../js/core/prng.js");
  const list = Array.from({ length: 24 }, (_, i) => ({ use: "anillos", fig: { cls: [], noPage: i % 3 === 0 } }));
  for (let s = 1; s <= 50; s++) {
    const uses = assignFigureUses(list, true, mulberry32(s));
    uses.forEach((u, i) => { assert.ok(!(list[i].fig.noPage && u === "figura")); assert.ok(!i || u !== uses[i - 1]); });
    assert.ok(uses.includes("figura"), "las demás sí se alternan");
  }
  assert.deepEqual(assignFigureUses(list, false), list.map(m => m.use));
});

test("paquetes: toda figura de página completa trae su línea fina al día", async () => {
  const { THIN_VERSION } = await import("../js/core/thinLines.js");
  for (const f of fs.readdirSync("assets").filter(x => /^figuras-/.test(x)))
    for (const g of JSON.parse(fs.readFileSync(`assets/${f}`, "utf8")).figures)
      if (g.use !== "extra" && !g.noPage && !g.fullPage) assert.ok(g.thinV === THIN_VERSION, `${f}/${g.name}: ejecuta scripts/thinFigures.mjs`);
});

test("figuras dibujadas por código: están todas en su paquete, listas y con línea fina", async () => {
  const { DRAWINGS } = await import("../scripts/drawFigures.mjs");
  const { unpackFigures } = await import("../js/core/figurePack.js");
  const { checkFigure } = await import("../js/core/figureChecks.js");
  const { THIN_VERSION } = await import("../js/core/thinLines.js");
  const { readFileSync } = await import("node:fs");
  for (const [pack, list] of Object.entries(DRAWINGS)) {
    const figs = unpackFigures(readFileSync(new URL(`../assets/figuras-${pack}.json`, import.meta.url), "utf8"));
    for (const name of Object.keys(list)) {
      const f = figs.find(x => x.name === name);
      assert.ok(f, `${pack}/${name}: falta`);
      assert.ok(checkFigure(f, f.use, f).ready && f.thinHref && f.thinV === THIN_VERSION, `${pack}/${name}: no está lista`);
    }
  }
});

test("adornos de fondo dibujados por código: rehacen todos los de cada paquete, listos y con estampa", async () => {
  const { EXTRAS } = await import("../scripts/drawFigures.mjs");
  const { unpackFigures } = await import("../js/core/figurePack.js");
  const { checkFigure } = await import("../js/core/figureChecks.js");
  const { readFileSync } = await import("node:fs");
  for (const [pack, list] of Object.entries(EXTRAS)) {
    const file = `../assets/${["naturaleza", "infantiles"].includes(pack) ? "adornos" : "figuras"}-${pack}.json`;
    const figs = unpackFigures(readFileSync(new URL(file, import.meta.url), "utf8")).filter(f => f.use === "extra");
    assert.deepEqual(figs.map(f => f.name).sort(), Object.keys(list).sort(), pack);
    for (const f of figs) assert.ok(f.source === "Mandala Studio (dibujo propio)" && f.stampHref && checkFigure(f, f.use, f).ready, `${pack}/${f.name}: no está listo`);
  }
});

test("ilustraciones de la biblioteca: nombres con significado y etiqueta legible", async () => {
  const { figureLabel } = await import("../js/core/figureNames.js");
  const { readdirSync, readFileSync } = await import("node:fs");
  assert.equal(figureLabel("pez-leon"), "Pez león"); assert.equal(figureLabel("barco-papel"), "Barco de papel"); assert.equal(figureLabel("anillos-saturno"), "Anillos de Saturno");
  assert.equal(figureLabel("Mi foto 1.PNG"), "Mi foto 1"); assert.equal(figureLabel(""), "");
  for (const f of readdirSync("assets").filter(x => /^(figuras|adornos)-/.test(x))) for (const { name } of JSON.parse(readFileSync(`assets/${f}`, "utf8")).figures)
    assert.ok(/^[a-z]+(-[a-z0-9]+)*$/.test(name) && !/^(adorno|extra|dinosaurio)-\d+$/.test(name), `${f}: ${name}`);
});
