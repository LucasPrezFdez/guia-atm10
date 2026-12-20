// Hojas de contacto para revisar los iconos a ojo.
//   node tools/iconos/hojas.mjs salida.png "i/create:" [columnas filas celda inicio|azar]
// El filtro es un prefijo de clave, una expresión (re=…) o un archivo con una clave por línea (@archivo).
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
import { SALIDA } from './lib/rutas.mjs';

const [, , salida, filtro = 'm/', cols = 14, filas = 8, celda = 72, desde = '0'] = process.argv;
const C = +cols, F = +filas, L = +celda;
const db = new DatabaseSync(process.env.BASE ?? SALIDA, { readOnly: true });
let claves;
if (filtro.startsWith('@')) claves = fs.readFileSync(filtro.slice(1), 'utf8').split(/\r?\n/).filter(Boolean);
else {
  claves = db.prepare('SELECT clave FROM icono').all().map((r) => r.clave);
  const m = /^re=(.*)$/.exec(filtro);
  claves = m ? claves.filter((c) => new RegExp(m[1]).test(c)) : claves.filter((c) => c.startsWith(filtro));
  claves.sort();
}
const total = claves.length;
if (desde === 'azar') { const paso = total / (C * F); if (paso > 1) claves = Array.from({ length: C * F }, (_, i) => claves[Math.floor(i * paso)]); }
else claves = claves.slice(+desde, +desde + C * F);
const leer = db.prepare('SELECT datos FROM icono WHERE clave = ?');
const piezas = [];
let textos = '';
const letras = Math.floor((L + 8) / 4.6);
for (let i = 0; i < claves.length; i++) {
  const x = (i % C) * (L + 8) + 4, y = Math.floor(i / C) * (L + 30) + 4;
  const b = leer.get(claves[i])?.datos;
  if (b) {
    const meta = await sharp(b).metadata();
    const nucleo = meta.width < L ? 'nearest' : 'lanczos3';
    piezas.push({ input: await sharp(b).resize(L, L, { fit: 'contain', kernel: nucleo, background: '#0000' }).png().toBuffer(), left: x, top: y });
  } else textos += `<rect x="${x}" y="${y}" width="${L}" height="${L}" fill="#f0f"/>`;
  const n = claves[i].replace(/^[a-z]\//, '').replace(/&/g, '&amp;');
  const lineas = n.includes(':') ? [n.split(':')[0].slice(0, letras), n.split(':')[1].slice(0, letras)] : [n.slice(0, letras), n.slice(letras, letras * 2)];
  lineas.forEach((t, k) => { textos += `<text x="${x}" y="${y + L + 9 + k * 10}" font-family="Consolas" font-size="8.4" fill="#fff">${t}</text>`; });
}
const W = C * (L + 8), H = Math.ceil(claves.length / C) * (L + 30) + 4;
await sharp({ create: { width: W, height: H, channels: 4, background: '#5b5b66' } })
  .composite([...piezas, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${textos}</svg>`), left: 0, top: 0 }])
  .png().toFile(salida);
console.log(`${claves.length} de ${total} → ${salida}`);
