// Comprueba los datos de la página de equipo (src/lib/equipo): que las piezas y las mejoras existen en datos/atm10.db,
// que no falta ninguna armadura de las etiquetas del modpack y que los equipos de serie se pueden montar. Usa el motor de la app.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BASE } from './comun.mjs';
import { reunir } from './fuentes.mjs';
import { calcula, HUECOS, indexa, piezaDe, recibe, sitios } from '../../src/lib/equipo/motor.ts';

const lee = (n) => JSON.parse(readFileSync(new URL(`../../src/lib/equipo/${n}.json`, import.meta.url), 'utf8'));
const conjuntos = lee('conjuntos'), mejoras = lee('mejoras'), reglas = lee('reglas'), serie = lee('de-serie'), plan = lee('plan');
const fallos = [], E = (d, t) => fallos.push(`${d}: ${t}`);
const db = new DatabaseSync(BASE, { readOnly: true }), q = db.prepare('SELECT 1 FROM objeto WHERE id = ?'), existe = (id, d) => q.get(id) || E(d, `no existe el objeto ${id}`);
const OPS = ['suma', 'base', 'total'], CLASES = ['combate', 'magia', 'energia', 'utilidad', 'adorno'];
const atributos = (l, d) => { for (const x of l ?? []) { if (typeof x.n !== 'number' || !OPS.includes(x.op)) E(d, `atributo mal escrito: ${JSON.stringify(x)}`); if (!reglas.atributos[x.a]) E(d, `atributo sin nombre: ${x.a}`); } };
const repetidos = (l, d) => { const v = new Set(); for (const x of l) { if (v.has(x)) E(d, `repetido: ${x}`); v.add(x); } };

repetidos(conjuntos.map((c) => c.id), 'conjuntos'); repetidos(mejoras.map((m) => m.id), 'mejoras'); repetidos(reglas.gemas.map((g) => g.id), 'gemas');
const tipos = new Set(mejoras.map((m) => m.tipo)), ids = new Set(conjuntos.map((c) => c.id));
for (const c of conjuntos) {
  if (!CLASES.includes(c.clase)) E(c.id, `clase desconocida: ${c.clase}`);
  if (!c.piezas.length) E(c.id, 'sin piezas');
  repetidos(c.piezas.map((z) => z.id), c.id);
  for (const z of c.piezas) {
    existe(z.id, c.id); atributos(z.atr, z.id);
    if (!HUECOS.includes(z.h)) E(z.id, `hueco desconocido: ${z.h}`);
    for (const k of ['arm', 'dur', 'emp', 'uso', 'enc']) if (z[k] !== null && !(z[k] >= 0)) E(z.id, `${k} no es un número`);
    for (const p of z.pas) if (!p.k || !p.n || !p.t) E(z.id, `pasiva a medias: ${JSON.stringify(p)}`);
    for (const [t, x] of Object.entries(z.huecos ?? {})) { if (!tipos.has(t)) E(z.id, `hueco sin mejoras: ${t}`); if (!sitios(x).length) E(z.id, `hueco vacío: ${t}`); }
  }
  for (const j of c.juntas) { atributos(j.atr, c.id); if (!(j.piezas >= 1) || !j.n || !j.t) E(c.id, 'bonus de conjunto a medias'); }
}
for (const m of mejoras) { m.porNivel.forEach((l) => atributos(l, m.id)); for (const c of m.en) if (!ids.has(c)) E(m.id, `conjunto desconocido: ${c}`); if (!m.t) E(m.id, 'sin explicar'); }
for (const g of reglas.gemas) for (const [h, l] of Object.entries(g.por)) { if (!HUECOS.includes(h)) E(g.id, `hueco desconocido: ${h}`); for (const x of Object.values(l)) atributos(x.atr, g.id); }
for (const e of reglas.encantamientos) for (const l of e.atrPorNivel ?? []) atributos(l, e.id);
for (const f of plan) for (const id of [f.icono, ...f.pasos.flatMap((p) => [p.objeto, ...(p.lleva ?? []).map((x) => x[0])])]) if (id) existe(id, 'plan');

for (const a of reglas.afijos) for (const x of Object.values(a.por)) for (const y of x.atr ?? []) if (!reglas.atributos[y.a] || !OPS.includes(y.op) || !(y.max >= y.min || y.max < 0)) E(a.id, `atributo mal escrito: ${JSON.stringify(y)}`);
// Golpes calculados a mano con la fórmula del pack
for (const [g, n] of [[{ golpe: 10, armadura: 20, dureza: 8, proteccion: 0 }, 3.333], [{ golpe: 40, armadura: 30, dureza: 12, proteccion: 16 }, 9.6], [{ golpe: 30, armadura: 60, dureza: 20, proteccion: 32, pierce: 25, protPierce: 20 }, 5.25],
  [{ golpe: 50, armadura: 40, dureza: 12, proteccion: 40 }, 2.885], [{ golpe: 20, armadura: 30, dureza: 12, proteccion: 16, resistance: 2 }, 1.8], [{ golpe: 10, armadura: 5, dureza: 0, proteccion: 0, pierce: 25 }, 13]]) if (Math.abs(recibe(g) - n) > 0.001) E('fórmula de daño', `${JSON.stringify(g)} da ${recibe(g)} y no ${n}`);

const indice = indexa({ conjuntos, mejoras, ...reglas });
for (const e of serie) {
  for (const h of HUECOS) {
    const p = e.piezas[h], z = piezaDe(indice, p);
    if (!z || z.h !== h) { E(e.nombre, `falta ${h}`); continue; }
    for (const l of Object.values(p.mejoras)) for (const x of l) if (x && !indice.mejora.has(x.id)) E(e.nombre, `mejora desconocida: ${x.id}`);
    for (const g of p.gemas) if (g && !indice.gema.get(g.id)?.por[h]?.[g.p]) E(e.nombre, `gema que no vale en ${h}: ${g.id} ${g.p}`);
  }
  const r = calcula(indice, e);
  console.log(`${e.nombre}: ${[...r.atr.values()].filter((x) => x.partes.length).map((x) => `${x.id.split('.').pop()} ${x.n}`).join(', ')}`);
  for (const a of r.avisos) console.log('  ' + a);
}

// Lo que el modpack dice que se lleva puesto, para que una versión nueva no traiga armaduras sin registrar
const { etiquetas } = await reunir(), tengo = new Set(conjuntos.flatMap((c) => c.piezas.map((z) => z.id)));
const abre = (t, vistas = new Set()) => (vistas.has(t) ? [] : (vistas.add(t), (etiquetas.item.get(t) ?? []).flatMap((v) => { const x = v.id ?? v; return x[0] === '#' ? abre(x.slice(1), vistas) : [x]; })));
const puestas = new Set(['minecraft:head_armor', 'minecraft:chest_armor', 'minecraft:leg_armor', 'minecraft:foot_armor', 'minecraft:enchantable/equippable', 'c:armors'].flatMap((t) => abre(t)));
// Están en la etiqueta, pero en el código son objetos normales: no se pueden poner
const NO_SE_PONEN = /^iceandfire:dragon_skull_/;
for (const id of puestas) if (!tengo.has(id) && !NO_SE_PONEN.test(id) && q.get(id)) E('sin registrar', id);
console.log(`${conjuntos.length} conjuntos, ${tengo.size} piezas de ${new Set(conjuntos.map((c) => c.mod)).size} mods, ${mejoras.length} mejoras y ${reglas.gemas.length} gemas. En las etiquetas del modpack hay ${puestas.size}`);
for (const f of fallos.slice(0, 80)) console.log('✗ ' + f);
console.log(fallos.length ? `${fallos.length} fallos` : 'Todo bien');
process.exit(fallos.length ? 1 : 0);
