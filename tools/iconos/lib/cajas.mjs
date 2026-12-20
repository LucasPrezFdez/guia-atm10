// Modelos de entidad: cajas con el reparto de textura de Minecraft (ModelPart) y una pila de matrices.
const PI = Math.PI;

export class Matriz {
  constructor(m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]) { this.m = m; }
  por(b) {
    const a = this.m, r = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    return new Matriz(r);
  }
  mover(x, y, z) { return this.por([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); }
  escalar(x, y = x, z = x) { return this.por([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); }
  girarX(a) { const c = Math.cos(a), s = Math.sin(a); return this.por([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
  girarY(a) { const c = Math.cos(a), s = Math.sin(a); return this.por([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }
  girarZ(a) { const c = Math.cos(a), s = Math.sin(a); return this.por([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
  /** Colocación de una pieza: desplazamiento en píxeles y giros en radianes (orden ZYX). */
  pieza(x, y, z, rx = 0, ry = 0, rz = 0) { return this.mover(x / 16, y / 16, z / 16).girarZ(rz).girarY(ry).girarX(rx); }
  punto(x, y, z) { const m = this.m; return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]]; }
}

/**
 * Caja con la textura desplegada. Medidas en píxeles; la matriz trabaja en bloques.
 * {tex, uv:[u,v], de:[x,y,z], tam:[ancho,alto,fondo], hoja:[ancho,alto], inflar, espejo, solo:[caras], tinte, brilla}
 */
export function caja(M, { tex, uv: [u, v], de, tam: [w, h, d], hoja = [64, 64], inflar = 0, espejo = false, solo = null, tinte = null, brilla }) {
  let x0 = de[0] - inflar, x1 = de[0] + w + inflar;
  const y0 = de[1] - inflar, y1 = de[1] + h + inflar, z0 = de[2] - inflar, z1 = de[2] + d + inflar;
  if (espejo) [x0, x1] = [x1, x0];
  const p = (x, y, z) => M.punto(x / 16, y / 16, z / 16);
  const a = p(x1, y0, z0), b = p(x1, y1, z0), c = p(x0, y1, z0), e = p(x0, y0, z1), f = p(x1, y0, z1), g = p(x1, y1, z1), i = p(x0, y1, z1), j = p(x0, y0, z0);
  const u1 = u + d, u2 = u1 + w, v1 = v + d, v2 = v1 + h;
  const caras = {
    abajo: [[f, e, j, a], u1, v, u2, v1],
    arriba: [[b, c, i, g], u2, v1, u2 + w, v],
    oeste: [[j, e, i, c], u, v1, u1, v2],
    norte: [[a, j, c, b], u1, v1, u2, v2],
    este: [[f, a, b, g], u2, v1, u2 + d, v2],
    sur: [[e, f, g, i], u2 + d, v1, u2 + d + w, v2],
  };
  const r = [];
  for (const k in caras) {
    if (solo && !solo.includes(k)) continue;
    const [q, ua, va, ub, vb] = caras[k];
    r.push({ p: Float64Array.from(q.flat()), uv: [ub / hoja[0], va / hoja[1], ua / hoja[0], va / hoja[1], ua / hoja[0], vb / hoja[1], ub / hoja[0], vb / hoja[1]], tex, indice: -1, tinteFijo: tinte, doble: true, brilla });
  }
  return r;
}

export const formas = {
  /** Cofre: base de 14x10x14, tapa de 14x5x14 y cierre, mirando al sur. `capas`: [[textura, tinte]] encima. */
  cofre(tex, capas = []) {
    const M = new Matriz(), r = [];
    for (const [t, tinte] of [[tex, null], ...capas]) if (t) r.push(
      ...caja(M, { tex: t, uv: [0, 19], de: [1, 0, 1], tam: [14, 10, 14], tinte }),
      ...caja(M.pieza(0, 9, 1), { tex: t, uv: [0, 0], de: [1, 0, 0], tam: [14, 5, 14], tinte }),
      ...caja(M.pieza(0, 9, 1), { tex: t, uv: [0, 0], de: [7, -2, 14], tam: [2, 4, 1], tinte }));
    return r;
  },

  shulker(tex, capas = []) {
    const M = new Matriz().mover(0.5, 0.5, 0.5).escalar(1, -1, -1).mover(0, -1, 0).pieza(0, 24, 0), r = [];
    for (const [t, tinte] of [[tex, null], ...capas]) if (t) r.push(
      ...caja(M, { tex: t, uv: [0, 28], de: [-8, -8, -8], tam: [16, 8, 16], tinte }),
      ...caja(M, { tex: t, uv: [0, 0], de: [-8, -16, -8], tam: [16, 12, 16], tinte }));
    return r;
  },

  cama(tex) {
    const parte = (pie) => new Matriz().mover(0, 0.5625, pie ? -1 : 0).girarX(PI / 2).mover(0.5, 0.5, 0.5).girarZ(PI).mover(-0.5, -0.5, -0.5);
    const C = parte(false), P = parte(true);
    return [
      ...caja(C, { tex, uv: [0, 0], de: [0, 0, 0], tam: [16, 16, 6] }),
      ...caja(C.pieza(0, 0, 0, PI / 2, 0, PI / 2), { tex, uv: [50, 6], de: [0, 6, 0], tam: [3, 3, 3] }),
      ...caja(C.pieza(0, 0, 0, PI / 2, 0, PI), { tex, uv: [50, 18], de: [-16, 6, 0], tam: [3, 3, 3] }),
      ...caja(P, { tex, uv: [0, 22], de: [0, 0, 0], tam: [16, 16, 6] }),
      ...caja(P.pieza(0, 0, 0, PI / 2, 0, 0), { tex, uv: [50, 0], de: [0, 6, -16], tam: [3, 3, 3] }),
      ...caja(P.pieza(0, 0, 0, PI / 2, 0, 1.5 * PI), { tex, uv: [50, 12], de: [-16, 6, -16], tam: [3, 3, 3] }),
    ];
  },

  estandarte(palo, tela, tinte) {
    const M = new Matriz().mover(0.5, 0.5, 0.5).escalar(2 / 3, -2 / 3, -2 / 3);
    return [
      ...caja(M, { tex: palo, uv: [44, 0], de: [-1, -30, -1], tam: [2, 42, 2] }),
      ...caja(M, { tex: palo, uv: [0, 42], de: [-10, -32, -1], tam: [20, 2, 2] }),
      ...caja(M.pieza(0, -32, 0, -0.0025 * PI), { tex: tela, uv: [0, 0], de: [-10, 0, -2], tam: [20, 40, 1], tinte }),
    ];
  },

  escudo(tex) {
    const M = new Matriz().escalar(1, -1, -1);
    return [...caja(M, { tex, uv: [0, 0], de: [-6, -11, -2], tam: [12, 22, 1] }), ...caja(M, { tex, uv: [26, 0], de: [-1, -3, -1], tam: [2, 6, 6] })];
  },

  cabeza(tex, { sombrero = false, hoja = [64, 64], piglin = false, uv = [0, 0] } = {}) {
    const M = new Matriz().mover(0.5, 0, 0.5).escalar(-1, -1, 1).girarY(PI);
    if (piglin) return [
      ...caja(M, { tex, uv: [0, 0], de: [-5, -8, -4], tam: [10, 8, 8], hoja }),
      ...caja(M, { tex, uv: [31, 1], de: [-2, -4, -5], tam: [4, 4, 1], hoja }),
      ...caja(M, { tex, uv: [2, 4], de: [2, -2, -5], tam: [1, 2, 1], hoja }),
      ...caja(M, { tex, uv: [2, 0], de: [-3, -2, -5], tam: [1, 2, 1], hoja }),
      ...caja(M.pieza(4.5, -6, 0, 0, 0, -PI / 6), { tex, uv: [51, 6], de: [0, 0, -2], tam: [1, 5, 4], hoja }),
      ...caja(M.pieza(-4.5, -6, 0, 0, 0, PI / 6), { tex, uv: [39, 6], de: [-1, 0, -2], tam: [1, 5, 4], hoja }),
    ];
    const r = caja(M, { tex, uv, de: [-4, -8, -4], tam: [8, 8, 8], hoja });
    if (sombrero) r.push(...caja(M, { tex, uv: [32, 0], de: [-4, -8, -4], tam: [8, 8, 8], hoja, inflar: 0.25 }));
    return r;
  },

  cabezaDragon(tex) {
    const C = new Matriz().mover(0.5, 0, 0.5).escalar(-1, -1, 1).mover(0, -0.374375, 0).escalar(0.75).girarY(PI);
    const c = (M, u, v, de, tam, espejo) => caja(M, { tex, uv: [u, v], de, tam, hoja: [256, 256], espejo });
    return [
      ...c(C, 176, 44, [-6, -1, -24], [12, 5, 16]), ...c(C, 112, 30, [-8, -8, -10], [16, 16, 16]),
      ...c(C, 0, 0, [-5, -12, -4], [2, 4, 6], true), ...c(C, 112, 0, [-5, -3, -22], [2, 2, 4], true),
      ...c(C, 0, 0, [3, -12, -4], [2, 4, 6]), ...c(C, 112, 0, [3, -3, -22], [2, 2, 4]),
      ...c(C.pieza(0, 4, -8), 176, 65, [-6, 0, -16], [12, 4, 16]),
    ];
  },

  conduit: (tex) => caja(new Matriz().mover(0.5, 0.5, 0.5), { tex, uv: [0, 0], de: [-3, -3, -3], tam: [6, 6, 6], hoja: [32, 16] }),

  vasija(base, lado) {
    const M = new Matriz(), hoja = [32, 32], cuello = M.pieza(0, 37, 16, PI);
    const cara = (N) => caja(N, { tex: lado, uv: [1, 0], de: [0, 0, 0], tam: [14, 16, 0], hoja: [16, 16], solo: ['norte'] });
    return [
      ...caja(cuello, { tex: base, uv: [0, 0], de: [4, 17, 4], tam: [8, 3, 8], hoja, inflar: -0.1 }),
      ...caja(cuello, { tex: base, uv: [0, 5], de: [5, 20, 5], tam: [6, 1, 6], hoja, inflar: 0.2 }),
      ...caja(M.pieza(1, 16, 1), { tex: base, uv: [-14, 13], de: [0, 0, 0], tam: [14, 0, 14], hoja, solo: ['arriba', 'abajo'] }),
      ...cara(M.pieza(15, 16, 1, 0, 0, PI)), ...cara(M.pieza(1, 16, 1, 0, -PI / 2, PI)),
      ...cara(M.pieza(15, 16, 15, 0, PI / 2, PI)), ...cara(M.pieza(1, 16, 15, PI)),
    ];
  },
};
