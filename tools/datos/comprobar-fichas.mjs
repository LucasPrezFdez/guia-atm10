// Comprueba que lo que citan src/lib/bosses.json, src/lib/arenas.json, src/lib/conceptos.json y tools/datos/origenes.json existe en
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
const { arenas, metodos } = lee('../../src/lib/arenas.json'), porId = new Map(jefes.map((j) => [j.id, j]));
for (const a of arenas) {
  const d = 'arena ' + a.id;
  if (!porId.has(a.id)) E(d, 'no hay ningún jefe con ese id');
  for (const k of ['lugar', 'brujula', 'altura', 'tamano', 'separacion', 'reconocer', 'biomas', 'lleva', 'pasos', 'ojo_con']) if (!a[k]?.length) E(d, `falta «${k}»`);
  for (const o of [a.ojo, ...a.lleva.map((x) => x.o), ...a.pasos.map((x) => x.o).filter(Boolean)]) objeto(o, d);
  for (const m of a.minijefes) if (!porId.has(m)) E(d, `no existe el minijefe ${m}`);
}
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
console.log(`${jefes.length} jefes, ${conceptos.length} conceptos, ${Object.keys(alias).length} alias, ${Object.keys(origenes).length} orígenes a mano. ${errores.length} errores.`);
process.exit(errores.length ? 1 : 0);
