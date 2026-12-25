// Genera datos/atm10.db desde cero: recetas, objetos, mods, tutoriales y misiones.
// Uso: node tools/datos/generar.mjs
import { readFileSync, renameSync, rmSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BASE, INSTANCIA, cifra, humanizar, leerJson, sinColores } from './comun.mjs';
import { HEREDADOS, prepararModelo } from './modelo.mjs';
import { crearTraductor } from './recetas.mjs';
import { recetasExtra, CINCELES } from './extras.mjs';
import { leerMisiones } from './misiones.mjs';
import { leerTutoriales } from './tutoriales.mjs';
import { leerOrigenes, leerPropios } from './origenes.mjs';

const inicio = Date.now();
const paso = (t) => console.log(`${((Date.now() - inicio) / 1000).toFixed(1).padStart(5)} s  ${t}`);
/** Los huecos que aceptan más objetos que esto (tablones, lana, cristal…) se guardan una vez como grupo, no objeto a objeto. */
const MAX_INDICE = 64;

// ───────────────────────── Recetas ─────────────────────────
paso('Leyendo los jar, el juego base y los scripts del pack…');
const m = await prepararModelo({ sinSawmill: true });
const traductor = crearTraductor(m);
m.traductor = traductor;
paso(`${cifra(m.recetas.size)} recetas tras aplicar los scripts`);

const recetas = [], vistas = new Set();
let completas = 0, repetidas = 0;
function guardar(id, json, estado) {
  const r = traductor.traducir(id, json, estado);
  if (!r) return;
  r.json = [JSON.stringify(r.entradas), JSON.stringify(r.salidas), JSON.stringify(r.notas)];
  const huella = `${r.tipo}|${r.maquina}|${r.ancho}|${r.json.join('|')}`;
  if (vistas.has(huella)) { repetidas++; return; }
  vistas.add(huella);
  if (r.completa) completas++;
  recetas.push(r);
}
for (const [id, j] of m.recetas) guardar(id, j, m.sim.estado.get(id) || '');
const propias = new Set(recetas.map((r) => r.id));
for (const [id, j] of recetasExtra(m)) {
  let unico = id;
  for (let n = 2; propias.has(unico); n++) unico = `${id}/${n}`;
  propias.add(unico);
  guardar(unico, j, '');
}
paso(`${cifra(recetas.length)} recetas traducidas (${cifra(repetidas)} repetidas fuera)`);

// ───────────────────────── Mods ─────────────────────────
const mods = new Map(), modPrincipal = new Map();
for (const jar of m.f.mods) {
  if (jar.nivel !== 0 || /^(neoforge-\d|\d+\.\d+\.\d+\.jar)/.test(jar.archivo)) continue;
  // Los jar sin ficha propia llevan el mod dentro o son solo una librería: se llaman como el archivo
  const corto = jar.archivo.split('-')[0];
  const x = jar.mods[0] || m.f.mods.find((y) => y.archivo.startsWith(jar.archivo + '!') && y.mods[0])?.mods[0] || { id: corto.toLowerCase(), nombre: corto.replace(/_/g, ' ') };
  if (!mods.has(x.id)) mods.set(x.id, { id: x.id, nombre: sinColores(x.nombre || humanizar(x.id)), version: m.versiones.get(x.id) || jar.version || '', autor: x.autor || '', descripcion: sinColores(x.descripcion || '').trim(), objetos: 0, recetas: 0 });
}
for (const jar of m.f.mods) for (const x of jar.mods) if (!mods.has(x.id)) {
  const padre = m.f.mods.find((y) => y.nivel === 0 && y.archivo === jar.archivo.split('!')[0]);
  modPrincipal.set(x.id, padre?.mods[0]?.id && mods.has(padre.mods[0].id) ? padre.mods[0].id : x.id);
}
modPrincipal.set('irons_patreon_lib', 'irons_lib');
for (const [ns, mod] of HEREDADOS) if (mods.has(mod)) modPrincipal.set(ns, mod);
const modDe = (id) => { const ns = id.split(':')[0]; return mods.has(ns) ? ns : modPrincipal.get(ns) || ns; };

// ───────────────────────── Índice receta ↔ objeto ─────────────────────────
const grupos = new Map(), filasGrupo = [];  // «a|b|c…» → {n, l}
const filasIndice = [], pesos = new Map(), usados = new Set();
for (const r of recetas) {
  const ya = new Set();
  const indexar = (huecos, rol) => {
    for (const h of huecos) {
      if (!h) continue;
      const todos = traductor.citados(h) || h.o || [];
      // En los cinceles vale cualquiera del grupo: basta con enlazar el bloque base, o el índice se llenaría de repeticiones
      const lista = CINCELES.has(r.tipo) && rol ? h.o.slice(0, 1) : todos.length > MAX_INDICE ? h.o : [...new Set([...h.o, ...todos])];
      for (const o of h.o) usados.add(o);
      if (rol && todos.length > MAX_INDICE && !CINCELES.has(r.tipo)) {
        const l = [...new Set(todos)].sort(), k = l.join('|');
        if (!grupos.has(k)) { grupos.set(k, { n: grupos.size + 1, l }); for (const o of l) usados.add(o); }
        const { n } = grupos.get(k);
        if (!ya.has(n)) { ya.add(n); filasGrupo.push([n, r.id]); }
      }
      for (const o of lista) {
        usados.add(o);
        const k = rol + o;
        if (ya.has(k)) continue;
        ya.add(k);
        filasIndice.push([o, rol, r.id]);
        if (!CINCELES.has(r.tipo)) pesos.set(o, (pesos.get(o) || 0) + 1);
      }
    }
  };
  indexar(r.salidas, 0);
  indexar(r.entradas, 1);
  r.mod = modDe(r.id);
  const x = mods.get(r.mod);
  if (x) x.recetas++;
}
paso(`${cifra(filasIndice.length)} enlaces entre recetas y objetos, y ${cifra(filasGrupo.length)} con ${grupos.size} grupos grandes`);

// ───────────────────────── Tutoriales y misiones ─────────────────────────
const hechos = new Set(filasIndice.filter((x) => x[1] === 0).map((x) => x[0]));
const { tutoriales, categorias, tutorialDeMod } = leerTutoriales(m, pesos, mods, hechos);
for (const t of tutoriales) for (const id of t.citas.keys()) pesos.set(id, (pesos.get(id) || 0) + 10);
paso(`${tutoriales.length} tutoriales`);
const { capitulos, misiones, ocultas } = leerMisiones(m, traductor);
paso(`${cifra(misiones.length)} misiones en ${capitulos.length} capítulos (${ocultas} ocultas)`);

// ───────────────────────── Objetos ─────────────────────────
const ids = new Set([...m.objetos, ...usados]);
const objetos = [...ids].sort().map((id) => {
  const mod = modDe(id), x = mods.get(mod);
  if (x) x.objetos++;
  return [id, m.nombrar(id), mod, m.deBloque.has(id) || m.f.estados.has(id) ? 1 : 0, pesos.get(id) || 0];
});

// ───────────────────────── De dónde sale cada cosa ─────────────────────────
const origenes = leerOrigenes({ ...m, objetos: new Set(objetos.map((o) => o[0])) }, { hechos, mods, misiones, propios: leerPropios() });
const conOrigen = new Set(origenes.map((o) => o[0]));
paso(`${cifra(origenes.length)} objetos con su origen; sin receta ni origen quedan ${cifra(objetos.filter((o) => !hechos.has(o[0]) && !conOrigen.has(o[0])).length)}`);

// ───────────────────────── Escritura ─────────────────────────
mkdirSync(dirname(BASE), { recursive: true });
const temporal = BASE + '.nueva';
for (const f of [temporal, temporal + '-journal', temporal + '-wal']) rmSync(f, { force: true });
const db = new DatabaseSync(temporal);
db.exec(`
PRAGMA page_size = 8192; PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; PRAGMA locking_mode = EXCLUSIVE;
CREATE TABLE meta(clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE categoria(id TEXT PRIMARY KEY, orden INT, nombre TEXT, icono TEXT);
CREATE TABLE tutorial(id TEXT PRIMARY KEY, categoria TEXT, orden INT, nombre TEXT, frase TEXT, dificultad TEXT, version TEXT, html TEXT, indice TEXT, mods TEXT, objetos TEXT, sin_confirmar INT);
CREATE VIRTUAL TABLE tutorial_fts USING fts5(nombre, frase, buscar, texto, tokenize='unicode61 remove_diacritics 2');
CREATE TABLE mod(id TEXT PRIMARY KEY, nombre TEXT, version TEXT, autor TEXT, descripcion TEXT, tutorial TEXT, objetos INT, recetas INT);
CREATE TABLE objeto(id TEXT PRIMARY KEY, nombre TEXT, mod TEXT, bloque INT, peso INT);
CREATE VIRTUAL TABLE objeto_fts USING fts5(nombre, id, content='objeto', tokenize='trigram');
CREATE TABLE receta(id TEXT PRIMARY KEY, tipo TEXT, titulo TEXT, maquina TEXT, mod TEXT, ancho INT, alto INT, entradas TEXT, salidas TEXT, notas TEXT, estado TEXT);
CREATE TABLE receta_objeto(objeto TEXT, rol INT, receta TEXT, PRIMARY KEY(objeto, rol, receta)) WITHOUT ROWID;
CREATE TABLE objeto_grupo(objeto TEXT, grupo INT, PRIMARY KEY(objeto, grupo)) WITHOUT ROWID;
CREATE TABLE grupo_receta(grupo INT, receta TEXT, PRIMARY KEY(grupo, receta)) WITHOUT ROWID;
CREATE TABLE origen(objeto TEXT PRIMARY KEY, corto TEXT, lista TEXT) WITHOUT ROWID;
CREATE TABLE capitulo(id TEXT PRIMARY KEY, grupo TEXT, orden INT, titulo TEXT, icono TEXT, total INT, imagenes TEXT);
CREATE TABLE mision(id TEXT PRIMARY KEY, capitulo TEXT, x REAL, y REAL, tam REAL, forma TEXT, titulo TEXT, subtitulo TEXT, texto TEXT, icono TEXT, deps TEXT, tareas TEXT, premios TEXT, opcional INT, modo_deps TEXT, invisible INT);
CREATE VIRTUAL TABLE mision_fts USING fts5(titulo, subtitulo, texto, content='mision', tokenize='unicode61 remove_diacritics 2');
BEGIN;`);

/** Mete todas las filas de una tabla; `f` convierte cada elemento en sus valores. */
function meter(tabla, columnas, lista, f = (x) => x) {
  const n = columnas.split(',').length;
  const s = db.prepare(`INSERT INTO ${tabla}(${columnas}) VALUES (${Array(n).fill('?').join(',')})`);
  lista.forEach((x, i) => s.run(...f(x, i)));
}
const j = JSON.stringify;
const version = leerJson(readFileSync(INSTANCIA + '/manifest.json'))?.version || '';

meter('categoria', 'id,orden,nombre,icono', categorias, (c) => [c.id, c.orden, c.nombre, c.icono]);
meter('tutorial', 'rowid,id,categoria,orden,nombre,frase,dificultad,version,html,indice,mods,objetos,sin_confirmar', tutoriales, (t, i) => [i + 1, t.id, t.categoria, t.orden, t.nombre, t.frase, t.dificultad, t.version, t.html, j(t.indice), j(t.mods), j(t.objetos), t.sinConfirmar]);
meter('tutorial_fts', 'rowid,nombre,frase,buscar,texto', tutoriales, (t, i) => [i + 1, t.nombre, t.frase, t.buscar, t.texto]);
meter('mod', 'id,nombre,version,autor,descripcion,tutorial,objetos,recetas', [...mods.values()], (x) => [x.id, x.nombre, x.version, x.autor, x.descripcion, tutorialDeMod.get(x.id) || null, x.objetos, x.recetas]);
meter('objeto', 'rowid,id,nombre,mod,bloque,peso', objetos, (o, i) => [i + 1, ...o]);
meter('objeto_fts', 'rowid,nombre,id', objetos, (o, i) => [i + 1, o[1], o[0]]);
meter('receta', 'id,tipo,titulo,maquina,mod,ancho,alto,entradas,salidas,notas,estado', recetas, (r) => [r.id, r.tipo, r.titulo, r.maquina || null, r.mod, r.ancho, r.alto, ...r.json, r.estado]);
filasIndice.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || (a[2] < b[2] ? -1 : 1)));
meter('receta_objeto', 'objeto,rol,receta', filasIndice);
meter('objeto_grupo', 'objeto,grupo', [...grupos.values()].flatMap(({ n, l }) => l.map((o) => [o, n])));
meter('grupo_receta', 'grupo,receta', filasGrupo);
meter('origen', 'objeto,corto,lista', origenes);
meter('capitulo', 'id,grupo,orden,titulo,icono,total,imagenes', capitulos, (c) => [c.id, c.grupo, c.orden, c.titulo, c.icono, c.total, j(c.imagenes)]);
meter('mision', 'rowid,id,capitulo,x,y,tam,forma,titulo,subtitulo,texto,icono,deps,tareas,premios,opcional,modo_deps,invisible', misiones, (q, i) => [i + 1, q.id, q.capitulo, q.x, q.y, q.tam, q.forma, q.titulo, q.subtitulo, q.texto, q.icono, j(q.deps), j(q.tareas), j(q.premios), q.opcional, q.modo_deps, q.invisible]);
meter('mision_fts', 'rowid,titulo,subtitulo,texto', misiones, (q, i) => [i + 1, q.titulo, q.subtitulo, q.texto]);

const totales = { mods: mods.size, categorias: categorias.length, tutoriales: tutoriales.length, objetos: objetos.length, recetas: recetas.length, recetas_completas: completas, capitulos: capitulos.length, misiones: misiones.length };
// Los fluidos no son objetos: su nombre en inglés va aparte, en meta.fluidos = {id: nombre}
const fluidos = {};
for (const r of recetas) for (const h of [...r.entradas, ...r.salidas]) if (h?.f) fluidos[h.f] ??= m.nombrarFluido(h.f);
meter('meta', 'clave,valor', Object.entries({ version_pack: version, fecha: new Date().toISOString().slice(0, 10), ...totales, fluidos: j(fluidos) }), ([k, v]) => [k, String(v)]);
db.exec(`COMMIT;
CREATE INDEX objeto_mod ON objeto(mod, peso DESC);
CREATE INDEX objeto_nombre ON objeto(nombre COLLATE NOCASE, peso DESC);
CREATE INDEX mision_capitulo ON mision(capitulo);
CREATE INDEX tutorial_categoria ON tutorial(categoria, orden);
INSERT INTO objeto_fts(objeto_fts) VALUES('optimize');
INSERT INTO tutorial_fts(tutorial_fts) VALUES('optimize');
INSERT INTO mision_fts(mision_fts) VALUES('optimize');
ANALYZE; VACUUM;`);
db.close();

// Si la app tiene la base abierta, Windows no deja cambiarla: se avisa y se deja al lado
try { renameSync(temporal, BASE); } catch (e) {
  console.error(`No se pudo sustituir ${BASE} (${e.code}). ¿Está la app abierta? La nueva queda en ${temporal}`);
  process.exitCode = 1;
}
paso(`Listo: ${cifra(Math.round(statSync(process.exitCode ? temporal : BASE).size / 1e6))} MB`);
console.log(totales, `${(completas / recetas.length * 100).toFixed(1)} % de recetas bien estructuradas`);
for (const a of m.avisos.slice(0, 20)) console.log('Aviso:', a);
