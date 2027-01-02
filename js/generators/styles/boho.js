// js/generators/styles/boho.js
// Gramática del estilo «boho»: plumas, medias lunas, arcoíris de arcos, borlas de macramé y un
// sol en el centro. Son motivos genéricos de esa moda; no se copia ninguna pieza concreta.
import { DEFAULT_CORES } from "./common.js";

// Vetos: motivos que este estilo nunca dibuja. Ningún peso de `motifs` puede estar aquí.
const banned = ["heart", "chevron", "flame", "triangle", "diamond"];

const outerRing = (ctx, b) => {
  const ring = ctx.mainPB(); ctx.circle(ring, ctx.cx, ctx.cy, b.r1); ctx.emit(ring, ctx.mainWFor(b), "#fff");
};

const exclusive = {
  // Pluma: contorno en punta, nervio central y barbas que llegan justo hasta el contorno
  penacho: {
    aspect: 0.65, minH: 10, silhouette: true,
    draw(ctx, b) {
      const { TAU, P, M, C, L, mainPB, detailPB, emit, mainWFor, detailWFor, detail, B, minCell } = ctx;
      const step = TAU / b.n, sil = b.k === B - 1, h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
      const top = sil ? b.r1 : b.r1 - h * 0.06, w = step * 0.47, len = top - b.r0;
      const m = mainPB(), d = detailPB();
      const side = (a, s) => [[b.r0, a], [b.r0 + len * 0.22, a + s * w * 1.25], [b.r0 + len * 0.72, a + s * w * 1.05], [top, a]];
      // Punto del contorno en el parámetro t de la curva (en cartesianas, como la dibuja el motor)
      const at = (pts, t) => {
        const q = pts.map(([r, a]) => P(r, a)), u = 1 - t;
        const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        return [0, 1].map(i => k.reduce((s, f, j) => s + f * q[j][i], 0));
      };
      // Barbas: sólo las que dejan una celda coloreable entre una y otra
      const half = rm * w * 0.8, barbs = Math.min(3, Math.floor((len * 0.55) / 3.4));
      const fits = detail && half >= 2.6 && barbs > 0 && (half * len * 0.55) / (barbs + 1) >= minCell * 1.3;
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        const left = side(a, -1), right = side(a, 1);
        M(m, b.r0, a);
        C(m, ...left[1], ...left[2], ...left[3]);
        C(m, ...right[2], ...right[1], ...right[0]);
        m.close();
        if (!detail) continue;
        M(d, b.r0, a); L(d, b.r0 + len * 0.86, a);
        if (fits) for (let j = 0; j < barbs; j++) {
          const t = 0.3 + (0.42 * (j + 0.5)) / barbs;
          for (const s of [left, right]) {
            const end = at(s, t + 0.12);
            d.moveTo(...P(b.r0 + len * (t - 0.06), a)).lineTo(...end);
          }
        }
      }
      if (!sil) outerRing(ctx, b);
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b));
    },
  },
  // Lunas: una media luna con los cuernos hacia fuera y, entre dos, una luna llena pequeña
  lunas: {
    aspect: 1.05, minH: 9,
    draw(ctx, b) {
      const { TAU, P, circle, mainPB, detailPB, emit, mainWFor, detailWFor, detail, minCell } = ctx;
      const step = TAU / b.n, h = b.r1 - b.r0, rm = (b.r0 + b.r1) / 2;
      const rho = Math.min(h * 0.4, rm * Math.sin(step / 2) * 0.78);
      const m = mainPB(), d = detailPB();
      // Dos círculos: el de la luna (rho) y el que la muerde, desplazado hacia fuera
      const r2 = rho * 0.82, off = rho * 0.55;
      const x = (rho * rho - r2 * r2 + off * off) / (2 * off), y = Math.sqrt(rho * rho - x * x);
      const t1 = Math.atan2(y, x), t2 = Math.atan2(y, x - off);
      const dot = Math.min(h * 0.14, rm * step * 0.1);
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step, [px, py] = P(rm, a), c = Math.cos(a), s = Math.sin(a);
        const at = (u, v) => [px + u * c - v * s, py + u * s + v * c];
        for (let k = 0; k <= 24; k++) { // dorso: de un cuerno al otro por detrás
          const t = t1 + ((TAU - 2 * t1) * k) / 24, q = at(rho * Math.cos(t), rho * Math.sin(t));
          if (k) m.lineTo(...q); else m.moveTo(...q);
        }
        for (let k = 1; k < 18; k++) { // mordisco: de vuelta por dentro
          const t = TAU - t2 - ((TAU - 2 * t2) * k) / 18;
          m.lineTo(...at(off + r2 * Math.cos(t), r2 * Math.sin(t)));
        }
        m.close();
        if (detail && Math.PI * dot * dot >= minCell * 1.3) circle(d, ...P(rm, a + step / 2), dot);
      }
      outerRing(ctx, b);
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b), "#fff");
    },
  },
  // Arcoíris: medios arcos encajados que nacen del anillo interior
  arcoiris: {
    aspect: 1.35, minH: 9, silhouette: true,
    draw(ctx, b) {
      const { TAU, M, C, mainPB, emit, mainWFor, detail, B } = ctx;
      const step = TAU / b.n, sil = b.k === B - 1, h = b.r1 - b.r0;
      const top = (sil ? 1 : 0.9) * h, w = step * 0.48;
      // Tantos arcos como quepan con franjas de 2,6 mm o más, de alto y de ancho
      const rings = detail ? Math.max(1, Math.min(3, Math.floor(Math.min(top, b.r0 * w) / 2.8))) : 1;
      const m = mainPB();
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        for (let j = 0; j < rings; j++) {
          const f = 1 - j / rings, peak = b.r0 + (top * f * 4) / 3;
          M(m, b.r0, a - w * f);
          C(m, peak, a - w * f, peak, a + w * f, b.r0, a + w * f);
          m.close();
        }
      }
      if (!sil) outerRing(ctx, b);
      emit(m, mainWFor(b), "#fff");
    },
  },
  // Borlas de macramé: nudo redondo y falda de hebras que se abre hacia fuera
  borlas: {
    aspect: 0.8, minH: 9, silhouette: true,
    draw(ctx, b) {
      const { TAU, P, M, C, L, circle, mainPB, detailPB, emit, mainWFor, detailWFor, detail, B } = ctx;
      const step = TAU / b.n, sil = b.k === B - 1, h = b.r1 - b.r0;
      const top = sil ? b.r1 : b.r1 - h * 0.08, len = top - b.r0;
      const knot = Math.min(len * 0.17, b.r0 * step * 0.24), rk = b.r0 + knot;
      const neck = rk + knot * 0.6, a0 = step * 0.14, a1 = step * 0.44;
      const m = mainPB(), d = detailPB(), n = mainPB();
      const strands = top * a1 * 2 >= 9 ? 3 : 2;
      for (let i = 0; i < b.n; i++) {
        const a = b.off + i * step;
        M(m, neck, a - a0);
        C(m, neck + len * 0.25, a - a0, top - len * 0.35, a - a1, top - len * 0.08, a - a1);
        C(m, top + len * 0.02, a - a1 * 0.5, top + len * 0.02, a + a1 * 0.5, top - len * 0.08, a + a1);
        C(m, top - len * 0.35, a + a1, neck + len * 0.25, a + a0, neck, a + a0);
        m.close();
        if (detail) for (let j = 1; j < strands; j++) {
          const u = (2 * j) / strands - 1;
          M(d, neck, a + u * a0); L(d, top - len * 0.06, a + u * a1);
        }
        circle(n, ...P(rk + knot * 0.1, a), knot);
      }
      if (!sil) outerRing(ctx, b);
      emit(m, mainWFor(b), "#fff"); emit(d, detailWFor(b)); emit(n, mainWFor(b), "#fff");
    },
  },
};

// Núcleo: sol boho. Corona de rayos ondulados alrededor de un disco con un anillo interior.
function solBoho(ctx, rCore) {
  const { N, TAU, M, C, cx, cy, circle, mainPB, detailPB, emit, mainW, detailW, detail, minCoreCell } = ctx;
  const sym = N % 2 === 0 ? N / 2 : N;
  const r0 = rCore * 0.46, r1 = rCore * 0.92;
  const n = [N, sym].find(k => k >= 5 && (r1 - r0) * ((r0 + r1) / 2) * (TAU / k) * 0.35 >= minCoreCell);
  if (!n) return false;
  const rim = mainPB(); circle(rim, cx, cy, rCore); emit(rim, mainW, "#fff");
  const step = TAU / n, h = r1 - r0, w = step * 0.34, m = mainPB();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * step;
    // Los dos lados del rayo se curvan hacia el mismo costado: parece una llama de sol que gira
    M(m, r0, a - w);
    C(m, r0 + h * 0.35, a - w * 0.1, r0 + h * 0.65, a - w * 1.1, r1, a);
    C(m, r0 + h * 0.65, a + w * 0.1, r0 + h * 0.35, a + w * 1.1, r0, a + w);
    m.close();
  }
  emit(m, mainW, "#fff");
  const c = mainPB(); circle(c, cx, cy, r0); emit(c, mainW, "#fff");
  if (detail && r0 > 4.5) { const c2 = detailPB(); circle(c2, cx, cy, r0 * 0.52); emit(c2, detailW); }
}

export const boho = {
  id: "boho",
  // Peso de cada motivo en una banda intermedia. El orden de las claves importa: el sorteo recorre
  // la tabla en ese orden y un cambio altera todas las páginas.
  motifs: { petal: 1, lotus: 1, leaf: 1, round: 0.5, penacho: 3.5, lunas: 3, arcoiris: 3, borlas: 2.5, gota: 0.8 },
  banned,
  exclusive,
  quota: 2,
  silhouettes: ["penacho", "penacho", "arcoiris", "borlas", "lotus"],
  cores: ["sol_boho", "sol_boho", ...DEFAULT_CORES.filter(c => c === "flor_radiante")],
  coreDraw: { sol_boho: solBoho },
};
