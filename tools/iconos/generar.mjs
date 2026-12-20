// Genera datos/iconos.db con todas las imágenes de la app.
//   node tools/iconos/generar.mjs            → todo
//   node tools/iconos/generar.mjs m t        → solo esos tipos; el resto se conserva de la base anterior
// Variables para pruebas: DESTINO (otra base), FILTRO (expresión sobre la clave o @archivo con claves), INFORME e HILOS (máximo 6).
import fs from 'node:fs';
import { Worker } from 'node:worker_threads';
import { construirIndice, Recursos } from './lib/recursos.mjs';
import { prepararEncargos } from './lib/preparar.mjs';
import { Base } from './lib/base.mjs';
import { INFORME, SALIDA } from './lib/rutas.mjs';

const HILOS = Math.min(6, Math.max(1, Number(process.env.HILOS ?? 6)));
const destino = process.env.DESTINO ?? SALIDA;
const t0 = Date.now();
const seg = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
const solo = process.argv.slice(2);

const indice = construirIndice();
console.log(`Índice: ${indice.entradas.size} recursos de ${indice.jares.length} jar (${seg()})`);
const f = process.env.FILTRO, lista = f?.startsWith('@') && new Set(fs.readFileSync(f.slice(1), 'utf8').split(/\s+/));
const filtro = f && (lista ? { test: (k) => lista.has(k) } : new RegExp(f));
const encargos = prepararEncargos(new Recursos(indice)).filter((e) => (!solo.length || solo.includes(e.clave.split('/')[0])) && (!filtro || filtro.test(e.clave)));
console.log(`Encargos: ${encargos.length} (${seg()})`);

const base = new Base(destino);
if (solo.length && !filtro) base.conservar(solo);

const informe = {}, notas = [], avisos = [], mods = new Map();
const tandas = [];
let hechos = 0;
// Tandas con objetos del mismo mod: así cada trabajador aprovecha lo que ya tiene leído
for (let i = 0; i < encargos.length; i += 120) tandas.push(encargos.slice(i, i + 120));
const total = tandas.length;
await Promise.all(Array.from({ length: Math.min(HILOS, tandas.length) }, () => new Promise((bien, mal) => {
  const w = new Worker(new URL('./trabajador.mjs', import.meta.url), { workerData: { indice } });
  const dar = () => { const t = tandas.shift(); if (t) w.postMessage(t); else { w.terminate(); bien(); } };
  w.on('message', ({ salida, fallos }) => {
    hechos++;
    if (process.env.ATM10_PROGRESO) console.log(`PROGRESO ${(hechos / total).toFixed(3)}`);
    for (const x of fallos) notas.push(`regla\t${x}`);
    for (const s of salida) {
      const r = informe[s.clave.split('/')[0]] ??= { fiel: 0, alternativa: 0, nada: 0, error: 0, bytes: 0 };
      r[s.calidad]++;
      const [tipo, id] = [s.clave.slice(0, 1), s.clave.slice(2)];
      if (tipo === 'i') { const m = mods.get(id.split(':')[0]) ?? mods.set(id.split(':')[0], { total: 0, con: 0 }).get(id.split(':')[0]); m.total++; if (s.datos) m.con++; }
      if (/[mt]/.test(tipo) && !s.datos) avisos.push(`${s.clave} se queda sin imagen${s.error ? `: ${s.error.split('\n')[0]}` : ''}`);
      if (s.datos) { base.meter(s.clave, s.datos); r.bytes += s.datos.length; }
      if (s.calidad !== 'fiel') notas.push(`${s.calidad}\t${s.clave}${s.error ? `\t${s.error.replace(/\s+/g, ' ')}` : ''}${s.nota ? `\t${s.nota}` : ''}`);
    }
    dar();
  });
  w.on('error', mal);
  dar();
})));
// Avisos: lo que apunta a un fallo del generador y no a un objeto sin dibujo
for (const [m, n] of mods) if (!n.con) avisos.push(`el mod ${m} se queda a cero: ninguno de sus ${n.total} objetos tiene imagen`);
const errores = notas.filter((x) => x.startsWith('error')), reglas = notas.filter((x) => x.startsWith('regla'));
if (errores.length) avisos.push(`${errores.length} encargos han fallado con un error; el primero: ${errores[0].slice(0, 300)}`);
if (reglas.length) avisos.push(`${reglas.length} reglas especiales han fallado (se usó el dibujo normal); la primera: ${reglas[0].slice(0, 300)}`);
if (!filtro) {
  const por = {}, perdidas = base.perdidas();
  for (const k of perdidas) { const g = /^[if]/.test(k) ? k.split(':')[0] : k.slice(0, 1); por[g] = (por[g] ?? 0) + 1; }
  if (perdidas.length) avisos.push(`${perdidas.length} claves de la base anterior ya no están: ${Object.entries(por).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([g, n]) => `${g} ${n}`).join(', ')}`);
}
await base.cerrar();
fs.writeFileSync(process.env.INFORME ?? INFORME, notas.sort().join('\n'));
for (const t in informe) console.log(`${t}/`, JSON.stringify(informe[t]));
console.log(`${base.vistas.size} imágenes distintas. ${destino}: ${(fs.statSync(destino).size / 1e6).toFixed(1)} MB en ${seg()}`);
for (const a of avisos) console.warn(`AVISO: ${a}`);
if (!avisos.length) console.log('Sin avisos.');
