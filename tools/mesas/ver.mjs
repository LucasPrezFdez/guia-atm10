// Para revisar plantillas. Enseña recetas reales colocadas en su pantalla y comprueba que todas caben.
//   node tools/mesas/ver.mjs <mod, tipo o archivo.json>… [--foto salida.png] [--n recetas por tipo]
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import sharp from 'sharp';
import { SALIDA } from '../entorno.mjs';
import { mesaDe } from '../../src/lib/colocar.ts';
import { ARCHIVOS, ESCALA, dibujar, icono, leerPlantillas, reunirTexturas, variantes } from './comun.mjs';

const args = process.argv.slice(2), opcion = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const foto = opcion('--foto', ''), cuantas = +opcion('--n', 2);
const todas = leerPlantillas(ARCHIVOS, console.log), quiero = args.flatMap((a) => (a.endsWith('.json') ? Object.keys(leerPlantillas(ARCHIVOS.filter((f) => f === a))) : [a]));
const db = new DatabaseSync(join(SALIDA, 'atm10.db'), { readOnly: true });
const tipos = db.prepare('SELECT tipo, count(*) n, max(titulo) titulo FROM receta GROUP BY tipo ORDER BY n DESC').all().filter((t) => !quiero.length || quiero.some((q) => q === t.tipo || (!q.includes(':') && t.tipo.startsWith(q + ':'))));
const mias = Object.fromEntries(Object.entries(todas).filter(([k]) => !quiero.length || tipos.some((t) => t.tipo === k || todas[t.tipo] === k)));
const { hay } = reunirTexturas({ ...mias, base: todas['minecraft:crafting_shaped'] ?? { tam: [1, 1] } });
for (const [k, t] of Object.entries(mias)) {
  if (typeof t === 'string' && !todas[t]) console.log(`✗ ${k}: copia de ${t}, que no existe`);
  if (!db.prepare("SELECT 1 FROM receta WHERE tipo = ?").get(k)) console.log(`✗ ${k}: ninguna receta es de este tipo`);
  for (const p of variantes(t)) await dibujar(p, hay, (a) => console.log(`✗ ${k}: ${a}`));
}
const fichas = [], cuenta = { propia: 0, crafteo: 0, generica: 0 };
for (const t of tipos) {
  const l = db.prepare('SELECT * FROM receta WHERE tipo = ?').all(t.tipo).map((r) => ({ ...r, entradas: JSON.parse(r.entradas), salidas: JSON.parse(r.salidas), notas: JSON.parse(r.notas) }));
  let bien = 0, fuera = 0, encima = 0, peor = null, primera = null;
  const formas = new Map();
  for (const r of l) {
    const m = mesaDe(todas, r); r.mesa = m;
    if (m.imagen) bien++; else peor ??= r;
    const c = m.huecos, sale = (q) => q.x < 0 || q.y < 0 || q.x + q.w > m.tam[0] || q.y + q.h > m.tam[1];
    if (c.some(sale)) { fuera++; primera ??= r; }
    if (c.some((a, i) => c.some((b, j) => j > i && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))) { encima++; primera ??= r; }
    const f = `${m.imagen}|${r.entradas.filter(Boolean).length}|${r.salidas.filter(Boolean).length}`;
    if (!formas.has(f)) formas.set(f, r);
  }
  const propia = !!todas[t.tipo], clase = propia ? 'propia' : bien ? 'crafteo' : 'generica';
  cuenta[clase]++;
  console.log(`${!propia && !bien ? '·' : bien === l.length && !fuera && !encima ? '✓' : '✗'} ${t.tipo} (${t.titulo}) ${clase}: caben ${bien}/${l.length}${fuera ? `, ${fuera} con huecos fuera` : ''}${encima ? `, ${encima} con huecos encima de otros` : ''}${propia && peor ? ` · no cabe ${peor.id} E${peor.entradas.filter(Boolean).length} S${peor.salidas.filter(Boolean).length}` : ''}`);
  // Para la foto, las que más y las que menos huecos tienen, y siempre la que falla
  const variadas = [...formas.values()].sort((a, b) => b.mesa.huecos.length - a.mesa.huecos.length);
  fichas.push(...new Set([primera, propia ? peor : null, variadas[0], variadas.at(-1), ...variadas].filter(Boolean).slice(0, cuantas)));
}
console.log(cuenta);

if (foto) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), capas = [], ANCHO = 1500;
  let x = 8, y = 8, alto = 0;
  for (const r of fichas.slice(0, 60)) {
    const { mesa: m } = r, w = Math.max(m.tam[0] * ESCALA, 250) + 12, h = m.tam[1] * ESCALA + 44;
    if (x + w > ANCHO) { x = 8; y += alto + 10; alto = 0; }
    const [, n] = m.imagen?.match(/_(\d+)$/) ?? [];
    const p = m.imagen && Object.entries(todas).flatMap(([k, t]) => variantes(t).map((v, i) => [k.replace(/[:/]/g, '_') + (i ? '_' + i : ''), v])).find(([k]) => k === m.imagen)?.[1];
    const fondo = p ? await (await dibujar(p, hay)).png().toBuffer() : null, dibujos = [];
    if (fondo) dibujos.push({ input: fondo, left: 6, top: 34 });
    let svg = `<rect width="${w}" height="${h}" fill="#c6c6c6"/><text x="6" y="13" font-family="Segoe UI" font-size="12" fill="#000">${esc(r.tipo)}${n ? ' #' + n : ''}</text><text x="6" y="28" font-family="Segoe UI" font-size="11" fill="#555">${esc(r.id.slice(0, 48))}</text>`, textos = '';
    for (const q of m.huecos) {
      const X = 6 + q.x * ESCALA, Y = 34 + q.y * ESCALA, W = q.w * ESCALA, H = q.h * ESCALA, b = icono(q.hueco.o?.length ? 'i/' + q.hueco.o[0] : 'f/' + q.hueco.f);
      if (m.marco) svg += `<rect x="${X - 2}" y="${Y - 2}" width="${W + 4}" height="${H + 4}" fill="#8b8b8b"/>`;
      if (b) dibujos.push({ input: await sharp(b).resize(W, H, { fit: q.hueco.o?.length ? 'contain' : 'cover', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), left: Math.round(X), top: Math.round(Y) });
      // Azul lo que entra y rojo lo que sale, con su número de orden
      const { i } = q;
      textos += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="none" stroke="${q.sale ? '#e00000' : '#0040ff'}" stroke-width="1"/><text x="${X + 1}" y="${Y + 10}" font-family="Segoe UI" font-size="10" font-weight="700" fill="${q.sale ? '#e00000' : '#0040ff'}" stroke="#fff" stroke-width="2" paint-order="stroke">${i}</text>`;
    }
    const s = (c) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${c}</svg>`);
    const dentro = dibujos.filter((d) => d.left >= 0 && d.top >= 0);
    try { capas.push({ input: await sharp(s(svg)).composite([...dentro, { input: s(textos), left: 0, top: 0 }]).png().toBuffer(), left: x, top: y }); } catch (e) { console.log('sin foto:', r.id, e.message); }
    x += w + 8; alto = Math.max(alto, h);
  }
  await sharp({ create: { width: ANCHO, height: y + alto + 8, channels: 3, background: '#3a3a3a' } }).composite(capas).png().toFile(foto);
  console.log('foto:', foto, fichas.length > 60 ? `(solo 60 de ${fichas.length} recetas: pide menos tipos)` : '');
}
