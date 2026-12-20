// Lector de PNG síncrono y sin dependencias: miles de texturas de 16x16 se leen mucho
// más rápido así que pasando cada una por una biblioteca asíncrona.
import zlib from 'node:zlib';

const PASOS = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

/** Devuelve {w, h, d} con d en RGBA de 8 bits, o null si no es un PNG válido. */
export function leerPng(b) {
  if (!b || b.length < 33 || b.readUInt32BE(0) !== 0x89504e47) return null;
  let p = 8, w = 0, h = 0, bits = 8, tipo = 6, entrelazado = 0, paleta = null, trns = null;
  const trozos = [];
  while (p + 8 <= b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), c = b.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); bits = c[8]; tipo = c[9]; entrelazado = c[12]; }
    else if (t === 'PLTE') paleta = c;
    else if (t === 'tRNS') trns = c;
    else if (t === 'IDAT') trozos.push(c);
    else if (t === 'IEND') break;
    p += 12 + n;
  }
  const canales = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo];
  if (!w || !h || !canales || !trozos.length) return null;
  let datos;
  try { datos = zlib.inflateSync(trozos.length === 1 ? trozos[0] : Buffer.concat(trozos), { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch { return null; }
  const d = new Uint8Array(w * h * 4);
  const bpp = Math.max(1, (canales * bits) >> 3);
  let o = 0;
  const pasada = (x0, y0, dx, dy) => {
    const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy);
    if (pw <= 0 || ph <= 0) return;
    const fila = Math.ceil((pw * canales * bits) / 8);
    let ant = new Uint8Array(fila), act = new Uint8Array(fila);
    for (let y = 0; y < ph; y++) {
      const f = datos[o++];
      for (let i = 0; i < fila; i++) {
        const v = datos[o + i] ?? 0, a = i >= bpp ? act[i - bpp] : 0, s = ant[i], c = i >= bpp ? ant[i - bpp] : 0;
        let r = v;
        if (f === 1) r += a; else if (f === 2) r += s; else if (f === 3) r += (a + s) >> 1;
        else if (f === 4) { const q = a + s - c, pa = Math.abs(q - a), pb = Math.abs(q - s), pc = Math.abs(q - c); r += pa <= pb && pa <= pc ? a : pb <= pc ? s : c; }
        act[i] = r;
      }
      o += fila;
      for (let x = 0; x < pw; x++) {
        const q = ((y0 + y * dy) * w + x0 + x * dx) * 4;
        const m = (k) => {
          const i = x * canales + k;
          if (bits === 8) return act[i];
          if (bits === 16) return act[i * 2];
          const n = 8 / bits, v = (act[Math.floor(i / n)] >> (8 - bits * ((i % n) + 1))) & ((1 << bits) - 1);
          return tipo === 3 ? v : Math.round((v * 255) / ((1 << bits) - 1));
        };
        if (tipo === 3) {
          const i = m(0);
          d[q] = paleta?.[i * 3] ?? 0; d[q + 1] = paleta?.[i * 3 + 1] ?? 0; d[q + 2] = paleta?.[i * 3 + 2] ?? 0;
          d[q + 3] = trns && i < trns.length ? trns[i] : 255;
        } else if (tipo === 0 || tipo === 4) {
          const v = m(0);
          d[q] = d[q + 1] = d[q + 2] = v;
          d[q + 3] = tipo === 4 ? m(1) : trns && bits <= 8 && (bits === 8 ? v : Math.round((v / 255) * ((1 << bits) - 1))) === trns.readUInt16BE(0) ? 0 : 255;
        } else {
          d[q] = m(0); d[q + 1] = m(1); d[q + 2] = m(2);
          d[q + 3] = tipo === 6 ? m(3) : trns && bits === 8 && d[q] === trns[1] && d[q + 1] === trns[3] && d[q + 2] === trns[5] ? 0 : 255;
        }
      }
      [ant, act] = [act, ant];
    }
  };
  if (entrelazado) for (const s of PASOS) pasada(...s); else pasada(0, 0, 1, 1);
  return { w, h, d };
}
