// Comprueba que lo que citan src/lib/bosses.json, src/lib/caza/caza.json, src/lib/conceptos.json y tools/datos/origenes.json existe en
// datos/atm10.db (solo lectura). Pasarlo al actualizar ATM10: node tools/datos/comprobar-fichas.mjs
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const lee = (r) => JSON.parse(fs.readFileSync(new URL(r, import.meta.url), 'utf8'));
const { jefes } = lee('../../src/lib/bosses.json'), { conceptos, alias, porTutorial } = lee('../../src/lib/conceptos.json'), origenes = lee('./origenes.json');
const db = new DatabaseSync(new URL('../../datos/atm10.db', import.meta.url), { readOnly: true });
const objetos = new Set(db.prepare('SELECT id FROM objeto').all().map((x) => x.id)), mods = new Set(db.prepare('SELECT id FROM mod').all().map((x) => x.id));
const tutoriales = new Map(db.prepare('SELECT id, indice FROM tutorial').all().map((x) => [x.id, new Set(JSON.parse(x.indice).map((h) => h.id))]));
const errores = [], E = (donde, que) => errores.push(`${donde}: ${que}`);
const objeto = (id, d) => objetos.has(id) || E(d, `no existe el objeto ${id}`);
const tutorial = (id, seccion, d) => { if (!tutoriales.has(id)) E(d, `no existe el tutorial ${id}`); else if (seccion && !tutoriales.get(id).has(seccion)) E(d, `${id} no tiene la sección ${seccion}`); };

const dichos = new Map();
function nombres(x, clave) {
  for (const a of new Set([x.nombre, ...x.alias])) { if (dichos.has(a)) E(clave, `«${a}» ya es de ${dichos.get(a)}`); dichos.set(a, clave); }
}
function ficha(x, clave, obligatorios) {
  for (const k of obligatorios) if (x[k] == null || x[k] === '' || x[k].length === 0) E(clave, `falta «${k}»`);
  if (dichos.has(clave)) E(clave, 'repetida');
  dichos.set(clave, clave);
  nombres(x, clave);
  objeto(x.icono, clave);
  if (x.tutorial) tutorial(x.tutorial, x.seccion, clave);
}
for (const j of jefes) {
  ficha(j, 'b/' + j.id, ['nombre', 'tipo', 'dimension', 'donde']);
  if (j.mod !== 'minecraft' && !mods.has(j.mod)) E('b/' + j.id, `no está el mod ${j.mod}`);
  if (j.vida == null && !j.vidaTexto && !j.fases?.length) E('b/' + j.id, 'sin vida ni explicación');
  for (const o of [...(j.necesita ?? []), ...j.suelta.map((s) => s.o)]) objeto(o, 'b/' + j.id);
}
// ---------- Caza de bosses ----------
const { tramos, guias, arenas, metodos } = lee('../../src/lib/caza/caza.json'), porId = new Set(jefes.map((j) => j.id)), puestos = tramos.flatMap((t) => t.bosses.map((b) => b.id));
for (const id of puestos) if (!guias[id]) E('caza ' + id, 'no tiene guía');
if (new Set(puestos).size !== puestos.length) E('caza', 'hay un boss repetido en el orden');
for (const [id, g] of Object.entries(guias)) {
  const d = 'caza ' + id;
  if (!porId.has(id)) E(d, 'no hay ninguna ficha con ese id');
  if (!puestos.includes(id)) E(d, 'no está en el orden');
  for (const k of ['lugar', 'objetivo', 'listo', 'lleva', 'encuentra', 'pelea', 'error', 'ganas']) if (!g[k]?.length) E(d, `falta «${k}»`);
  for (const x of [...g.lleva, ...g.ganas, ...g.encuentra, ...g.llega, ...g.invoca]) if (x.o) objeto(x.o, d);
  // El número de cada punto del plano es el del paso
  for (const p of g.plano?.puntos ?? []) if (!g.llega[p.n - 1]) E(d, `el punto ${p.n} del plano no tiene paso`);
}
for (const [m, id] of Object.entries(arenas)) if (!porId.has(m) || !guias[id]) E('caza', `el minijefe ${m} no lleva a ninguna guía`);
for (const m of metodos) objeto(m.icono, m.nombre);
for (const c of conceptos) { ficha(c, 'c/' + c.id, ['nombre', 'que', 'como']); for (const o of c.objetos) objeto(o, 'c/' + c.id); }
function clave(k, d) {
  if (k.startsWith('o/')) objeto(k.slice(2), d);
  else if (k.startsWith('t/')) tutorial(...k.slice(2).split('#').concat(undefined).slice(0, 2), d);
  else if (!dichos.has(k)) E(d, `no existe la ficha ${k}`);
}
for (const [a, k] of Object.entries(alias)) clave(k, `alias «${a}»`);
for (const [t, l] of Object.entries(porTutorial)) { tutorial(t, undefined, 'porTutorial'); for (const [a, k] of Object.entries(l)) clave(k, `${t} «${a}»`); }
for (const o of Object.keys(origenes)) objeto(o, 'origenes.json');

for (const e of errores) console.log('ERROR', e);
console.log(`${jefes.length} jefes, ${puestos.length} guías de caza, ${conceptos.length} conceptos, ${Object.keys(alias).length} alias, ${Object.keys(origenes).length} orígenes a mano. ${errores.length} errores.`);
process.exit(errores.length ? 1 : 0);
