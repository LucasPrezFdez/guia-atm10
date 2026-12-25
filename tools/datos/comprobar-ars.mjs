// Comprueba los datos de la página de hechizos (src/lib/ars): que cada hechizo se puede escribir en el juego, que cabe
// donde se recomienda y que sus glifos y objetos existen en datos/atm10.db. Usa el mismo motor que la app.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BASE } from './comun.mjs';
import { coste, dondeCabe, nivel, valida } from '../../src/lib/ars/motor.ts';

const lee = (n) => JSON.parse(readFileSync(new URL(`../../src/lib/ars/${n}.json`, import.meta.url), 'utf8'));
const glifos = lee('glifos'), hechizos = lee('hechizos'), objetos = lee('lanzadores'), mana = lee('mana');
const fallos = [], E = (d, t) => fallos.push(`${d}: ${t}`);
const G = new Map(glifos.map((g) => [g.id, g])), O = new Map(objetos.map((o) => [o.id, o]));
const db = new DatabaseSync(BASE, { readOnly: true }), q = db.prepare('SELECT 1 FROM objeto WHERE id = ?'), existe = (id, d) => q.get(id) || E(d, `no existe el objeto ${id}`);

if (G.size !== glifos.length) E('glifos', 'hay ids repetidos');
for (const g of glifos) {
  existe(g.id, g.id);
  for (const a of g.admite) if (G.get(a)?.tipo !== 'aumento' || !g.aumentos[a]) E(g.id, `aumento sin explicar o que no existe: ${a}`);
  for (const a of Object.keys(g.aumentos)) if (!g.admite.includes(a)) E(g.id, `explica un aumento que no admite: ${a}`);
  for (const a of [...g.prohibidos, ...Object.keys(g.limites), ...Object.keys(g.costes)]) if (!G.has(a)) E(g.id, `glifo desconocido: ${a}`);
}
for (const o of objetos) {
  existe(o.icono ?? o.id, o.id);
  for (const g of [o.laPone, ...(o.gratis ?? []), ...(o.admite === 'todas' ? [] : o.admite), ...(o.veta ?? [])]) if (g && !G.has(g)) E(o.id, `glifo desconocido: ${g}`);
}
for (const f of mana.focos) existe(f.id, f.nombre);
const ids = new Set(), iguales = new Map();
for (const h of hechizos) {
  if (ids.has(h.id)) E(h.id, 'id repetido');
  ids.add(h.id);
  const l = h.glifos.map((x) => G.get(x) ?? E(h.id, `glifo desconocido: ${x}`)).filter((x) => x?.id);
  const k = h.glifos.join();
  if (iguales.has(k)) E(h.id, `lleva los mismos glifos que ${iguales.get(k)}`);
  iguales.set(k, h.id);
  for (const f of valida(l, mana.resetLimits)) E(h.id, f.texto);
  if (l.length > 20) E(h.id, 'más de 20 glifos');
  for (const x of h.en) { const o = O.get(x), c = o?.guarda && dondeCabe(l, [o])[0]; if (!c) E(h.id, `${x} no guarda hechizos`); else if (!c.ok) E(h.id, `no cabe en ${o.nombre}: ${c.porque}`); }
  if (!h.en.length) E(h.id, 'no recomienda ningún objeto');
}
const usados = new Set(hechizos.flatMap((h) => h.glifos)), costes = hechizos.map((h) => coste(h.glifos.map((x) => G.get(x)).filter(Boolean)));
console.log(`${glifos.length} glifos, ${objetos.length} objetos y ${hechizos.length} hechizos, de ${Math.min(...costes)} a ${Math.max(...costes)} de maná`);
for (const n of [1, 2, 3]) console.log(`  de nivel ${n}: ${hechizos.filter((h) => nivel(h.glifos.map((x) => G.get(x)).filter(Boolean)) === n).length}`);
console.log('Glifos que no salen en ningún hechizo:', glifos.filter((g) => !usados.has(g.id)).map((g) => g.nombre).join(', ') || 'ninguno');
for (const f of fallos) console.log('✗ ' + f);
console.log(fallos.length ? `${fallos.length} fallos` : 'Todo bien');
process.exit(fallos.length ? 1 : 0);
