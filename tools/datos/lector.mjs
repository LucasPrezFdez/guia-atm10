// Proceso auxiliar: lee un lote de jar (y los jar que llevan dentro) y devuelve lo que interesa de cada uno.
import { parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { leerZip, leerJson } from './comun.mjs';

const CLAVES = /^(\w+\.glyph_name|item|block|fluid|fluid_type|chemical|conduit|gas|entity|enchantment|effect|biome|tag|multiblock|pentacle|ritual|spell|glyph|ars_nouveau|occultism|structure|jei|gui|container|dimension|advancements|advancement|upgrade|module|category|recipe|itemGroup|emi|filled_map|trait|book)\b|\.jei\.|jei\.|\.recipe|category|pentacle|bee|spell/i;
const salida = { mods: [], lang: {}, modelos: [], estados: [], clases: [], etiquetas: [], recetas: [], extras: [], botines: [], errores: [] };

/** Lee los bloques [[mods]] de neoforge.mods.toml. */
function leerMods(toml) {
  // Algunos jar escriben la lista en una línea: mods = [{ modId = …, version = … }]
  const enLinea = toml.match(/^\s*mods\s*=\s*\[\s*\{([\s\S]*?)\}\s*,?\s*\]/m);
  const trozos = enLinea ? [enLinea[1].replace(/,\s*(?=\w+\s*=)/g, '\n')] : toml.split(/^\s*\[\[\s*mods\s*\]\]/m).slice(1);
  return trozos.map((trozo) => {
    const cuerpo = trozo.split(/^\s*\[/m)[0];
    const campo = (k) => {
      const m = cuerpo.match(new RegExp('^\\s*' + k + "\\s*=\\s*(?:'''([\\s\\S]*?)'''|\"\"\"([\\s\\S]*?)\"\"\"|\"((?:[^\"\\\\\\n]|\\\\.)*)\"|'([^'\\n]*)')", 'm'));
      return m ? (m[1] ?? m[2] ?? m[3]?.replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c)) ?? m[4]).trim() : '';
    };
    return { id: campo('modId'), nombre: campo('displayName'), version: campo('version'), autor: campo('authors'), descripcion: campo('description') };
  }).filter((m) => m.id);
}

/** De los 40.000 bloques que hay, casi todos se sueltan solo a sí mismos: esos no cuentan nada nuevo. */
function interesa(carpeta, id, texto) {
  if (carpeta !== 'loot_table' || !id.includes(':blocks/')) return !/^botany(pots|trees):/.test(id);
  const propio = id.replace(':blocks/', ':');
  for (const [, x] of texto.matchAll(/"(?:name|value)"\s*:\s*"([^"]+)"/g)) if (x.includes(':') && x !== propio) return true;
  return false;
}

function leerArchivo(z, archivo, nivel) {
  const toml = z.get('META-INF/neoforge.mods.toml');
  const manifiesto = z.get('META-INF/MANIFEST.MF')?.().toString('utf8') || '';
  const version = (manifiesto.match(/^Implementation-Version:\s*(\S+)/m) || [])[1] || '';
  salida.mods.push({ archivo, nivel, version, mods: toml ? leerMods(toml().toString('utf8')) : [] });
  for (const [nombre, abrir] of z) {
    let m;
    if (nombre.startsWith('data/')) {
      if ((m = nombre.match(/^data\/([^/]+)\/recipe\/(.+)\.json$/))) salida.recetas.push([m[1] + ':' + m[2], abrir().toString('utf8')]);
      else if ((m = nombre.match(/^data\/([^/]+)\/tags\/(item|fluid|block)\/(.+)\.json$/))) {
        const j = leerJson(abrir());
        if (j) salida.etiquetas.push([m[2], m[1] + ':' + m[3], (j.values || []), !!j.replace]);
      } else if ((m = nombre.match(/^data\/([^/]+)\/(forbidden_arcanus\/hephaestus_forge\/ritual|productivebees|mysticalcustomization|rechiseled|chipped|chiselingrecipes|chiseling_recipes|hostilenetworks?|data_models)\/(.+)\.json$/))) salida.extras.push([m[2], m[1] + ':' + m[3], abrir().toString('utf8')]);
      // Lo que sueltan las plantas en la Botany Pot
      else if ((m = nombre.match(/^data\/(botanypots|botanytrees)\/loot_table\/(.+)\.json$/))) salida.extras.push(['botin', m[1] + ':' + m[2], abrir().toString('utf8')]);
      // De dónde sale cada objeto: botines, lo que se les añade y qué genera el mundo
      else if ((m = nombre.match(/^data\/([^/]+)\/(loot_table|loot_modifiers|worldgen\/(?:configured_feature|placed_feature|biome)|neoforge\/biome_modifier|tags\/worldgen\/biome|tags\/entity_type)\/(.+)\.json$/))) {
        const texto = abrir().toString('utf8'), id = m[1] + ':' + m[3];
        if (interesa(m[2], id, texto)) salida.botines.push([m[2], id, texto]);
      }
    } else if (nombre.startsWith('assets/')) {
      if ((m = nombre.match(/^assets\/([^/]+)\/models\/item\/(.+)\.json$/))) salida.modelos.push(m[1] + ':' + m[2]);
      else if ((m = nombre.match(/^assets\/([^/]+)\/blockstates\/(.+)\.json$/))) salida.estados.push(m[1] + ':' + m[2]);
      else if (/^assets\/[^/]+\/lang\/en_us\.json$/.test(nombre)) {
        const j = leerJson(abrir());
        if (!j) salida.errores.push('idioma ilegible: ' + archivo + ' ' + nombre);
        for (const k in j || {}) if (typeof j[k] === 'string' && CLAVES.test(k)) salida.lang[k] = j[k];
      }
    } else if (/^com\/blakebr0\/\w+\/lib\/ModCrops\.class$/.test(nombre)) salida.clases.push(abrir());
    else if (/^META-INF\/jarjar\/.+\.jar$/.test(nombre)) {
      try { leerArchivo(leerZip(abrir()), archivo + '!' + basename(nombre), nivel + 1); } catch (e) { salida.errores.push(archivo + '!' + nombre + ': ' + e.message); }
    }
  }
}

for (const ruta of workerData.rutas) {
  try { leerArchivo(leerZip(readFileSync(ruta)), basename(ruta), 0); } catch (e) { salida.errores.push(ruta + ': ' + e.message); }
}
parentPort.postMessage(salida);
