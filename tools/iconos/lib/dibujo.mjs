// Rasterizador por software: proyección ortográfica como la del inventario de Minecraft,
// texturas sin suavizar, profundidad por píxel y varias muestras por píxel en los bordes.

const RAD = Math.PI / 180;

/** Matriz 3x4 de un `display` (rotación XYZ, escala y traslación) alrededor del centro del bloque. */
export function matrizDisplay(d) {
  const [rx, ry, rz] = (d?.rotation ?? [0, 0, 0]).map((v) => v * RAD);
  const s = d?.scale ?? [1, 1, 1];
  const t = (d?.translation ?? [0, 0, 0]).map((v) => Math.max(-80, Math.min(80, v)) / 16);
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // Rx · Ry · Rz
  const r = [
    cy * cz, -cy * sz, sy,
    sx * sy * cz + cx * sz, cx * cz - sx * sy * sz, -sx * cy,
    sx * sz - cx * sy * cz, cx * sy * sz + sx * cz, cx * cy,
  ];
  const m = new Float64Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) m[i * 4 + j] = r[i * 3 + j] * s[j];
    m[i * 4 + 3] = t[i] - (m[i * 4] + m[i * 4 + 1] + m[i * 4 + 2]) / 2;
  }
  return m;
}

// Luces de inventario de Minecraft: arriba 1,0; cara izquierda 0,8; cara derecha 0,6.
const L0 = [-0.2225, 0.1715, 0.9597], L1 = [-0.215, 0.9718, 0.0966];
const luzDe = (x, y, z) => Math.min(1, 0.4 + 0.6 * (
  Math.max(0, x * L0[0] + y * L0[1] + z * L0[2]) + Math.max(0, x * L1[0] + y * L1[1] + z * L1[2])));

const MAXIMO = 1024;
let color = new Float32Array(MAXIMO * MAXIMO * 4);
let fondo = new Float32Array(MAXIMO * MAXIMO);

/**
 * Dibuja una lista de caras.
 * cara = {p:[x,y,z,…], uv:[u,v,…] (0..1), tex:{w,h,d}, tinte:[r,g,b]|null, brilla, modo}
 * opciones: {tam: píxeles de lado, muestras, encajar: 'siempre' | 'si-sobra', margen}
 * Devuelve {w, h, d} o null si no queda nada visible.
 */
export function dibujar(caras, matriz, { tam = 64, muestras = 4, encajar = 'si-sobra', margen = 0 } = {}) {
  const S = tam * muestras;
  const lista = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const m = matriz;
  for (const c of caras) {
    if (!c.tex) continue;
    const n = c.p.length / 3, v = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = c.p[i * 3], y = c.p[i * 3 + 1], z = c.p[i * 3 + 2];
      v[i * 3] = m[0] * x + m[1] * y + m[2] * z + m[3];
      v[i * 3 + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
      v[i * 3 + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    }
    // Normal por el método de Newell; sirve para cualquier polígono
    let nx = 0, ny = 0, nz = 0, prof = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = v[j * 3], ay = v[j * 3 + 1], az = v[j * 3 + 2], bx = v[i * 3], by = v[i * 3 + 1], bz = v[i * 3 + 2];
      nx += (ay - by) * (az + bz); ny += (az - bz) * (ax + bx); nz += (ax - bx) * (ay + by);
      prof += bz;
    }
    const largo = Math.hypot(nx, ny, nz);
    if (!(largo > 1e-9) || (nz <= 1e-7 && !c.doble) || Math.abs(nz) < 1e-7) continue;
    const signo = nz < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const x = v[i * 3], y = v[i * 3 + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    lista.push({ c, v, n, prof: prof / n, luz: c.brilla ? 1 : luzDe((signo * nx) / largo, (signo * ny) / largo, (signo * nz) / largo) });
  }
  if (!lista.length) return null;

  // Encaje en el hueco: el juego deja que el modelo se salga; aquí se reduce para que no se corte
  let esc = 1, dx = 0, dy = 0;
  const lado = Math.max(x1 - x0, y1 - y0), util = 1 - 2 * margen;
  if (encajar === 'siempre') { esc = util / lado; dx = -(x0 + x1) / 2; dy = -(y0 + y1) / 2; }
  else if (x0 < -0.5001 || x1 > 0.5001 || y0 < -0.5001 || y1 > 0.5001) {
    esc = Math.min(1, 1 / lado);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = ((x1 - x0) * esc) / 2, hy = ((y1 - y0) * esc) / 2;
    dx = Math.max(-0.5 + hx, Math.min(0.5 - hx, cx * esc)) / esc - cx;
    dy = Math.max(-0.5 + hy, Math.min(0.5 - hy, cy * esc)) / esc - cy;
  }
  const px = (x) => ((x + dx) * esc + 0.5) * S, py = (y) => (0.5 - (y + dy) * esc) * S;

  const bx0 = Math.max(0, Math.floor(px(x0))), bx1 = Math.min(S, Math.ceil(px(x1))), by0 = Math.max(0, Math.floor(py(y1))), by1 = Math.min(S, Math.ceil(py(y0)));
  for (let y = by0; y < by1; y++) { color.fill(0, (y * S + bx0) * 4, (y * S + bx1) * 4); fondo.fill(-1e9, y * S + bx0, y * S + bx1); }

  // Primero lo opaco en orden; después lo translúcido de atrás hacia delante
  const opacas = [], translucidas = [];
  for (const q of lista) (q.c.modo !== 'recorte' && esTranslucida(q.c.tex) ? translucidas : opacas).push(q);
  translucidas.sort((a, b) => a.prof - b.prof);
  for (const q of opacas) pintar(q, true);
  for (const q of translucidas) pintar(q, false);

  function pintar({ c, v, n, luz }, opaca) {
    const { w, h, d } = c.tex;
    const tr = c.tinte ? c.tinte[0] / 255 : 1, tg = c.tinte ? c.tinte[1] / 255 : 1, tb = c.tinte ? c.tinte[2] / 255 : 1;
    const k = luz / 255, alfaC = c.alfa ?? 1;
    for (let t = 1; t + 1 < n; t++) {
      const a = 0, b = t, e = t + 1;
      const ax = px(v[a * 3]), ay = py(v[a * 3 + 1]), bx = px(v[b * 3]), by = py(v[b * 3 + 1]), cx = px(v[e * 3]), cy = py(v[e * 3 + 1]);
      const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det;
      // Coordenadas baricéntricas lineales: l1 = A1·x + B1·y + C1
      const A1 = (cy - ay) * inv, B1 = -(cx - ax) * inv, C1 = -(A1 * ax + B1 * ay);
      const A2 = -(by - ay) * inv, B2 = (bx - ax) * inv, C2 = -(A2 * ax + B2 * ay);
      const A0 = -A1 - A2, B0 = -B1 - B2, C0 = 1 - C1 - C2;
      const uv = c.uv;
      const u0 = uv[a * 2], v0 = uv[a * 2 + 1], du1 = uv[b * 2] - u0, dv1 = uv[b * 2 + 1] - v0, du2 = uv[e * 2] - u0, dv2 = uv[e * 2 + 1] - v0;
      const z0 = v[a * 3 + 2], dz1 = v[b * 3 + 2] - z0, dz2 = v[e * 3 + 2] - z0;
      const ya = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), yb = Math.min(S - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = ya; y <= yb; y++) {
        const yy = y + 0.5;
        let xa = Math.min(ax, bx, cx), xb = Math.max(ax, bx, cx);
        // Recorte de la fila por los tres lados
        for (let s = 0; s < 3; s++) {
          const A = s === 0 ? A0 : s === 1 ? A1 : A2, B = s === 0 ? B0 : s === 1 ? B1 : B2, C = s === 0 ? C0 : s === 1 ? C1 : C2;
          const r = B * yy + C + 1e-7;
          if (A > 1e-12) xa = Math.max(xa, -r / A); else if (A < -1e-12) xb = Math.min(xb, -r / A); else if (r < 0) xb = -1;
        }
        const ia = Math.max(0, Math.ceil(xa - 0.5)), ib = Math.min(S - 1, Math.floor(xb - 0.5));
        for (let x = ia; x <= ib; x++) {
          const xx = x + 0.5, l1 = A1 * xx + B1 * yy + C1, l2 = A2 * xx + B2 * yy + C2;
          const z = z0 + l1 * dz1 + l2 * dz2, i = y * S + x;
          if (z < fondo[i] - 1e-5) continue;
          let tu = Math.floor((u0 + l1 * du1 + l2 * du2) * w - 1e-6 * (du1 + du2 < 0 ? -1 : 0)), tv = Math.floor((v0 + l1 * dv1 + l2 * dv2) * h);
          if (tu < 0 || tu >= w) tu = tu === w ? w - 1 : ((tu % w) + w) % w;
          if (tv < 0 || tv >= h) tv = tv === h ? h - 1 : ((tv % h) + h) % h;
          const q = (tv * w + tu) * 4, al = (d[q + 3] / 255) * alfaC;
          if (al < 0.1) continue;
          const r = d[q] * k * tr, g = d[q + 1] * k * tg, bl = d[q + 2] * k * tb, j = i * 4;
          if (opaca || al > 0.98) { color[j] = r; color[j + 1] = g; color[j + 2] = bl; color[j + 3] = 1; fondo[i] = z; }
          else {
            const f = 1 - al;
            color[j] = r * al + color[j] * f; color[j + 1] = g * al + color[j + 1] * f; color[j + 2] = bl * al + color[j + 2] * f; color[j + 3] = al + color[j + 3] * f;
          }
        }
      }
    }
  }

  // Promedio de las muestras
  const out = new Uint8Array(tam * tam * 4), M2 = muestras * muestras;
  let visibles = 0;
  for (let y = Math.floor(by0 / muestras); y < Math.ceil(by1 / muestras); y++) for (let x = Math.floor(bx0 / muestras); x < Math.ceil(bx1 / muestras); x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = Math.max(by0, y * muestras); j < Math.min(by1, (y + 1) * muestras); j++) for (let i = Math.max(bx0, x * muestras), q = (j * S + i) * 4; i < Math.min(bx1, (x + 1) * muestras); i++, q += 4) {
      r += color[q]; g += color[q + 1]; b += color[q + 2]; a += color[q + 3];
    }
    if (a <= 0.02 * M2) continue;
    const q = (y * tam + x) * 4;
    out[q] = Math.round((r / a) * 255); out[q + 1] = Math.round((g / a) * 255); out[q + 2] = Math.round((b / a) * 255); out[q + 3] = Math.round((a / M2) * 255);
    visibles++;
  }
  return visibles > 3 ? { w: tam, h: tam, d: out } : null;
}

/** Textura con zonas a medio transparentar (cristal, hielo…). Se calcula una vez por textura. */
export function esTranslucida(t) {
  if (t.translucida === undefined) {
    let n = 0, k = 0;
    for (let i = 3; i < t.d.length; i += 4) { if (t.d[i] > 25 && t.d[i] < 250) n++; if (t.d[i] > 25) k++; }
    t.translucida = n > 0 && n > k * 0.01;
  }
  return t.translucida;
}

/** Superpone capas planas (0 = abajo) ya teñidas. Sale al tamaño de la capa más grande, hasta `tope`. */
export function superponer(capas, tope = 64) {
  const util = capas.filter((c) => c.tex);
  if (!util.length) return null;
  let lado = Math.max(...util.map((c) => Math.max(c.tex.w, c.tex.h)));
  lado = Math.min(tope, Math.max(16, lado));
  const out = new Float32Array(lado * lado * 4);
  for (const { tex, tinte, alfa = 1 } of util) {
    const { w, h, d } = tex, n = Math.max(1, Math.ceil(Math.max(w, h) / lado));
    const tr = tinte ? tinte[0] / 255 : 1, tg = tinte ? tinte[1] / 255 : 1, tb = tinte ? tinte[2] / 255 : 1;
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const q = (Math.floor(((y + (j + 0.5) / n) / lado) * h) * w + Math.floor(((x + (i + 0.5) / n) / lado) * w)) * 4, al = d[q + 3];
        r += d[q] * al; g += d[q + 1] * al; b += d[q + 2] * al; a += al;
      }
      if (!a) continue;
      r = (r / a) * tr; g = (g / a) * tg; b = (b / a) * tb; a = (a / (n * n * 255)) * alfa;
      const q = (y * lado + x) * 4, f = out[q + 3] * (1 - a), s = a + f;
      out[q] = (r * a + out[q] * f) / s; out[q + 1] = (g * a + out[q + 1] * f) / s; out[q + 2] = (b * a + out[q + 2] * f) / s; out[q + 3] = s;
    }
  }
  const d = new Uint8Array(lado * lado * 4);
  let visibles = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (out[i + 3] < 0.01) continue;
    visibles++;
    d[i] = Math.round(out[i]); d[i + 1] = Math.round(out[i + 1]); d[i + 2] = Math.round(out[i + 2]); d[i + 3] = Math.round(out[i + 3] * 255);
  }
  return visibles > 1 ? { w: lado, h: lado, d } : null;
}
