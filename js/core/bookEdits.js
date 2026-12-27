// js/core/bookEdits.js
// Edición final del libro: qué páginas se quitan, cuáles se añaden y en qué orden van.
// Funciones puras, sin DOM. El plan automático no se toca: cada página recibe una identidad (uid)
// y la edición es una lista de identidades. Así, quitar la 3 no descoloca los cambios de la 40.
//   uid numérico: posición en el plan automático (compatible con los cambios ya guardados)
//   uid «a1», «a2»…: página añadida a mano
// edits: { list: [uid] | null, added: { uid: página }, base: nº de páginas del plan, tiles: [uid] }
//   list null = sin editar. tiles: hojas del mural (a doble cara conservan el reverso en blanco).
import { BOOK_STYLES, BOOK_COMPOSITIONS, BOOK_FRAMES, solutionPageCount } from "./bookPlan.js";

export const emptyEdits = () => ({ list: null, added: {}, base: 0, tiles: [] });

const pageOf = (plan, edits, uid) => (typeof uid === "number" ? plan[uid] : edits.added[uid]);
const isSolutions = (p) => p?.special?.type === "solutions";

/** Identidades del libro en orden. Se ignora una edición hecha sobre un plan de otro tamaño. */
export function bookOrder(plan, edits) {
  return edits?.list && edits.base === plan.length ? edits.list : plan.map((_, i) => i);
}

/** Reglas que siempre se cumplen: sin repetidos ni desconocidos; soluciones al final y sólo si hay misteriosos. */
function normalize(plan, edits, list) {
  const seen = new Set();
  const out = list.filter(u => pageOf(plan, edits, u) && !seen.has(u) && seen.add(u) && !isSolutions(pageOf(plan, edits, u)));
  // Sólo las páginas de soluciones que hacen falta para los misteriosos que quedan
  const mysteries = out.filter(u => pageOf(plan, edits, u).special?.type === "mystery").length;
  out.push(...plan.map((p, i) => (isSolutions(p) ? i : -1)).filter(i => i >= 0).slice(0, solutionPageCount(mysteries)));
  return out;
}

const withList = (plan, edits, list, added = edits.added) => {
  const next = { ...edits, added, base: plan.length,
    tiles: plan.map((p, i) => (p.special?.type === "mural" && !p.special.guide ? i : -1)).filter(i => i >= 0) };
  next.list = normalize(plan, next, list);
  return next;
};

/** Bloques que viajan juntos: un mandala que crece o un mural, o una página suelta. */
export function units(plan, edits, list = bookOrder(plan, edits)) {
  const out = [];
  for (const u of list) {
    const g = pageOf(plan, edits, u)?.special?.group ?? null;
    if (g != null && out.at(-1)?.group === g) out.at(-1).uids.push(u);
    else out.push({ group: g, uids: [u] });
  }
  return out;
}

/** Amplía una selección para no partir ningún bloque. */
export function wholeUnits(plan, edits, uids) {
  const pick = new Set(uids);
  return units(plan, edits).filter(b => b.uids.some(u => pick.has(u))).flatMap(b => b.uids);
}

/** Quita páginas (y su bloque entero). Devuelve null si el libro se quedaría sin dibujos. */
export function removePages(plan, edits, uids) {
  const gone = new Set(wholeUnits(plan, edits, uids));
  const next = withList(plan, edits, bookOrder(plan, edits).filter(u => !gone.has(u)));
  return next.list.length ? next : null;
}

/** Bloques fuera del libro, para poder devolverlos. Las soluciones entran y salen solas. */
export function removedUnits(plan, edits) {
  const on = new Set(bookOrder(plan, edits));
  const all = [...plan.keys(), ...Object.keys(edits?.added || {})];
  return units(plan, edits, all.filter(u => !on.has(u) && !isSolutions(pageOf(plan, edits, u))));
}

/** Fin del cuerpo: antes del mural y de las soluciones, que cierran el libro. */
function bodyEnd(plan, edits, list) {
  let i = list.length;
  while (i > 0 && ["solutions", "mural"].includes(pageOf(plan, edits, list[i - 1])?.special?.type)) i--;
  return i;
}

/** Devuelve páginas a su sitio: detrás de la que las precedía en el plan automático. */
export function restorePages(plan, edits, uids) {
  const list = bookOrder(plan, edits).slice();
  for (const u of [...uids].sort((a, b) => (typeof a === "number" && typeof b === "number" ? a - b : 0))) {
    if (list.includes(u)) continue;
    let at = bodyEnd(plan, edits, list);
    if (typeof u === "number") {
      at = 0;
      for (let k = u - 1; k >= 0; k--) if (list.includes(k)) { at = list.indexOf(k) + 1; break; }
      at = outOfBlock(plan, edits, list, at, pageOf(plan, edits, u)?.special?.group);
    }
    list.splice(at, 0, u);
  }
  return withList(plan, edits, list);
}

// Adelanta el punto de inserción si cae en medio de un bloque ajeno
function outOfBlock(plan, edits, list, at, own = null) {
  const g = (k) => pageOf(plan, edits, list[k])?.special?.group ?? null;
  while (at > 0 && at < list.length && g(at) != null && g(at) === g(at - 1) && g(at) !== own) at++;
  return at;
}

/** Añade páginas. where: "fin" | "inicio" | "repartidas" | { after: uid }. Devuelve { edits, uids }. */
export function addPages(plan, edits, pages, where = "fin") {
  const added = { ...edits.added };
  let n = Math.max(0, ...Object.keys(added).map(k => parseInt(k.slice(1), 10) || 0));
  const uids = pages.map(p => { const u = `a${++n}`; added[u] = p; return u; });
  const e = { ...edits, added };
  const list = bookOrder(plan, edits).slice();
  if (where === "repartidas") {
    const end = bodyEnd(plan, e, list);
    // De atrás adelante: insertar no mueve los sitios que faltan
    for (let k = uids.length - 1; k >= 0; k--) list.splice(outOfBlock(plan, e, list, Math.round(((k + 1) * end) / (uids.length + 1))), 0, uids[k]);
  } else {
    // «Inicio» deja delante la portadilla del primer capítulo
    let at = where === "inicio" ? (pageOf(plan, e, list[0])?.special?.type === "chapter" ? 1 : 0) : bodyEnd(plan, e, list);
    if (where?.after != null && list.includes(where.after)) at = outOfBlock(plan, e, list, list.indexOf(where.after) + 1);
    list.splice(at, 0, ...uids);
  }
  return { edits: withList(plan, e, list), uids };
}

/** Lleva páginas (con su bloque) delante de la página que ocupa la posición pos (0 = la primera). */
export function movePages(plan, edits, uids, pos) {
  const order = bookOrder(plan, edits);
  const moving = wholeUnits(plan, edits, uids);
  const set = new Set(moving);
  const rest = order.filter(u => !set.has(u));
  let at = order.slice(0, Math.max(0, Math.min(order.length, pos))).filter(u => !set.has(u)).length;
  at = outOfBlock(plan, edits, rest, at);
  rest.splice(at, 0, ...moving);
  return withList(plan, edits, rest);
}

/** Un paso atrás (-1) o adelante (+1), saltando el bloque vecino entero. */
export function stepPage(plan, edits, uid, dir) {
  const us = units(plan, edits);
  const i = us.findIndex(b => b.uids.includes(uid)), j = i + dir;
  if (i < 0 || j < 0 || j >= us.length) return edits;
  [us[i], us[j]] = [us[j], us[i]];
  return withList(plan, edits, us.flatMap(b => b.uids));
}

/**
 * Plan final: el automático con la edición aplicada y las páginas elegidas a mano (overrides con
 * page). Cada página lleva su uid. Misteriosos y capítulos se renumeran por orden de aparición.
 */
export function applyEdits(plan, edits, overrides = new Map()) {
  let mystery = 0, chapter = 0;
  const list = bookOrder(plan, edits);
  const total = list.filter(u => pageOf(plan, edits, u).special?.type === "mystery").length;
  const chapters = list.filter(u => pageOf(plan, edits, u).special?.type === "chapter").length;
  return list.map(uid => {
    const p = { ...(overrides.get(uid)?.page || pageOf(plan, edits, uid)), uid };
    if (p.special?.type === "mystery") p.special = { ...p.special, n: ++mystery, of: total };
    if (p.special?.type === "chapter") p.special = { ...p.special, n: ++chapter, of: chapters };
    return p;
  });
}

/** Recuento para los resúmenes. */
export function editCounts(plan, edits) {
  const list = bookOrder(plan, edits), on = new Set(list);
  const removed = plan.filter((p, i) => !on.has(i) && !isSolutions(p)).length;
  const added = list.filter(u => typeof u !== "number").length;
  const kept = list.filter(u => typeof u === "number");
  return { removed, added, moved: kept.some((u, i) => i > 0 && u < kept[i - 1]) };
}

// ---------- Guardado ----------
const num = (v, min, max, d) => (Number.isFinite(Number(v)) && v !== null ? Math.min(max, Math.max(min, Number(v))) : d);
const word = (v) => (typeof v === "string" && /^[a-z_]{1,24}$/i.test(v) ? v : undefined);

/** Página leída de un archivo o del navegador: sólo campos conocidos y con valores válidos. */
export function cleanPage(p, cleanDesign = null) {
  if (!p || typeof p !== "object") return null;
  const out = {
    seed: Number(p.seed) >>> 0,
    styleMode: BOOK_STYLES.includes(p.styleMode) ? p.styleMode : BOOK_STYLES[0],
    composition: BOOK_COMPOSITIONS.includes(p.composition) ? p.composition : "centro",
    frameStyle: BOOK_FRAMES.includes(p.frameStyle) ? p.frameStyle : "redondeado",
    petals: num(p.petals, 6, 96, 12), complexity: num(p.complexity, 20, 512, 130), strokeScale: num(p.strokeScale, 0.3, 3, 1),
    centerArt: null,
  };
  for (const k of ["structure", "silhouette", "background", "from"]) if (word(p[k])) out[k] = p[k];
  if (p.design && cleanDesign) {
    out.design = cleanDesign(p.design);
    if (p.figure && typeof p.figure.name === "string") out.figure = { name: p.figure.name, use: word(p.figure.use) || "ninguno" };
  }
  return out;
}

/** Edición lista para guardar en JSON (overrides y pins pueden ser Map y Set). */
export const packEdits = ({ overrides, auto, pins, edits }) => ({
  overrides: [...overrides], auto: [...auto], pins: [...pins], edits: { ...edits, list: edits.list && [...edits.list] },
});

/** Lee lo que guardó packEdits. Lo que no se entiende se descarta sin romper el libro. */
export function unpackEdits(data, cleanDesign = null) {
  const uid = (u) => (Number.isInteger(u) && u >= 0) || (typeof u === "string" && /^(a\d+|g:[a-z0-9]+)$/.test(u));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const overrides = new Map();
  for (const e of arr(data?.overrides)) {
    if (!Array.isArray(e) || !uid(e[0]) || !e[1] || typeof e[1] !== "object") continue;
    const ov = {};
    if (Number.isInteger(e[1].bump) && e[1].bump > 0) ov.bump = e[1].bump;
    if (BOOK_COMPOSITIONS.includes(e[1].composition)) ov.composition = e[1].composition;
    if (e[1].page) ov.page = cleanPage(e[1].page, cleanDesign);
    overrides.set(e[0], ov);
  }
  const src = data?.edits || {}, added = {};
  for (const [u, p] of Object.entries(src.added || {})) { const c = /^a\d+$/.test(u) && cleanPage(p, cleanDesign); if (c) added[u] = c; }
  const ok = (u) => uid(u) && (typeof u === "number" ? u < src.base : !!added[u]);
  const list = Array.isArray(src.list) && Number.isInteger(src.base) ? [...new Set(src.list.filter(ok))] : null;
  return {
    overrides, auto: new Set(arr(data?.auto).filter(uid)), pins: new Set(arr(data?.pins).filter(uid)),
    edits: { list: list?.length ? list : null, added, base: Number.isInteger(src.base) ? src.base : 0, tiles: arr(src.tiles).filter(Number.isInteger) },
  };
}
