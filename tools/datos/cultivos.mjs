// Cultivos de Mystical Agriculture: material, esencia, semilla base, nivel y suelo de cada uno.
// Los del propio mod están escritos en Java (clase ModCrops); los del pack, en config/mysticalcustomization.
import { readFileSync } from 'node:fs';
import { INSTANCIA, recorrer, leerJson } from './comun.mjs';
import { instrucciones } from './clase.mjs';

const ESENCIAS = {
  ELEMENTAL: 'inferium', ONE: 'inferium', TWO: 'prudentium', THREE: 'tertium', FOUR: 'imperium', FIVE: 'supremium', SIX: 'insanium',
  elemental: 'inferium', 1: 'inferium', 2: 'prudentium', 3: 'tertium', 4: 'imperium', 5: 'supremium', 6: 'insanium',
};
const esencia = (nivel) => { const n = ESENCIAS[nivel]; return n ? (n === 'insanium' ? 'mysticalagradditions:' : 'mysticalagriculture:') + n + '_essence' : null; };
const NUMEROS = { ELEMENTAL: 1, ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, elemental: 1 };
/** Número del nivel y tierra en la que crece: la de su esencia. */
const suelo = (nivel) => { const e = esencia(nivel); return e ? { nivel: NUMEROS[nivel] || +nivel, tierra: e.replace('_essence', '_farmland') } : {}; };
const semilla = (tipo) => 'mysticalagriculture:' + (/mob/i.test(tipo) ? 'soulium' : 'prosperity') + '_seed_base';

/** Objetos y bloque que registra un cultivo: los del pack salen a nombre de Mystical Agriculture. */
export function piezasCultivo(id) {
  const ns = id.startsWith('mysticalagradditions') ? 'mysticalagradditions' : 'mysticalagriculture', corto = id.split(':')[1];
  return { ns, corto, esencia: `${ns}:${corto}_essence`, semillas: `${ns}:${corto}_seeds`, planta: `${ns}:${corto}_crop` };
}

export function leerCultivos(clases, mods) {
  const cultivos = new Map(), porCampo = new Map();
  for (const c of clases) {
    let actual = null, anterior = null, ultimo = null;
    for (const { op, valor } of instrucciones(c)) {
      const v = String(valor);
      if (op === 187 && /\/crop\/Crop$/.test(v)) actual = {};
      else if (op === 179 && /ModCrops\./.test(v) && ultimo) porCampo.set(v, ultimo);
      else if (!actual) continue;
      else if (op === 178 && /CropTier\./.test(v)) actual.nivel = v.split('.').pop();
      else if (op === 178 && /CropType\./.test(v)) actual.tipo = v.split('.').pop();
      else if (op === 178 && /Tier/.test(v)) actual.nivel ??= v.split('.').pop();
      else if (op === 184 && /\.resource$/.test(v)) actual.id = (/Agradditions/.test(v) ? 'mysticalagradditions:' : 'mysticalagriculture:') + anterior;
      else if (op === 184 && /LazyIngredient\.item$/.test(v)) actual.material = { item: anterior };
      else if (op === 184 && /LazyIngredient\.tag$/.test(v)) actual.material = { tag: anterior };
      else if (op === 183 && /\/crop\/Crop\.<init>$/.test(v)) { if (actual.id) cultivos.set((ultimo = actual.id), { material: actual.material, esencia: esencia(actual.nivel), semilla: semilla(actual.tipo), ...suelo(actual.nivel) }); actual = null; }
      if (op === 18 || op === 19) anterior = valor;
    }
  }
  // Los cultivos de otros mods solo existen si está alguno de los mods que piden
  for (const c of clases) {
    let campo = null, textos = [];
    for (const { op, valor } of instrucciones(c, 'onRegisterCrops')) {
      if (op === 178 && /ModCrops\./.test(valor)) { campo = porCampo.get(valor); textos = []; } else if (op === 18 || op === 19) textos.push(valor);
      else if (op === 184 && /withRequiredMods$/.test(valor) && cultivos.has(campo) && !textos.some((m) => mods.has(m))) cultivos.get(campo).apagado = true;
    }
  }
  // Unos pocos piden además un bloque concreto debajo de la tierra (su «crux»)
  for (const c of clases) {
    let campo = null, bloque = '';
    for (const { op, valor } of instrucciones(c, 'onPostRegisterCrops')) {
      if (op === 178 && /ModCrops\./.test(valor)) campo = porCampo.get(valor);
      else if (op === 178 && /ModBlocks\./.test(valor)) bloque = (/agradditions/.test(valor) ? 'mysticalagradditions:' : 'mysticalagriculture:') + valor.split('.').pop().toLowerCase();
      else if (/\.setCruxBlock$/.test(valor) && cultivos.has(campo)) cultivos.get(campo).crux = bloque;
    }
  }
  const raiz = INSTANCIA + '/config/mysticalcustomization', niveles = {};
  for (const f of recorrer(raiz + '/tiers')) niveles['mysticalcustomization:' + f.split('/').pop().replace('.json', '')] = leerJson(readFileSync(f));
  for (const f of recorrer(raiz + '/crops')) {
    const j = leerJson(readFileSync(f));
    if (!j) continue;
    const propio = niveles[j.tier], nivel = String(j.tier).split(':').pop();
    cultivos.set('mysticalcustomization:' + f.split('/').pop().replace('.json', ''), {
      nombre: j.name, material: j.ingredient, semilla: semilla(j.type), crux: j.crux,
      ...(propio ? { esencia: propio.essence, nivel: propio.value, tierra: propio.farmland } : { esencia: esencia(nivel), ...suelo(nivel) }),
    });
  }
  for (const f of recorrer(raiz).filter((r) => r.endsWith('configure-crops.json'))) {
    const cambios = leerJson(readFileSync(f)) || {};
    for (const id in cambios) {
      const c = cultivos.get(id);
      if (!c) continue;
      if (cambios[id].ingredient) c.material = cambios[id].ingredient;
      if (String(cambios[id].enabled) === 'false') c.apagado = true;
      if (String(cambios[id].enabled) === 'true') c.apagado = false;
    }
  }
  return cultivos;
}
