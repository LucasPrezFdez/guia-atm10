// Lo que la app enseña de verdad, según datos/atm10.db (la hace tools/datos). Si todavía no existe, null.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PROYECTO } from './rutas.mjs';

/** {objetos, fluidos, imagenes} citados por recetas, misiones, tutoriales y listas. */
export function leerPedidos() {
  const archivo = path.join(PROYECTO, 'datos', 'atm10.db');
  if (!fs.existsSync(archivo)) return null;
  const r = { objetos: new Set(), fluidos: new Set(), imagenes: new Set() };
  try {
    const db = new DatabaseSync(archivo, { readOnly: true });
    for (const { id } of db.prepare('SELECT id FROM objeto').iterate()) r.objetos.add(id);
    // Claves de imagen y de fluido que aparezcan en cualquier sitio
    const mirar = (t) => {
      if (!t) return;
      for (const m of t.matchAll(/(?:^|")([if])\/([a-z0-9_.-]+:[a-z0-9_./-]+)/g)) r[m[1] === 'i' ? 'objetos' : 'fluidos'].add(m[2]);
      for (const m of t.matchAll(/(?:^|")q\/([^"]+?)(?="|$)/g)) r.imagenes.add(m[1]);
      for (const m of t.matchAll(/"f":"([a-z0-9_.:/-]+)"/g)) r.fluidos.add(m[1]);
    };
    for (const x of db.prepare('SELECT entradas, salidas, maquina FROM receta').iterate()) { mirar(x.entradas); mirar(x.salidas); if (x.maquina) r.objetos.add(x.maquina); }
    for (const x of db.prepare('SELECT icono, tareas, premios FROM mision').iterate()) { mirar(x.icono); mirar(x.tareas); mirar(x.premios); }
    for (const x of db.prepare('SELECT icono, imagenes FROM capitulo').iterate()) { mirar(x.icono); for (const m of (x.imagenes ?? '').matchAll(/"i":"([^"]+)"/g)) r.imagenes.add(m[1]); }
    for (const x of db.prepare('SELECT icono FROM categoria').iterate()) mirar(x.icono);
    for (const x of db.prepare('SELECT objetos FROM tutorial').iterate()) for (const m of (x.objetos ?? '').matchAll(/"([a-z0-9_.-]+:[a-z0-9_./-]+)"/g)) r.objetos.add(m[1]);
    db.close();
  } catch (e) { console.log(`No se ha podido leer atm10.db (${e.message}): se dibuja todo lo que haya en los mods`); return null; }
  for (const id of ['minecraft:air', 'minecraft:-']) r.objetos.delete(id);
  return r.objetos.size > 10_000 ? r : null;
}
