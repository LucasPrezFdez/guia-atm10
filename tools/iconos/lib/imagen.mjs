// Retoques finales de las imágenes: paleta reducida, encuadre y formato.
import sharp from 'sharp';

export const aWebp = (img, esfuerzo = 4) => sharp(Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length), { raw: { width: img.w, height: img.h, channels: 4 } })
  .webp({ lossless: true, effort: esfuerzo }).toBuffer();

/**
 * Reduce los colores de un dibujo propio (corte por la mediana y un repaso de medias).
 * Solo se usa en los bloques dibujados aquí: las texturas originales no se tocan.
 */
export function reducirPaleta(img, tope) {
  const { d } = img, n = d.length / 4;
  const cubos = new Map();
  for (let i = 0; i < n; i++) {
    const q = i * 4;
    if (!d[q + 3]) continue;
    const k = (d[q] >> 2 << 18) | (d[q + 1] >> 2 << 12) | (d[q + 2] >> 2 << 6) | (d[q + 3] >> 2);
    const c = cubos.get(k);
    if (c) { c[0] += d[q]; c[1] += d[q + 1]; c[2] += d[q + 2]; c[3] += d[q + 3]; c[4]++; } else cubos.set(k, [d[q], d[q + 1], d[q + 2], d[q + 3], 1]);
  }
  if (cubos.size <= tope) return img;
  const puntos = [...cubos.values()].map((c) => [c[0] / c[4], c[1] / c[4], c[2] / c[4], c[3] / c[4], c[4]]);
  const caja = (p) => {
    let eje = 0, ancho = -1, peso = 0;
    for (let e = 0; e < 4; e++) {
      let a = 255, b = 0;
      for (const x of p) { if (x[e] < a) a = x[e]; if (x[e] > b) b = x[e]; }
      const w = (b - a) * [0.8, 1, 0.6, 0.7][e];
      if (w > ancho) { ancho = w; eje = e; }
    }
    for (const x of p) peso += x[4];
    return { p, eje, peso, nota: p.length < 2 ? -1 : ancho * Math.sqrt(peso) };
  };
  const cajas = [caja(puntos)];
  while (cajas.length < tope) {
    let m = 0;
    for (let i = 1; i < cajas.length; i++) if (cajas[i].nota > cajas[m].nota) m = i;
    const c = cajas[m];
    if (c.nota <= 0) break;
    c.p.sort((a, b) => a[c.eje] - b[c.eje]);
    let s = 0, i = 0;
    while (i < c.p.length - 1 && s + c.p[i][4] <= c.peso / 2) s += c.p[i++][4];
    i = Math.max(1, Math.min(c.p.length - 1, i));
    cajas[m] = caja(c.p.slice(0, i));
    cajas.push(caja(c.p.slice(i)));
  }
  let colores = cajas.map(({ p, peso }) => [0, 1, 2, 3].map((e) => p.reduce((s, x) => s + x[e] * x[4], 0) / peso));
  const cerca = (x) => {
    let m = 0, v = Infinity;
    for (let i = 0; i < colores.length; i++) {
      const c = colores[i], a = x[0] - c[0], b = x[1] - c[1], e = x[2] - c[2], f = x[3] - c[3], t = a * a * 2 + b * b * 3 + e * e + f * f * 2;
      if (t < v) { v = t; m = i; }
    }
    return m;
  };
  const sumas = colores.map(() => [0, 0, 0, 0, 0]);
  for (const x of puntos) { const s = sumas[cerca(x)]; for (let e = 0; e < 4; e++) s[e] += x[e] * x[4]; s[4] += x[4]; }
  colores = sumas.map((s, i) => (s[4] ? s.slice(0, 4).map((v) => Math.round(v / s[4])) : colores[i]));
  const destino = new Map();
  for (const [k, c] of cubos) destino.set(k, colores[cerca([c[0] / c[4], c[1] / c[4], c[2] / c[4], c[3] / c[4]])]);
  const out = new Uint8Array(d.length);
  for (let i = 0; i < n; i++) {
    const q = i * 4;
    if (!d[q + 3]) continue;
    const c = destino.get((d[q] >> 2 << 18) | (d[q + 1] >> 2 << 12) | (d[q + 2] >> 2 << 6) | (d[q + 3] >> 2));
    out[q] = c[0]; out[q + 1] = c[1]; out[q + 2] = c[2]; out[q + 3] = c[3] > 247 ? 255 : c[3];
  }
  return { w: img.w, h: img.h, d: out };
}

/** Recorta lo transparente, lo centra en un cuadrado y lo amplía por píxeles enteros hasta `lado`. */
export function encuadrar(img, lado, margen = 1) {
  const { w, h, d } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return img;
  const an = x1 - x0 + 1, al = y1 - y0 + 1, mayor = Math.max(an, al) + 2 * margen;
  const k = Math.max(1, Math.floor(lado / mayor)), n = Math.ceil(1 / Math.min(1, lado / mayor));
  const out = new Uint8Array(lado * lado * 4);
  const ox = Math.round((lado - (an * k) / n) / 2), oy = Math.round((lado - (al * k) / n) / 2);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const sx = x0 + Math.floor(((x - ox) * n) / k), sy = y0 + Math.floor(((y - oy) * n) / k);
    if (sx < x0 || sy < y0 || sx > x1 || sy > y1) continue;
    const q = (sy * w + sx) * 4, p = (y * lado + x) * 4;
    out[p] = d[q]; out[p + 1] = d[q + 1]; out[p + 2] = d[q + 2]; out[p + 3] = d[q + 3];
  }
  return { w: lado, h: lado, d: out };
}

// Fotos y capturas: sin pérdida solo si quedan ligeras; si no, calidad 90 (a la vista, igual)
export async function comprimir(s, tope = 24_000) {
  const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const otra = () => sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
  const a = await otra().webp({ lossless: true, effort: 4 }).toBuffer();
  if (a.length <= tope) return a;
  const b = await otra().webp({ quality: 90, alphaQuality: 100, effort: 4, smartSubsample: true }).toBuffer();
  return b.length < a.length ? b : a;
}
