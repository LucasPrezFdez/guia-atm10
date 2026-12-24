// Reúne todo lo que hay en los jar, en el juego base y en las carpetas de KubeJS y de paquetes generados.
import { Worker } from 'node:worker_threads';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { INSTANCIA, JAR_JUEGO, BIBLIOTECAS, leerZip, leerJson, recorrer } from './comun.mjs';

const PROCESOS = 4;

/** Reparte los jar por tamaño entre los procesos para que acaben a la vez. */
function repartir(rutas) {
  const lotes = Array.from({ length: PROCESOS }, () => ({ peso: 0, rutas: [] }));
  for (const r of rutas.map((ruta) => ({ ruta, peso: statSync(ruta).size })).sort((a, b) => b.peso - a.peso)) {
    const lote = lotes.reduce((a, b) => (b.peso < a.peso ? b : a));
    lote.peso += r.peso; lote.rutas.push(r.ruta);
  }
  return lotes.map((l) => l.rutas);
}

const trabajar = (rutas) => new Promise((bien, mal) => {
  const w = new Worker(new URL('./lector.mjs', import.meta.url), { workerData: { rutas } });
  w.once('message', bien); w.once('error', mal);
});

export async function reunir() {
  const carpeta = join(INSTANCIA, 'mods');
  const jars = readdirSync(carpeta).filter((f) => f.endsWith('.jar')).map((f) => join(carpeta, f));
  // NeoForge trae las etiquetas comunes («c:ingots/iron»…)
  const neoforge = recorrer(BIBLIOTECAS).filter((r) => r.endsWith('-universal.jar')).sort().slice(-1);
  const partes = await Promise.all(repartir([JAR_JUEGO, ...neoforge, ...jars]).map(trabajar));

  const f = {
    mods: [], lang: {}, modelos: new Set(), estados: new Set(), clases: [], recetas: new Map(), extras: new Map(), botines: new Map(),
    etiquetas: { item: new Map(), fluid: new Map(), block: new Map() }, errores: [],
  };
  const etiquetar = ([tipo, id, valores, reemplaza]) => {
    const t = f.etiquetas[tipo];
    if (reemplaza || !t.has(id)) t.set(id, []);
    t.get(id).push(...valores.map((v) => (typeof v === 'string' ? v : v.id)).filter(Boolean));
  };
  for (const p of partes) {
    f.mods.push(...p.mods); Object.assign(f.lang, p.lang); f.errores.push(...p.errores); f.clases.push(...p.clases);
    for (const m of p.modelos) f.modelos.add(m);
    for (const e of p.estados) f.estados.add(e);
  }
  // Las etiquetas del juego base van primero: así sus objetos encabezan cada hueco
  const deEtiquetas = partes.flatMap((p) => p.etiquetas);
  deEtiquetas.filter((e) => !e[3]).forEach(etiquetar);
  deEtiquetas.filter((e) => e[3]).forEach(etiquetar);
  for (const p of partes) for (const [id, texto] of p.recetas) f.recetas.set(id, texto);
  for (const p of partes) for (const [tipo, id, texto] of p.extras) f.extras.set(tipo + '|' + id, texto);
  for (const p of partes) for (const [carpeta, id, texto] of p.botines) {
    // Las etiquetas de varios mods se suman; lo demás se sustituye
    if (carpeta.startsWith('tags/')) { const k = carpeta + '|' + id; f.botines.set(k, [...(f.botines.get(k) || []), texto]); } else f.botines.set(carpeta + '|' + id, texto);
  }

  // Paquetes sueltos, en el orden en que los carga el juego: los de KubeJS mandan sobre todos
  const suelto = (nombre, abrir) => {
    let m;
    if ((m = nombre.match(/(?:^|\/)data\/([^/]+)\/recipe\/(.+)\.json$/))) f.recetas.set(m[1] + ':' + m[2], abrir().toString('utf8'));
    else if ((m = nombre.match(/(?:^|\/)data\/([^/]+)\/tags\/(item|fluid|block)\/(.+)\.json$/))) {
      const j = leerJson(abrir());
      if (j) etiquetar([m[2], m[1] + ':' + m[3], j.values || [], !!j.replace]);
    } else if ((m = nombre.match(/(?:^|\/)data\/([^/]+)\/(forbidden_arcanus\/hephaestus_forge\/ritual|chiseling_recipes|data_models|productivebees)\/(.+)\.json$/))) f.extras.set(m[2] + '|' + m[1] + ':' + m[3], abrir().toString('utf8'));
    else if ((m = nombre.match(/(?:^|\/)data\/([^/]+)\/(loot_table|loot_modifiers)\/(.+)\.json$/)) && !/^botany(pots|trees)$/.test(m[1])) f.botines.set(m[2] + '|' + m[1] + ':' + m[3], abrir().toString('utf8'));
  };
  const paquete = (ruta) => {
    if (!existsSync(ruta)) return;
    if (ruta.endsWith('.zip')) for (const [n, abrir] of leerZip(readFileSync(ruta))) suelto(n, abrir);
    else for (const a of recorrer(ruta)) suelto(a.slice(ruta.length + 1), () => readFileSync(a));
  };
  for (const c of ['dynamic-data-pack-cache', 'datapacks']) {
    const raiz = join(INSTANCIA, c).replace(/\\/g, '/');
    if (existsSync(raiz)) for (const e of readdirSync(raiz)) if (!e.endsWith('.txt')) paquete(raiz + '/' + e);
  }
  f.recetasKubejs = new Set();
  const kubejs = join(INSTANCIA, 'kubejs').replace(/\\/g, '/');
  for (const a of recorrer(kubejs + '/data')) {
    const n = a.slice(kubejs.length + 1);
    const m = n.match(/^data\/([^/]+)\/recipe\/(.+)\.json$/);
    if (m) f.recetasKubejs.add([m[1] + ':' + m[2], f.recetas.has(m[1] + ':' + m[2])].join('|'));
    suelto(n, () => readFileSync(a));
  }
  for (const a of recorrer(kubejs + '/assets')) {
    let m;
    if (a.endsWith('/lang/en_us.json')) Object.assign(f.lang, leerJson(readFileSync(a)) || {});
    else if ((m = a.match(/\/assets\/([^/]+)\/models\/item\/(.+)\.json$/))) f.modelos.add(m[1] + ':' + m[2]);
  }
  f.jars = jars.map((j) => basename(j));
  return f;
}
