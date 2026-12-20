// «Recetas» que los mods guardan fuera de la carpeta de recetas: rituales de la Hephaestus Forge,
// cinceles (Rechiseled y Chipped) y modelos de Hostile Neural Networks. Se escriben como una receta más.
import { leerJson, humanizar, slug } from './comun.mjs';

export const CINCELES = new Set(['rechiseled:chiseling', 'chipped:workbench_block']);

export function recetasExtra(m) {
  const salida = [], { f, sim, objetos, miembros, cumple } = m;
  const fuentes = [...f.extras].map(([k, texto]) => { const [carpeta, id] = k.split('|'); return [carpeta, id, leerJson(texto)]; });
  for (const [ruta, datos] of sim.extras) {
    const r = String(ruta).match(/^([^:]+):(forbidden_arcanus\/hephaestus_forge\/ritual|data_models|chiseling_recipes)\/(.+)$/);
    if (r) fuentes.push([r[2], r[1] + ':' + r[3], datos]);
  }
  for (const [carpeta, id, j] of fuentes) {
    if (!j || !cumple(j)) continue;

    if (carpeta.endsWith('ritual')) {
      const r = j.result || {};
      const resultado = r.result || r.result_item || r.item || null;
      const mejora = /upgrade_tier/.test(r.type || '') ? r.upgraded_tier || r.tier || (j.forge_tier || 1) + 1 : 0;
      salida.push([id + '/ritual', {
        type: 'forbidden_arcanus:hephaestus_forge_ritual', nivel: j.forge_tier || 1, esencias: j.essences || {},
        base: j.main_ingredient, ingredients: (j.inputs || []).flatMap((x) => Array(x.amount || 1).fill({ ingredient: x.ingredient })),  // un pedestal por unidad
        result: mejora ? { id: 'forbidden_arcanus:hephaestus_forge_tier_' + mejora } : resultado,
      }]);
    } else if (carpeta === 'data_models') {
      const nombre = j.name?.translate ? f.lang[j.name.translate] : typeof j.name === 'string' ? j.name : '';
      const modelo = nombre || m.traductor.nombreEntidad(j.entity || id), base = 'hostilenetworks:' + id.split(':')[1];
      salida.push([base + '/simulacion', { type: 'hostilenetworks:sim_chamber', modelo, ingredient: j.input, catalyst: 'hostilenetworks:data_model', results: [j.base_drop, { id: 'hostilenetworks:prediction' }], costo: j.sim_cost }]);
      for (const [i, d] of (j.fabricator_drops || []).entries()) salida.push([`${base}/botin_${i}`, { type: 'hostilenetworks:loot_fabricator', modelo, ingredient: 'hostilenetworks:prediction', result: d }]);
    } else if (carpeta === 'chiseling_recipes') {
      const bloques = [], todos = [];
      for (const e of j.entries || []) {
        if (typeof e === 'string') { bloques.push(e); todos.push([e, 1]); continue; }
        for (const k of ['block', 'connecting_block']) if (e[k]) { bloques.push(e[k]); todos.push([e[k], 1]); }
        for (const k of ['slab', 'connecting_slab']) if (e[k]) todos.push([e[k], Math.round(1 / (e[k + '_worth'] || 0.5))]);
        for (const k of ['stairs', 'connecting_stairs']) if (e[k]) todos.push([e[k], 1]);
      }
      const utiles = [...new Set(bloques)].filter((b) => objetos.has(b) || m.nombres.has(b));
      const primero = utiles.find((b) => b.startsWith('minecraft:')) || utiles[0];
      const vistos = new Set([primero]);
      for (const [b, n] of todos) {
        if (vistos.has(b) || !(objetos.has(b) || m.nombres.has(b))) continue;
        vistos.add(b);
        salida.push([`${id}/${b.replace(':', '.')}`, { type: 'rechiseled:chiseling', ingredient: [primero, ...utiles.filter((x) => x !== b && x !== primero).slice(0, 5)], result: { id: b, count: n } }]);
      }
    }
  }

  // Occultism: cada libro se vincula con el diccionario, que no se gasta
  for (const e of ['foliot', 'djinni', 'afrit', 'marid']) salida.push(['occultism:crafting/bound_book_of_binding/' + e, { type: 'minecraft:crafting_shapeless', ingredients: ['occultism:book_of_binding_' + e], catalyst: 'occultism:dictionary_of_spirits', result: 'occultism:book_of_binding_bound_' + e }]);

  // Mystical Agriculture: cultivos del pack que no tienen receta en la Botany Pot
  const enMaceta = new Set([...m.recetas.values()].filter((j) => j.type === 'botanypotsmystical:mystical_crop').map((j) => j.crop_id.split(':')[1]));
  for (const [id, c] of m.cultivos) {
    const corto = id.split(':')[1], ns = id.startsWith('mysticalagradditions') ? 'mysticalagradditions' : 'mysticalagriculture';
    if (!c.apagado && !enMaceta.has(corto)) salida.push([`${ns}:cultivo/${corto}`, { type: 'mysticalagriculture:cultivo', ingredient: `${ns}:${corto}_seeds`, results: [{ id: `${ns}:${corto}_essence` }, { id: `${ns}:${corto}_seeds` }] }]);
  }

  // Chipped y Factory Blocks: cada banco transforma entre sí los bloques de un mismo grupo
  for (const [id, j] of m.recetas) {
    if (j.type !== 'chipped:workbench') continue;
    for (const g of j.ingredients || []) {
      const l = [...new Set(miembros('item', g.tag || '').map((x) => (x.includes(':') ? x : 'minecraft:' + x)))].filter((x) => objetos.has(x) || m.nombres.has(x));
      const primero = l.find((x) => x.startsWith('minecraft:')) || l[0];
      for (const b of l) if (b !== primero) salida.push([`${id}/${slug(b)}`, { type: 'chipped:workbench_block', banco: id, grupo: humanizar(g.tag), ingredient: [primero, ...l.filter((x) => x !== b && x !== primero).slice(0, 5)], result: { id: b, count: 1 } }]);
    }
  }
  return salida;
}
