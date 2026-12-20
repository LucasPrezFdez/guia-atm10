// Reúne todos los encargos (objetos, fluidos, mods, logos, tutoriales y misiones).
import fs from 'node:fs';
import path from 'node:path';
import { listaObjetos } from './catalogo.mjs';
import { listaFluidos } from './fluidos.mjs';
import { listaMods } from './mods.mjs';
import { leerPedidos } from './pedidos.mjs';
import { INSTANCIA, TUTORIALES } from './rutas.mjs';

const leerLocal = (n) => JSON.parse(fs.readFileSync(new URL(`../${n}`, import.meta.url), 'utf8'));
export const aSlug = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Para librerías sin logo ni objeto que no estén en emblemas.json
const COMODINES = ['book', 'redstone', 'iron_ingot', 'paper', 'string', 'quartz', 'lapis_lazuli', 'copper_ingot', 'stick', 'leather', 'flint', 'clay_ball', 'brick', 'feather'];

export function prepararEncargos(R) {
  const e = [];
  const pedidos = leerPedidos();
  // Con atm10.db, solo lo que la app puede enseñar; sin ella, todo lo que parezca un objeto
  const objetos = pedidos ? [...pedidos.objetos].sort() : listaObjetos(R);
  for (const id of objetos) e.push({ tipo: 'objeto', clave: `i/${id}`, id });
  for (const id of new Set([...listaFluidos(R), ...pedidos?.fluidos ?? []])) e.push({ tipo: 'fluido', clave: `f/${id}`, id });

  // Mods y sus logos
  const emblemas = Object.assign({}, ...Object.values(leerLocal('emblemas.json')).filter((v) => typeof v === 'object'));
  const porMod = new Map();
  for (const o of objetos) {
    const [ns, r] = o.split(':');
    if (!porMod.has(ns)) porMod.set(ns, []);
    porMod.get(ns).push(r);
  }
  const mods = new Map();
  for (const m of listaMods(R).sort((a, b) => !!a.anidado - !!b.anidado)) if (m.id && !mods.has(m.id)) mods.set(m.id, m);
  const fuentesDe = (id) => {
    const m = mods.get(id), f = [];
    if (emblemas[id] && emblemas[id] !== 'logo') f.push({ objeto: emblemas[id] });
    if (m?.logo) f.push({ logo: m.logo });
    const propios = porMod.get(id);
    if (propios) for (const r of [propios.find((x) => x === id), propios[Math.floor(propios.length / 2)]]) if (r) f.push({ objeto: `${id}:${r}` });
    let n = 0;
    for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    f.push({ objeto: `minecraft:${COMODINES[n % COMODINES.length]}` });
    return f;
  };
  for (const [id, m] of mods) {
    e.push({ tipo: 'portada', clave: `m/${id}`, fuentes: fuentesDe(id) });
    if (m.logo) e.push({ tipo: 'logo', clave: `l/${id}`, entrada: m.logo });
  }
  // Jar que no declaran su id: se guardan también con el nombre del archivo
  for (const j of R.jares) if (!j.anidado && j.nombre.endsWith('.jar') && !j.raiz['META-INF/neoforge.mods.toml']) {
    const id = [...mods.values()].find((m) => m.anidado === j.nombre)?.id ?? j.nombre.toLowerCase().split('-')[0];
    e.push({ tipo: 'portada', clave: `m/${j.nombre}`, alias: mods.has(id) ? [] : [`m/${id}`], fuentes: fuentesDe(id) });
  }
  for (const [id, m] of mods) if (/Moogs/.test(m.jar) && !m.anidado) e.push({ tipo: 'portada', clave: `m/${m.jar}`, fuentes: fuentesDe(id) });

  // Tutoriales
  const elegidos = leerLocal('tutoriales.json');
  const porNombre = new Map();
  for (const [id, m] of mods) for (const n of [id, m.nombre ?? '']) {
    const s = aSlug(n).replaceAll('-', '');
    if (s && !porNombre.has(s)) porNombre.set(s, id);
  }
  for (const slug of listaTutoriales()) {
    const v = elegidos[slug];
    const mod = v?.startsWith('mod:') ? v.slice(4) : !v && porNombre.get(slug.replaceAll('-', ''));
    if (!v && !mod) console.log(`Tutorial sin imagen propia: ${slug}`);
    e.push({ tipo: 'portada', clave: `t/${slug}`, fuentes: mod ? fuentesDe(mod) : [{ objeto: v ?? 'minecraft:book' }, { objeto: 'minecraft:book' }] });
  }

  for (const id of new Set([...imagenesMisiones(), ...pedidos?.imagenes ?? []])) e.push({ tipo: 'mision', clave: `q/${id}`, id });
  return e;
}

/** Slugs de los tutoriales, en el orden de las carpetas. */
export function listaTutoriales() {
  const salida = fs.readdirSync(TUTORIALES).filter((f) => /^0\d - .*\.md$/.test(f)).map((f) => aSlug(f.slice(0, -3)));
  const mods = path.join(TUTORIALES, 'Mods');
  for (const c of fs.readdirSync(mods, { withFileTypes: true })) {
    if (!c.isDirectory() || c.name === '_recetas') continue;
    for (const f of fs.readdirSync(path.join(mods, c.name))) if (f.endsWith('.md') && f !== 'ÍNDICE.md' && f !== '_recetas.md') salida.push(aSlug(f.slice(0, -3)));
  }
  return salida;
}

/** Imágenes que citan los capítulos de FTB Quests. */
export function imagenesMisiones() {
  const ids = new Set();
  const base = path.join(INSTANCIA, 'config/ftbquests/quests');
  for (const f of fs.readdirSync(base, { recursive: true }).filter((f) => f.endsWith('.snbt') && !/(^|[\\/])lang[\\/]/.test(f))) {
    const t = fs.readFileSync(path.join(base, f), 'utf8');
    for (const m of t.matchAll(/\bimage:\s*"([^"]+)"/g)) ids.add(m[1]);
  }
  return ids;
}
