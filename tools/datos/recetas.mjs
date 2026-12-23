// Convierte las recetas de cualquier mod en huecos: qué entra, qué sale, cuánto y en qué máquina.
import { humanizar, cifra, tiempo, porcentaje, sinColores, leerJson } from './comun.mjs';
import { partirPila, esLista, idsDeIngrediente } from './ingredientes.mjs';
import { leerComponentes } from './snbt.mjs';
import { piezasCultivo } from './cultivos.mjs';
import { crearMaquinas } from './maquinas.mjs';

const MAX = 12;

// ───────────────────────── Qué significa cada clave ─────────────────────────
const ENTRADAS = `catalystDraconic ingredients ingredient input inputs item_inputs fluid_inputs item_input chemical_input fluid_input input_item input_fluid input_items inputFluid fluidInput
 main_input extra_input left_input right_input left_chemical_input right_chemical_input reagent pedestalItems base addition template item materials sources sulfur salt mercury solvent solute fluid fluids
 additives input0 input1 input2 modifiers start_item sapling essences baseinput addedinput transformInput left right top bottom center terminal terminalA terminalB input_cell input_component upgrade_item
 dye base_disk storage_part item1 item2 item3 ingredient_a ingredient_b ingredient1 ingredient2 reactant_a reactant_b held_item soil_item food electrode waste lower_input container blood paper ink form incenses
 charge base_fluid required_additional_inputs required_fluid other_inputs ammo fuel left_reagent right_reagent leafA leafB activation_item source_item repair_ingredients scepter gear shulker ingot
 cell start log fluid_type fluidTag wax gas_input catalystItem primary_input secondary_input tertiary_input evaporant`.split(/\s+/);
const FIJAS = 'tool mold catalyst catalysts soil cast adjacent target bees program_item node_rule rule modifier_block'.split(' ');
const SALIDAS = `result results output outputs item_outputs fluid_outputs item_output fluid_output chemical_output output_item output_items output_fluid main_output secondary_output secondary tertiary secondaries
 secondaryOutputs strippingSecondaries fluidOutputs outputFluid left_chemical_output right_chemical_output output_a output_b guaranteed_outputs secondary_outputs slag result_cell result_component
 cell_disassembly_items new_soil offspring higher_input drops ores spoils generated_fluid upgraded_block output_states chance_outputs`.split(/\s+/);
/** Estas claves guardan un solo hueco: si traen una lista, son alternativas. */
const UNO = new Set('ingredient base addition template base_disk object cast item reagent soil_item leafA leafB input_item item_input soil'.split(' '));
/** Tipos cuyo JSON no trae las claves en el orden de las casillas de su pantalla. */
const ORDEN = {
  'minecraft:smithing_transform': ['template', 'base', 'addition'], 'apotheosis:sized_upgrade_recipe': ['template', 'base', 'addition'],
  'constructionstick:smithing_upgrade': ['template', 'base', 'addition'], 'sophisticatedbackpacks:smithing_backpack_upgrade': ['template', 'base', 'addition'],
  'mysticalagriculture:infusion': ['input', 'ingredients'], 'farmersdelight:cooking': ['ingredients', 'container'], 'mekmm:pressing': ['primary_input', 'secondary_input', 'tertiary_input'],
};
/** Deja claro en qué casilla va cada cosa: si no hay nada, la casilla queda vacía y no se corre la siguiente. */
const sitio = (v) => ({ _sitio: v ?? null });
const mcm = (a, b) => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return (a / x) * b; };
/** Plantas cuyo bloque no es un objeto: con qué se plantan y qué más sueltan. */
const PLANTAS = {
  'minecraft:wheat': ['minecraft:wheat_seeds', 'minecraft:wheat'], 'minecraft:beetroots': ['minecraft:beetroot_seeds', 'minecraft:beetroot'], 'minecraft:potatoes': ['minecraft:potato'], 'minecraft:carrots': ['minecraft:carrot'],
  'minecraft:pumpkin_stem': ['minecraft:pumpkin_seeds', 'minecraft:pumpkin'], 'minecraft:melon_stem': ['minecraft:melon_seeds', 'minecraft:melon_slice'], 'minecraft:cocoa': ['minecraft:cocoa_beans'],
  'minecraft:sweet_berry_bush': ['minecraft:sweet_berries'], 'minecraft:cave_vines': ['minecraft:glow_berries'], 'actuallyadditions:coffee': ['actuallyadditions:coffee_beans'],
  'actuallyadditions:rice': ['actuallyadditions:rice_seeds', 'actuallyadditions:rice'], 'actuallyadditions:canola': ['actuallyadditions:canola_seeds', 'actuallyadditions:canola'], 'actuallyadditions:flax': ['actuallyadditions:flax_seeds', 'minecraft:string'],
};
/** Silent Gear: con qué se puede hacer cada pieza (solo una muestra; el juego acepta más materiales). */
const MATERIALES = {
  main: 'minecraft:iron_ingot minecraft:diamond minecraft:emerald minecraft:gold_ingot minecraft:netherite_ingot', metal: 'minecraft:iron_ingot minecraft:gold_ingot minecraft:copper_ingot minecraft:netherite_ingot',
  'cloth,sheet': 'minecraft:leather minecraft:white_wool minecraft:paper minecraft:phantom_membrane silentgear:fine_silk_cloth', rod: 'minecraft:stick minecraft:blaze_rod minecraft:bone minecraft:bamboo',
  tip: 'minecraft:diamond minecraft:emerald minecraft:gold_ingot minecraft:copper_ingot minecraft:glowstone_dust', coating: 'minecraft:gold_ingot minecraft:netherite_ingot minecraft:prismarine_crystals',
  binding: 'minecraft:string minecraft:vine silentgear:flax_string silentgear:fine_silk silentgear:sinew_fiber', cord: 'minecraft:string minecraft:vine silentgear:flax_string silentgear:fine_silk silentgear:sinew_fiber',
  fletching: 'minecraft:feather minecraft:paper minecraft:oak_leaves', grip: 'minecraft:leather minecraft:white_wool minecraft:phantom_membrane silentgear:fine_silk_cloth',
  lining: 'minecraft:leather minecraft:white_wool minecraft:slime_block minecraft:phantom_membrane silentgear:fine_silk_cloth', setting: 'minecraft:diamond minecraft:emerald minecraft:amethyst_shard minecraft:quartz minecraft:lapis_lazuli',
};
/** Neo Vitae: orbes de sangre por nivel, del 0 al 5 (data_maps/item/blood_orb_stats.json). */
const ORBES = 'weak apprentice magician master archmage transcendent'.split(' ').map((x) => `neovitae:blood_orb_${x}`);
const ES_FLUIDO = /fluid|chemical|solvent/i, NO_FLUIDO = /^item|_item|Items|pedestal/;

const TICKS = new Set('duration time ticks cookingtime cookingTime cooking_time cookTime processingTime processing_time processing_duration grow_time craftingDuration incubationtime infusing_time repairTime burn_time burnTime filter_time duration_ticks crushing_time crystallize_time distillationTime'.split(' '));
/** Números sueltos que merece la pena enseñar, con su texto. */
const NOTAS = {
  energy: (v) => cifra(v) + ' FE', totalEnergy: (v) => cifra(v) + ' FE', total_energy: (v) => 'Da ' + cifra(v) + ' FE', energy_required: (v) => cifra(v) + ' FE extra', input_energy: (v) => cifra(v) + ' FE',
  eu: (v) => cifra(v) + ' EU/t', sourceCost: (v) => cifra(v) + ' de Source', source: (v) => cifra(v) + ' de Source', aura: (v) => cifra(v) + ' de aura', aura_cost: (v) => cifra(v) + ' de aura',
  syphon: (v) => cifra(v) + ' EV', bloodNeeded: (v) => cifra(v) + ' EV', drain: (v) => cifra(v) + ' de Spiritus', minDrain: (v) => 'Mínimo ' + cifra(v) + ' de Spiritus',
  exp: (v) => cifra(v) + ' puntos de experiencia', experience: (v) => cifra(v) + ' de experiencia', xp: (v) => cifra(v) + ' de experiencia',
  pressure: (v) => (v < 0 ? 'Vacío: ' : 'Presión: ') + cifra(v) + ' bar', upgradeLevel: (v) => 'Orbe de nivel ' + v, minTier: (v) => 'Altar de nivel ' + v, min_tier: (v) => 'Espíritu de nivel ' + v + ' o más',
  tier: (v) => 'Nivel ' + v, tierRequirement: (v) => 'Goo de nivel ' + v + ' o más', level_cost: (v) => cifra(v) + ' niveles', cost: (v) => cifra(v) + ' niveles', max_charge_rate: (v) => 'Hasta ' + cifra(v) + ' FE/t',
  mercuryFlux: (v) => cifra(v) + ' de Mercury Flux', creosote: (v) => cifra(v) + ' mB de Creosote', creosoteOutput: (v) => cifra(v) + ' mB de Creosote', slagOutput: (v) => cifra(v) + ' de Slag',
  minimum_temperature: (v) => 'Temperatura mínima: ' + cifra(v) + ' °C', breakChance: (v) => porcentaje(v) + ' de gastar el tronco en cada ciclo', fail_chance: (v) => porcentaje(v) + ' de fallar',
  charges_per_item: (v) => cifra(v) + ' cargas por objeto', loss_rate: (v) => 'Se pierde el ' + cifra(v) + ' %', air_per_bucket: (v) => cifra(v) + ' mL de aire por cubo', tempKelvin: (v) => cifra(v) + ' K',
  growthModifier: (v) => 'Crecimiento ×' + cifra(v), growth_modifier: (v) => 'Crecimiento ×' + cifra(v), yield_modifier: (v) => 'Cosecha ×' + cifra(v), mb_to_source_ratio: (v) => cifra(v) + ' de Source por mB',
  speed: null, souls: (v) => cifra(v) + ' almas', loops: (v) => v + ' vueltas', required_block_count: (v) => 'Mínimo ' + v + ' troncos', weight: (v) => 'Peso ' + cifra(v), material: (v) => cifra(v) + ' de material',
  fluidDrain: (v) => cifra(v) + ' mB', durability: (v) => 'Repara ' + cifra(v), boost: (v) => 'Mejora ×' + cifra(v), strength: (v) => 'Fuerza ' + cifra(v),
};

/** Principio de la nota de los ingredientes que no se han sabido leer. */
export const SIN_IDENTIFICAR = 'Ingrediente sin identificar: ';

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const romano = (n) => ROMANOS[n] || String(n);
const sinNs = (s) => String(s).replace(/^#?[a-z0-9_.-]+:/, '');

export function crearTraductor(m) {
  const { objetos, miembros, nombrar, nombrarFluido, unificar, etiquetaDe, preferido, cultivos, abejas, f, deBloque } = m;
  const lang = f.lang;
  const fluidos = new Set([...f.etiquetas.fluid.values()].flat().filter((x) => x[0] !== '#'));
  // Máquinas que el pack añade con KubeJS: no tienen nombre propio, pero su receta se llama como ellas
  for (const j of m.recetas.values()) if (/^modern_industrialization:/.test(j.type) && f.modelos.has(j.type)) objetos.add(j.type);
  const { maquinaDe, fallos } = crearMaquinas({ objetos, nombrar, mods: m.mods, humanizar });
  const cuenta = { huecosVacios: new Map(), sinSalida: new Map(), tiradas: new Map() };
  const contar = (q, k) => q.set(k, (q.get(k) || 0) + 1);
  const t = (...claves) => { for (const k of claves) if (lang[k]) return sinColores(lang[k]).replace(/§./g, ''); return ''; };

  const existe = (id) => {
    if (objetos.has(id)) return true;
    if (!id || !id.includes(':') || !m.deModCargado(id) || id === 'minecraft:air' || fluidos.has(id)) return false;
    if (m.fantasmas.has(id) || (!m.nombres.has(id) && !f.modelos.has(id))) return false;
    objetos.add(id);
    return true;
  };

  // ───────────────────────── Nombres de cosas que no son objetos ─────────────────────────
  const nombreAbeja = (id) => { const r = sinNs(id); return t(`entity.${id.split(':')[0]}.${r}`, `entity.productivebees.${r}_bee`, `entity.productivebees.${r}`) || humanizar(r) + (/bee$/.test(r) ? '' : ' Bee'); };
  const nombreEntidad = (id) => t('entity.' + String(id).replace(':', '.').replace(/\//g, '.')) || humanizar(sinNs(id));
  const encantamiento = (id, nivel) => (t('enchantment.' + String(id).replace(':', '.').replace(/\//g, '.')) || humanizar(sinNs(id))) + (nivel ? ' ' + romano(nivel) : '');
  const huevo = (id) => {
    const [ns, r] = String(id).split(':');
    return [`${ns}:${r}_spawn_egg`, `${ns}:spawn_egg_${r}`, `${ns}:${r}_egg`].find((x) => objetos.has(x)) || '';
  };
  const abeja = (id) => (objetos.has('productivebees:spawn_egg_' + sinNs(id)) ? 'productivebees:spawn_egg_' + sinNs(id) : /^minecraft:bee$/.test(id) ? 'minecraft:bee_spawn_egg' : 'productivebees:spawn_egg_configurable_bee');

  /** Texto de un nombre puesto a mano: llega como JSON de Minecraft, a veces dentro de una cadena. */
  const textoDe = (v) => {
    if (typeof v === 'string') { const j = /^\s*[[{"]/.test(v) ? leerJson(v) : null; return j ? textoDe(j) : v; }
    if (esLista(v)) return v.map(textoDe).join('');
    return v && typeof v === 'object' && !v.translate ? textoDe(v.text ?? '') + textoDe(v.extra || []) : '';
  };

  /** Qué tiene de especial un objeto según sus componentes: «Unbreaking III», «Abeja: Iron Bee»… */
  function describir(componentes, id) {
    const c = leerComponentes(componentes), salida = [];
    for (const clave in c) {
      const v = c[clave], k = sinNs(clave);
      if (k === 'stored_enchantments' || k === 'enchantments') { const l = v?.levels || v || {}; for (const e in l) salida.push(encantamiento(e, l[e])); }
      else if (k === 'potion_contents') { const p = sinNs(typeof v === 'string' ? v : v?.potion || ''); if (p) salida.push(t('item.minecraft.potion.effect.' + p) || humanizar(p)); }
      else if (k === 'bee_type') salida.push(nombreAbeja(String(v)));
      else if (k === 'entity_data' && v) { if (v.type && /bee/.test(v.id || '')) salida.push(nombreAbeja(v.type)); else if (v.id && !/spawn_egg/.test(id || '')) salida.push(nombreEntidad(v.id)); else if (v.variant) salida.push(humanizar(sinNs(v.variant))); }
      else if (k === 'stored_entity') { const e = v?.entityTag?.id || v?.id; if (e) salida.push(nombreEntidad(e)); }
      else if (k === 'data_model') salida.push(humanizar(sinNs(typeof v === 'string' ? v : v?.id || '')));
      else if (clave === 'hostilenetworks:data') salida.push('nivel ' + (v >= 1254 ? 'Self Aware' : v >= 354 ? 'Superior' : v >= 54 ? 'Advanced' : v >= 6 ? 'Basic' : 'Faulty'));
      else if (k === 'entitytype' && typeof v === 'string') salida.push(nombreEntidad(v));
      else if (k === 'spell_container') { for (const s of v?.data || v?.spells || []) if (s?.id) salida.push((t('spell.' + s.id.replace(':', '.')) || humanizar(sinNs(s.id))) + (s.level ? ', nivel ' + s.level : '')); }
      else if (/^(gem|rarity|purity|affix_rarity|program|focus|lumen|wood_type|storage_type)$/.test(k) && typeof v === 'string') salida.push(humanizar(sinNs(v)));
      else if (/fluid/.test(k) && v && typeof v === 'object') { const q = v.fluid && typeof v.fluid === 'object' ? v.fluid : v; if (q.id) salida.push(`${q.amount ? cifra(q.amount) + ' mB de ' : ''}${nombrarFluido(q.id)}`); }
      else if (k === 'custom_name') { const n = sinColores(textoDe(v)).trim(); if (n) salida.push(`con el nombre «${n}»`); }
      else if (/^ae2wtlib:has_.*_terminal$/.test(clave)) salida.push('con ' + humanizar(k.slice(4)));
      else if (clave === 'ae2:stored_energy' && v > 0) salida.push(cifra(v) + ' AE guardados');
      else if (clave === 'enderio:conduit' && typeof v === 'string') salida.push(t('conduit.' + v.replace(':', '.')) || humanizar(sinNs(v)));
      else if (k === 'energy' && typeof v === 'number' && v > 0) salida.push(cifra(v) + ' FE guardados');
    }
    return salida.filter(Boolean);
  }

  // ───────────────────────── Etiquetas ─────────────────────────
  const rango = (id, propio) => {
    const ns = id.slice(0, id.indexOf(':'));
    if (ns === 'minecraft') return 0;
    if (ns === 'alltheores') return 1;
    if (ns === 'allthemodium') return 2;
    if (ns === propio) return 3;
    const i = m.prioridad.indexOf(ns);
    return i < 0 ? 99 : 4 + i;
  };
  const ordenar = (ids, propio) => [...new Set(ids)].map((id, i) => [id, rango(id, propio), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  const deEtiqueta = new Map();
  function etiqueta(id) {
    if (!id.includes(':')) id = 'minecraft:' + id;
    let r = deEtiqueta.get(id);
    if (r) return r;
    let todos = miembros('item', id).filter(existe);
    const p = preferido(id);
    // Algunas recetas usan una etiqueta que solo existe para bloques
    if (!todos.length) todos = miembros('block', id).filter(existe);
    let l = ordenar(todos, id.split(':')[0]);
    if (p && /^c:/.test(id)) l = [p, ...l.filter((x) => x !== p)];
    deEtiqueta.set(id, (r = { o: l.slice(0, MAX), todos: l }));
    return r;
  }
  const fluidoDeEtiqueta = (id) => {
    const l = miembros('fluid', id).filter((x) => !/flowing/.test(x));
    return l.find((x) => x.startsWith('minecraft:')) || l.find((x) => x.startsWith(id.split(':')[0] + ':')) || l[0] || (id.startsWith('c:') ? '' : id);
  };

  // ───────────────────────── Huecos ─────────────────────────
  let ctx = null;  // receta que se está traduciendo
  const nota = (s) => { if (s) ctx.notas.add(s); };
  const listas = new WeakMap();  // hueco → todos los objetos que acepta (no solo los 12 que se enseñan)

  function deObjeto(id, c, componentes) {
    if (!id || id === 'minecraft:air' || id === 'air' || id === '-') return null;
    if (!id.includes(':')) id = 'minecraft:' + id;
    const desc = componentes ? describir(componentes, id) : [];
    // El juego no carga una receta si lo que sale no existe: si está aquí, el objeto es real
    if (c.salida && !objetos.has(id) && !fluidos.has(id) && !abejas.has(id) && m.deModCargado(id) && /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) objetos.add(id);
    if (!existe(id)) {
      if (abejas.has(id)) { nota('Abeja: ' + nombreAbeja(id)); return { o: [abeja(id)], n: c.n ?? 1 }; }
      if (fluidos.has(id) && c.fluido !== false) return deFluido(id, c);
      contar(cuenta.huecosVacios, id);
      if (c.salida && !m.deModCargado(id)) ctx.falta = true;
      nota((c.salida ? 'Sale: ' : 'Entra: ') + humanizar(sinNs(id)));
      return null;
    }
    if (desc.length) nota(`${nombrar(id)}: ${desc.join(', ')}`);
    const h = { o: [id], n: c.n ?? 1 };
    // Almost Unified: el pack deja un solo objeto por material y acepta cualquiera de su etiqueta
    if (!desc.length && unificar.has(id)) {
      const p = unificar.get(id);
      if (c.salida) h.o = [p];
      else { const e = etiqueta(etiquetaDe.get(id)); h.o = e.o; h.t = etiquetaDe.get(id); listas.set(h, e.todos); }
    }
    return h;
  }
  function deEtiquetaDeObjetos(id, c) {
    id = String(id).replace(/^#/, '');
    const e = etiqueta(id);
    if (!e.o.length) {
      const fl = c.fluido === false ? '' : miembros('fluid', id).length ? fluidoDeEtiqueta(id) : '';
      if (fl) return { o: [], n: c.n ?? 1000, f: fl, u: 'mB', t: id };
      contar(cuenta.huecosVacios, '#' + id);
      return { o: [], n: c.n ?? 1, t: id };
    }
    if (c.salida) return { o: [e.o[0]], n: c.n ?? 1 };
    const h = { o: e.o, n: c.n ?? 1, t: id };
    listas.set(h, e.todos);
    return h;
  }
  function deFluido(id, c) {
    id = String(id);
    if (!id || /(^|:)empty$/.test(id) || c.n === 0) return null;
    const h = { o: [], n: c.n ?? 1000, f: id, u: 'mB' };
    if (id[0] === '#' || c.esEtiqueta) { h.t = id.replace(/^#/, ''); h.f = fluidoDeEtiqueta(h.t); if (!h.f) h.f = h.t === 'c:plastics' ? 'pneumaticcraft:plastic' : h.t; }
    h.f = h.f.replace(/:flowing_/, ':');
    return h;
  }
  const deBloqueONada = (id, c) => (fluidos.has(id) ? deFluido(id, { ...c, n: c.n ?? 1000 }) : deObjeto(id, c));

  /** Alternativas de un mismo hueco. */
  function unir(l) {
    if (l.length < 2) return l[0] || null;
    const base = l.find((h) => h.o.length) || l[0];
    const todos = [...new Set(l.flatMap((h) => listas.get(h) || h.o))];
    const h = { ...base, o: ordenar(todos, ctx.ns).slice(0, MAX) };
    if (l.some((x) => x.t !== base.t)) delete h.t;
    listas.set(h, todos);
    return h;
  }

  /** Un hueco que acepta cualquiera de los objetos de `ids`. */
  function deVarios(ids, c) {
    const todos = ids.filter(existe);
    if (!todos.length) return null;
    const h = { o: ordenar(todos, ctx.ns).slice(0, MAX), n: c.n ?? 1 };
    listas.set(h, todos);
    return h;
  }
  /** Cubos llenos de un fluido o de cualquiera de una etiqueta. */
  const cubosDe = (fluido, tag) => (tag ? miembros('fluid', tag) : [fluido]).flatMap((x) => [x + '_bucket', x.replace(/:(?:flowing|still)_|_(?:still|source)$/g, (s) => (s[0] === ':' ? ':' : '')) + '_bucket']);

  const INGREDIENTES = {  // tipos de ingrediente propios de algún mod
    'mysticalagriculture:crop_component': (v, c) => {
      const q = cultivos.get(v.crop);
      if (!q) return null;
      if (v.component === 'essence') return deObjeto(q.esencia, c);
      if (v.component === 'seed') return deObjeto(q.semilla, c);
      const d = describir(q.material?.components || '');
      if (d.length) nota(d.join(', '));
      return huecos(q.material, { ...c, alternativas: true })[0];
    },
    'mysticalagriculture:all_hoes': (v, c) => deEtiquetaDeObjetos('minecraft:hoes', c),
    'silentgear:blueprint': (v, c) => {
      const g = sinNs(v.gear_type || ''), pieza = g === 'none' ? sinNs(v.part_type || '') : g, l = [`silentgear:${pieza}_blueprint`, `silentgear:${pieza}_template`].filter(existe);
      if (!l.length) l.push(...etiqueta('silentgear:blueprints/' + pieza).o);
      if (!l.length) nota('Blueprint: ' + humanizar(pieza));
      return l.length ? { o: l, n: c.n ?? 1, c: 1 } : null;
    },
    'silentgear:material': (v, c) => { nota('Material: ' + humanizar(sinNs(v.part_type || 'main')) + (v.gear_type ? ' de ' + humanizar(sinNs(v.gear_type)) : '')); const p = sinNs(v.part_type || 'main'), l = (MATERIALES[(p === 'main' && [].concat(v.categories || []).join()) || p] || MATERIALES[p] || '').split(' ').filter(existe); return l.length ? { o: l, n: c.n ?? 1 } : null; },
    'silentgear:part_type': (v, c) => {
      const p = sinNs(v.part_type || '');
      const l = { rod: ['silentgear:rod', 'minecraft:stick'], cord: ['silentgear:cord'], binding: ['silentgear:binding'], fletching: ['silentgear:fletching'], tip: ['silentgear:tip'], grip: ['silentgear:grip'], lining: ['silentgear:lining'] }[p]?.filter(existe) || [];
      if (!l.length) { nota('Pieza: ' + humanizar(p)); return null; }
      return { o: l, n: c.n ?? 1 };
    },
    'sophisticatedstorageinmotion:moving_storage': (v, c) => { if (v.storage_item) nota('Lleva dentro: ' + nombrar(v.storage_item)); return deObjeto(v.moving_storage_item, c); },
    'farmersdelight:item_ability': (v, c) => deEtiquetaDeObjetos({ pickaxe_dig: 'minecraft:pickaxes', axe_dig: 'minecraft:axes', axe_strip: 'minecraft:axes', shovel_dig: 'minecraft:shovels', hoe_dig: 'minecraft:hoes', shears_dig: 'c:tools/shear' }[v.action] || 'c:tools/knife', c),
    'apotheosis:affix': (v, c) => { nota('Cualquier equipo de rareza ' + humanizar(sinNs(v.rarity))); return null; },
    'apotheosis:gem': (v, c) => { nota((v.purity ? 'Pureza ' + humanizar(v.purity) : 'Gema') + (v.gem ? ': ' + (t('item.apotheosis.gem.' + v.gem) || humanizar(sinNs(v.gem))) : '')); return deObjeto('apotheosis:gem', c); },
    'minecolonies:food': (v, c) => deObjeto('minecraft:rotten_flesh', c),
    'minecolonies:plant': () => null,
    'neovitae:orb_tier': (v, c) => { if (v.tier > 0) nota(`Orbe de sangre de nivel ${v.tier} o más`); return deVarios(ORBES.slice(v.tier || 0), c); },
    'enderio:conduit': (v, c) => deObjeto('enderio:conduit', c, { 'enderio:conduit': v.conduit_type }),
    // Tablones que no tienen cajón propio: el roble y los de otros mods
    'functionalstorage:woodless': (v, c) => deVarios(['minecraft:oak_planks', ...miembros('item', 'minecraft:planks').filter((x) => !x.startsWith('minecraft:'))], c),
    'apotheosis:spawn_egg': (v, c) => { nota('Vale cualquier huevo generador'); return deVarios([...objetos].filter((x) => /_spawn_egg$|[:/]spawn_egg[_/]/.test(x)), c); },
    'sophisticatedstorage:non_sophisticated_chest': (v, c) => deVarios(miembros('item', 'c:chests').filter((x) => !x.startsWith('sophisticatedstorage:')), c),
    'sophisticatedstorage:base_tier_wooden_storage': (v, c) => deEtiquetaDeObjetos('sophisticatedstorage:base_tier_wooden_storage', c),
    'astralsorcery:lumen_bindable': (v, c) => { nota('Vale cualquier armadura, arma, herramienta de minería, botella de agua o Stardew'); return deObjeto('astralsorcery:stardew', c); },
    'astralsorcery:has_stored_lumen': () => { nota('Hace falta cualquier objeto con lumen guardado'); return null; },
    'tombstone:impregnated_bone_needle': (v, c) => { nota(`Bone Needle: impregnada con una criatura (por ejemplo, ${nombreEntidad(v.sample_entity_type)})`); return deObjeto('tombstone:bone_needle', c); },
    'mob_grinding_utils:fluid': (v, c) => { const x = v.value || {}; return deVarios(cubosDe(String(x.fluid?.id || x.fluid || ''), x.Tag), c); },
  };

  // Moonlight: la misma receta de madera de roble con otra madera
  INGREDIENTES['moonlight:block_type_swap'] = (v, c) => {
    const de = sinNs(v.from), [ns, a] = String(v.to).split(':'), h = hueco(v.ingredient, c), id = h?.o[0] || '';
    if (!id.includes(de) || h.t) return h;
    const nuevo = [`${ns}:${sinNs(id).replace(de, a)}`, `${id.split(':')[0]}:${ns}/${sinNs(id).replace(de, a)}`].find(existe);
    return nuevo ? { ...h, o: [nuevo] } : h;
  };

  /** Un tipo de ingrediente que aún no se entiende: se dice en las notas en vez de dejar el hueco vacío sin más. */
  const sinIdentificar = (tipo) => { if (tipo.includes(':')) nota(SIN_IDENTIFICAR + humanizar(sinNs(tipo))); };
  const numero = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

  function hueco(v, c) {
    if (v == null || typeof v === 'boolean' || typeof v === 'number') return null;
    if (typeof v === 'string') {
      const p = partirPila(v), q = { ...c, n: c.n ?? (p.count > 1 ? p.count : undefined) };
      if (c.abeja) { nota('Abeja: ' + nombreAbeja(p.id)); return { o: [abeja(p.id)], n: 1 }; }
      if (c.fluido) return deFluido(p.id, q);
      if (p.id[0] === '#') return deEtiquetaDeObjetos(p.id, q);
      return p.id.includes(':') ? deObjeto(p.id, q, p.components) : existe('minecraft:' + p.id) ? deObjeto('minecraft:' + p.id, q) : null;
    }
    const tipo = v.type || v['neoforge:type'] || v['neoforge:ingredient_type'] || '';
    if (v['#t'] === 'ae2:f') return deFluido(v.id, { ...c, n: numero(v['#']) });
    if (v['raw:item']) return deObjeto(v['raw:item'], { ...c, n: c.n ?? numero(v.count) });
    if (v['raw:item_tag']) return deEtiquetaDeObjetos(v['raw:item_tag'], { ...c, n: c.n ?? numero(v.count) });
    if (v['raw:itemstack']) return hueco(v['raw:itemstack'], c);

    let p = numero(v.chance) ?? numero(v.probability) ?? numero(v.secondary_chance);
    if (p !== undefined && p > 1) p = p <= 100 ? p / 100 : p / 10000;
    const tieneCantidad = numero(v.count) ?? numero(v.amount) ?? numero(v['#']) ?? numero(v.max_count);
    const q = { ...c, n: tieneCantidad ?? c.n, p: p ?? c.p };
    if (numero(v.min_count) !== undefined && v.min_count !== v.max_count) nota(`Entre ${v.min_count} y ${v.max_count}`);
    const acabar = (h) => {
      if (!h || esLista(h)) return h;
      if (q.p !== undefined) { if (q.p === 0 && !c.salida) h.c = 1; else if (q.p < 1) h.p = Math.round(q.p * 1e6) / 1e6; }
      return h;
    };

    if (INGREDIENTES[tipo]) return acabar(INGREDIENTES[tipo](v, q));
    if (v.fluid && typeof v.fluid === 'object') return acabar(hueco(v.fluid, { ...q, fluido: true }));
    if (v.ingredient && typeof v.ingredient === 'object' && !esLista(v.ingredient) && (v.ingredient.fluid || v.ingredient.chemical)) return acabar(hueco(v.ingredient, { ...q, fluido: true }));
    if (typeof v.fluid === 'string') return acabar(deFluido(v.fluid, q));
    if (typeof v.chemical === 'string') return acabar(deFluido(v.chemical, q));
    if (typeof v.fluid_type === 'string') return acabar(deFluido(v.fluid_type, q));
    if (typeof v.fluid_tag === 'string') return acabar(deFluido('#' + v.fluid_tag, q));
    if (typeof v.fluids === 'string') { const d = v.components ? describir(v.components) : []; if (d.length) nota(nombrarFluido(v.fluids) + ': ' + d.join(', ')); return acabar(deFluido(v.fluids, q)); }
    if (/^common_storage_lib/.test(tipo) && v.values) return hueco({ ...v.values, amount: v.amount }, { ...c, fluido: true });

    // Envoltorios: {stack:{…}, chance}, {ingredient:{…}, count}…
    if (v.tag && typeof v.tag === 'object') return acabar(hueco(v.tag, q));
    for (const k of ['stack', 'result', 'ingredient', 'basePredicate', 'output', 'resource', 'object', 'item', 'value', 'baseIngredient', 'input']) {
      const x = v[k];
      if (!x || (typeof x !== 'object' && !(k === 'ingredient' || k === 'output'))) continue;
      const l = huecos(x, { ...q, n: k === 'stack' && tieneCantidad === undefined ? undefined : q.n, alternativas: true });
      return acabar(l[0] || null);
    }
    if (tipo === 'bookshelf:block_tag') { const todos = miembros('block', v.tag).filter(existe), h = { o: ordenar(todos, ctx.ns).slice(0, MAX), n: q.n ?? 1, t: v.tag }; listas.set(h, todos); return todos.length ? acabar(h) : null; }
    const corto = sinNs(tipo);
    if (v.base && (corto === 'difference' || /target_nbt|upgrade|with/.test(corto) || !v.items)) {
      const base = hueco(v.base, q);
      if (base && corto === 'difference') {
        const fuera = new Set(idsDeIngrediente(v.subtracted, miembros));
        const todos = (listas.get(base) || base.o).filter((x) => !fuera.has(x)), h = { ...base, o: todos.slice(0, MAX) };
        listas.set(h, todos);
        return acabar(h);
      }
      return acabar(base);
    }
    if (corto === 'intersection') { const todos = idsDeIngrediente(v, miembros).filter(existe), h = { o: ordenar(todos, ctx.ns).slice(0, MAX), n: q.n ?? 1 }; listas.set(h, todos); return acabar(h); }
    const hijos = v.children || (esLista(v.ingredients) ? v.ingredients : null);
    if (hijos) return acabar(huecos(hijos, { ...q, alternativas: true })[0] || null);

    const sinCuenta = numero(v.amount) !== undefined && numero(v.count) === undefined;
    const esDeFluido = c.fluido || tipo === 'neoforge:single' || (tipo === 'neoforge:tag' && sinCuenta) || (sinCuenta && v.tag && c.fluido !== false && miembros('fluid', String(v.tag)).length > 0);
    if (v.tag) return acabar(esDeFluido ? deFluido('#' + String(v.tag).replace(/^#/, ''), q) : deEtiquetaDeObjetos(v.tag, q));
    if (v.Name) return acabar(deBloqueONada(v.Name, q));
    if (typeof v.block === 'string') return acabar(deBloqueONada(v.block, q));
    if (v.block?.id) return acabar(deBloqueONada(v.block.id, q));
    const id = v.item || v.id || (typeof v.items === 'string' ? v.items : '');
    if (esLista(v.items)) return acabar(huecos(v.items, { ...q, alternativas: true })[0] || null);
    if (!id) { sinIdentificar(tipo); return null; }
    if (String(id)[0] === '#') return acabar(deEtiquetaDeObjetos(id, q));
    // «amount» sin «count» son mB: solo los fluidos y los químicos se miden así
    if (esDeFluido || (sinCuenta && c.fluido !== false && !v.item && (v.amount > 1 || !objetos.has(id)))) return acabar(deFluido(id, q));
    return acabar(deObjeto(String(id), q, v.components));
  }

  /** Lista de huecos de un valor cualquiera. Una lista dentro de otra son alternativas. */
  function huecos(v, c) {
    if (v == null || v === '') return [];
    if (esLista(v)) {
      if (c.alternativas) { const h = unir(v.flatMap((x) => huecos(x, c))); return h ? [h] : []; }
      return v.flatMap((x) => huecos(x, { ...c, alternativas: true }));
    }
    if (v._sitio !== undefined) return [huecos(v._sitio, { ...c, alternativas: true })[0] || null];
    const h = hueco(v, c);
    if (h) return [h];
    // Objetos con varios huecos con nombre: {fluid:{…}, item:{…}}, {top:…, middle:…}
    if (typeof v === 'object' && !c.hondo && !['item', 'tag', 'id', 'type', 'items', 'fluid'].some((k) => typeof v[k] === 'string')) return Object.entries(v).flatMap(([k, x]) => (x && typeof x === 'object' ? huecos(x, { ...c, hondo: 1, alternativas: true, ...(ES_FLUIDO.test(k) ? { fluido: true } : {}) }) : []));
    return [];
  }

  // ───────────────────────── Casos especiales ─────────────────────────
  const libro = (id, nivel) => { nota('Encantamiento: ' + encantamiento(id, nivel)); return { id: 'minecraft:enchanted_book' }; };
  const conHuevo = (e) => { const h = huevo(e); nota('Criatura: ' + nombreEntidad(e)); return h ? { id: h } : null; };
  /** Lo que sale de una tabla de botín sencilla: cada objeto con su probabilidad. */
  const botinDe = (tabla) => (leerJson(f.extras.get('botin|' + tabla) || 'null')?.pools || []).flatMap((p) => {
    const varias = (p.entries || []).filter((e) => e.name), peso = varias.reduce((a, e) => a + (e.weight || 1), 0) || 1;
    const l = varias.length ? varias : (p.entries || []).flatMap((e) => e.children || []).filter((e) => !/enchantments/.test(JSON.stringify(e)));
    return l.map((e) => {
      const reglas = [...(p.conditions || []), ...(e.conditions || [])], cuantos = (e.functions || []).find((x) => /set_count/.test(x.function))?.count;
      if (reglas.some((x) => /match_tool/.test(x.condition))) nota(nombrar(e.name) + ': solo con tijeras');
      if (cuantos?.max) nota(`${nombrar(e.name)}: de ${cuantos.min} a ${cuantos.max}`);
      return { id: e.name, count: cuantos?.max || (typeof cuantos === 'number' ? cuantos : 1), chance: reglas.reduce((a, x) => a * (/random_chance/.test(x.condition) ? x.chance : 1), varias.length ? (e.weight || 1) / peso : 1) };
    });
  });
  const FRASCO = { item: 'neovitae:alchemy_flask' };
  const conFrasco = (j) => ({ inputs: [...[].concat(j.input || []), FRASCO], result: j.output || { id: FRASCO.item }, output: undefined });
  const AJUSTES = {
    // Con «damage» hace falta un martillo en su casilla; sin él, se golpea a mano
    'modern_industrialization:forge_hammer': (j) => (j.damage > 0 ? { ...j, damage: undefined, tool: { tag: 'modern_industrialization:forge_hammer_tools' } } : j),
    'create:sequenced_assembly': (j) => {
      const pasos = [], mas = [], intermedio = j.transitional_item?.id;
      for (const s of j.sequence || []) {
        const l = [].concat(s.ingredients || []).filter((x) => x?.item !== intermedio && x?.id !== intermedio);
        pasos.push(maquinaDe(s.type, false).titulo);
        for (const x of l) mas.push(esLista(x) ? { ingredient: x } : x);  // una lista son alternativas
      }
      const vueltas = j.loops || 1, total = (j.results || []).reduce((a, r) => a + (r.chance ?? 1), 0);
      nota(`Pasos: ${pasos.join(' → ')}`);
      if (vueltas > 1) nota(`Se repite ${vueltas} veces (las cantidades ya son para las ${vueltas} vueltas)`);
      const extra = mas.map((x) => { const n = x.amount ?? x.count ?? 1; return { ...x, ...(x.amount !== undefined || x.fluid ? { amount: n * vueltas } : { count: n * vueltas }) }; });
      return { ingredients: [j.ingredient, ...extra], results: (j.results || []).map((r) => ({ ...r, chance: (r.chance ?? 1) / total })) };
    },
    'create_enchantment_industry:infusing': (j) => {  // gasta la experiencia de subir hasta el nivel de Eterna
      const n = Math.trunc(j.stats?.eterna || 0), xp = (n > 30 ? 112 + (n - 31) * 9 : n > 15 ? 37 + (n - 16) * 5 : 7 + (n - 1) * 2) - 1;
      nota(`Eterna ${cifra(j.stats?.eterna || 0)}, Quanta ${cifra(j.stats?.quanta || 0)} %, Arcana ${cifra(j.stats?.arcana || 0)} %`);
      return { ...j, ingredients: [...[].concat(j.ingredients), { fluid: 'create_enchantment_industry:experience', amount: xp }] };
    },
    'farmersdelight:cooking': (j) => { const c = j.container?.id || j.container?.item; if (c) nota('Se sirve en ' + nombrar(c)); return j; },
    'mob_grinding_utils:solidify': (j) => ({ ...j, inputs: [j.ingredient, { fluid: 'mob_grinding_utils:fluid_xp', amount: j.fluidAmount }], ingredient: undefined }),
    'theurgy:accumulation': (j) => ({ ...j, evaporant: j.evaporant && { ...j.evaporant.ingredient, amount: j.evaporant.amount } }),
    // Se corta del material del cubo enmarcado (6.144) hasta que no sobra nada
    'framedblocks:frame': (j) => {
      const total = mcm(6144, j.material), veces = total / j.material;
      return { inputs: [{ item: 'framedblocks:framed_cube', count: total / 6144 }, ...(j.additives || []).map((x) => ({ ...x, count: (x.count || 1) * veces }))], result: { ...j.result, count: (j.result.count || 1) * veces }, material: j.material };
    },
    'immersiveengineering:sawmill': (j) => ({ ingredient: j.input, energy: j.energy, results: [j.result, sitio(j.secondaryOutputs?.[0]), sitio(j.stripped), ...(j.strippingSecondaries || [])] }),
    'xycraft_machines:extractor': (j) => {
      if (j.hidden) return null;  // variantes que el propio mod no enseña (con el agua en bloque, debajo…)
      const regla = (r) => sitio(r && (/fluid_tag/.test(r.predicate_type) ? { fluid: '#' + r.tag } : r));
      if (j.waterlogged_fluid) nota(`El bloque tiene que estar inundado (${nombrarFluido(j.waterlogged_fluid)})`);
      return { catalysts: [regla(j.target), regla(j.catalyst), ...(j.adjacent || []).map(regla)], result: j.output, ticks: j.ticks };
    },
    'create:deploying': (j) => { if (!j.keep_held_item) return j; const [a, b] = j.ingredients; return { ...j, ingredients: [a], tool: b }; },
    'ae2:storage_cell_disassembly': (j) => ({ cell: j.cell, results: j.cell_disassembly_items }),
    'ae2:crafting_unit_transform': (j) => ({ ingredients: [{ item: 'ae2:crafting_unit' }, j.upgrade_item], result: j.upgraded_block }),
    'ae2:inscriber': (j) => ({ ingredient: j.ingredients?.middle, [j.mode === 'press' ? 'input0' : 'mold']: j.ingredients?.top, [j.mode === 'press' ? 'input1' : 'tool']: j.ingredients?.bottom, result: j.result }),
    'ae2:entropy': (j) => { nota(j.mode === 'heat' ? 'Calentar (clic derecho)' : 'Enfriar (agachado y clic derecho)'); const q = (x) => x?.block?.id || x?.fluid?.id; return { input: q(j.input) && { Name: q(j.input) }, output: q(j.output) && { Name: q(j.output) }, drops: j.output?.drops }; },
    'ars_nouveau:enchantment': (j) => ({ pedestalItems: j.pedestalItems, sourceCost: j.sourceCost, result: libro(j.enchantment, j.level) }),
    'enderio:enchanting': (j) => ({ ingredients: [{ item: 'minecraft:writable_book' }, j.input, { tag: 'c:gems/lapis' }], result: libro(j.enchantment, 1) }),
    'mysticalagriculture:enchanter': (j) => ({ ingredients: [...j.ingredients, { item: 'minecraft:book' }], result: libro(j.enchantment, 1) }),
    'refinedstorage:upgrade_with_enchanted_book': (j) => ({ ingredients: [{ item: 'minecraft:enchanted_book' }, { item: 'refinedstorage:upgrade' }], result: j.result, _: nota('Encantamiento: ' + encantamiento(j.enchantment, j.level || 1)) }),
    'occultism:ritual': (j) => {
      const r = { activation_item: j.activation_item, ingredients: j.ingredients, result: j.result };
      nota('Pentáculo: ' + (t('multiblock.' + j.pentacle_id?.replace(':', '.')) || humanizar(sinNs(j.pentacle_id))));
      if (j.entity_to_sacrifice) nota('Sacrificio: ' + (j.entity_to_sacrifice.display_name ? t(j.entity_to_sacrifice.display_name) || humanizar(j.entity_to_sacrifice.display_name) : humanizar(sinNs(j.entity_to_sacrifice.tag || ''))));
      if (j.entity_to_summon) nota('Invoca: ' + nombreEntidad(j.entity_to_summon));
      if (j.item_to_use) { r.input = j.item_to_use; nota('Hay que usar un objeto durante el ritual'); }
      if (j.duration > 0) nota(tiempo(j.duration * 20));
      return r;
    },
    'mysticalagriculture:soulium_spawner': (j) => ({ input: j.input, results: j.entities?.map((e) => conHuevo(e.entity)) }),
    'mysticalagriculture:soul_extraction': (j) => { nota(`${cifra(j.result?.souls || 0)} almas de ${humanizar(sinNs(j.result?.type))}`); return { input: j.input, result: { id: 'mysticalagriculture:soul_jar' } }; },
    'naturesaura:animal_spawner': (j) => ({ ...j, entity: undefined, result: conHuevo(j.entity) }),
    'rftoolsutility:spawner': (j) => ({ item1: j.item1, item2: j.item2, item3: null, energy: j.power, result: conHuevo(j.entity), _: j.item3?.amount && nota(`${cifra(j.item3.amount)} de materia viva`) }),
    'aether:incubation': (j) => ({ ingredient: j.ingredient, time: j.incubationtime, result: conHuevo(j.entity) }),
    'mob_grinding_utils:beheading': (j) => ({ input: conHuevo(j.entity), result: j.result }),
    'ars_elemental:head_cut': (j) => ({ input: conHuevo(j.mob), output: j.output, _: nota(j.drop_chance + ' % de probabilidad') }),
    'enderio:soul_binding': (j) => { const e = j.entity_type || j.mob_category || j.souldata; if (j.entity_type) nota('Alma de ' + nombreEntidad(j.entity_type)); else if (e) nota('Alma: ' + humanizar(sinNs(e))); return { ingredients: [{ item: 'enderio:soul_vial' }, j.input], result: j.output, energy: j.energy, experience: j.experience }; },
    'enderio:tank': (j) => (j.mode === 'empty' ? { input: j.input, outputs: [j.output, { ...j.fluid, fluid: j.fluid.fluid || j.fluid.id || '#' + j.fluid.tag }] } : j),
    'enderio:sag_milling': (j) => ({ ...j, bonus: undefined }),
    'enderio:vat_fermenting': (j) => ({ input: j.input, output: j.output, ticks: j.ticks, left_reagent: { tag: j.left_reagent }, right_reagent: { tag: j.right_reagent } }),
    'irons_spellbooks:alchemist_cauldron_fill': (j) => ({ input: j.input, outputs: [j.result, { ...j.fluid, fluid: j.fluid.id || j.fluid.fluid }] }),
    'irons_spellbooks:alchemist_cauldron_brew': (j) => ({ ...j, byproduct: undefined, results: [...(j.results || []), j.byproduct] }),
    'irons_spellbooks:alchemist_cauldron_empty': (j) => ({ inputs: [j.input, { ...j.fluid, fluid: j.fluid.id || j.fluid.fluid }], output: j.result }),
    'immersiveengineering:squeezer': (j) => ({ input: j.input, result: j.result, energy: j.energy, fluid_output: j.fluid }),
    'immersiveengineering:fermenter': (j) => ({ input: j.input, result: j.result, energy: j.energy, fluid_output: j.fluid }),
    'immersiveengineering:coke_oven': (j) => ({ input: j.input, result: j.result, time: j.time, creosote: j.creosote }),
    'immersiveengineering:cloche': (j) => ({ input: j.input, soil: j.soil, results: j.results, time: j.time }),
    'immersiveengineering:blueprint': (j) => { nota('Plano: ' + humanizar(j.category)); return { inputs: j.inputs, result: j.result }; },
    'immersiveengineering:mineral_mix': (j) => { nota('Veta de mineral'); return { ores: j.ores, spoils: j.spoils, fail_chance: j.fail_chance }; },
    'botanypots:block_derived_crop': (j) => {
      const [de, fruto] = PLANTAS[j.block] || [j.block], input = j.input || { item: de }, botin = [].concat(j.drops || []).flatMap((d) => (d.table_id ? botinDe(d.table_id) : d.items || []));
      if (!botin.length) nota('Suelta lo mismo que la planta al romperla');
      return { input, soil: j.soil, grow_time: j.grow_time, results: botin.length ? botin : [fruto && { id: fruto }, input] };
    },
    'botanypots:block_derived_soil': (j) => ({ input: { item: j.block }, growth_modifier: j.growth_modifier, yield_modifier: j.yield_modifier, _: nota('Sirve de suelo') }),
    'botanypots:soil': (j) => ({ input: j.input, growth_modifier: j.growth_modifier, yield_modifier: j.yield_modifier, _: nota('Sirve de suelo') }),
    'botanypots:fertilizer': (j) => ({ held_item: j.held_item, _: nota('Acelera el crecimiento') }),
    'botanypots:crop': (j) => { if (j.drops?.table_id) nota('Botín: ' + humanizar(sinNs(j.drops.table_id))); return { input: j.input, soil: j.soil, grow_time: j.grow_time, results: [].concat(j.drops?.items || (esLista(j.drops) ? j.drops.flatMap((d) => d.items || []) : [])) }; },
    'botanypotsmystical:mystical_crop': (j) => { const c = cultivos.get(j.crop_id), { esencia, semillas } = piezasCultivo(j.crop_id); if (c?.apagado) return null; return { input: { item: semillas }, results: [{ id: esencia }, { id: semillas }], _: c?.tierra && nota(`Suelo: la farmland de su nivel (${nombrar(c.tierra)})`) }; },
    'envirotech:void_miner_drops': (j) => {
      const pesos = (j.config || []).filter((x) => x.weight);
      nota('Programa: ' + (j.programs || []).map((p) => humanizar(sinNs(p))).join(', '));
      for (const x of pesos) if (x.focus) nota(`Lente ${humanizar(sinNs(x.focus))}: peso ${cifra(x.weight)}`); else nota('Peso ' + cifra(x.weight));
      return { result: j.item };
    },
    'envirocore:lens_grinder': (j) => { nota('Lente: ' + humanizar(sinNs(j.focus || ''))); return { input: j.input, output: j.output, duration: j.duration }; },
    'envirocore:memory_programmer': (j) => { nota('Programa: ' + humanizar(sinNs(j.program || ''))); return { input: j.input, output: j.output, duration: j.duration }; },
    'justenoughbreeding:breeding': (j) => { nota('Cría: ' + nombreEntidad(j.input_entity)); return { ingredient: j.inputs, results: j.outputs || [conHuevo(j.input_entity)] }; },
    'justenoughbreeding:taming': (j) => ({ ingredient: j.inputs, result: conHuevo(j.input_entity), _: nota('Domesticar') }),
    'justenoughbreeding:temper': (j) => ({ ingredient: j.inputs, result: conHuevo(j.input_entity), _: nota('Sube su confianza') }),
    'justenoughbreeding:trusting': (j) => ({ ingredient: j.inputs, result: conHuevo(j.input_entity), _: nota('Sube su confianza') }),
    'justenoughbreeding:transformation': (j) => ({ ingredients: [...[].concat(j.inputs || []), j.input_spawn_eggs || conHuevo(j.input_entity)], results: [...[].concat(j.outputs || j.output_items || []), j.output_spawn_eggs?.[0] || (j.output_entity && conHuevo(j.output_entity))] }),
    'productivebees:advanced_beehive': (j) => ({ inputs: [{ _abeja: j.ingredient }], results: j.results }),
    'productivebees:bee_conversion': (j) => ({ inputs: [{ _abeja: j.source }, j.item], results: [{ _abeja: j.result }], _: j.chance < 1 && nota(porcentaje(j.chance) + ' de probabilidad') }),
    'productivebees:bee_breeding': (j) => ({ inputs: [{ _abeja: j.parent1 }, { _abeja: j.parent2 }], results: [].concat(j.offspring).map((b) => ({ _abeja: b })) }),
    'productivebees:bee_spawning': (j) => ({ inputs: [j.ingredient, j.spawn_item], results: [].concat(j.results).map((b) => ({ _abeja: b.bee || b })), _: j.biomes && nota('Biomas: ' + [].concat(j.biomes).map((b) => humanizar(sinNs(b))).slice(0, 6).join(', ')) }),
    'productivebees:block_conversion': (j) => ({ bees: [].concat(j.bees || []).map((b) => ({ _abeja: b })), input: j.from, result: j.to, _: j.chance && nota(j.chance + ' % de probabilidad') }),
    'productivebees:item_conversion': (j) => ({ bees: [].concat(j.bees || []).map((b) => ({ _abeja: b })), ingredients: j.ingredients, result: j.result }),
    'productivebees:bee_fishing': (j) => ({ result: { _abeja: j.bee }, _: nota(`Pescando (${porcentaje(j.chance)}) en: ${[].concat(j.biomes).map((b) => humanizar(sinNs(b))).join(', ')}`) }),
    'productivebees:bee_nbt_changer': () => null,
    'productivebees:centrifuge': (j) => ({ ...j, fluid: undefined, fluid_output: j.fluid }),
    'productivetrees:tree_pollination': (j) => ({ ...j, chance: undefined, _: nota(porcentaje(j.chance) + ' de probabilidad') }),
    'domum_ornamentum:architects_cutter': (j) => ({ result: { id: j.block, count: j.count || 1 }, _: nota('Los materiales se eligen en la máquina') }),
    'cobblegengalore:blockgen': (j) => ({ adjacent: [j.left, j.right, j.modifier], result: j.result, _: j.speed && nota('Velocidad ' + cifra(j.speed)) }),
    'justdirethings:fluiddrop': (j) => { const q = (x) => ({ fluid: String(x?.Name || '').replace(/^(justdirethings:.+)_block$/, '$1_source'), amount: 1000 }); return { inputs: [q(j.input), j.catalyst], result: q(j.output) }; },
    'industrialforegoing:laser_drill_ore': (j) => {
      for (const r of j.rarity || []) { const d = r.dimension_filter?.whitelist || []; nota(`Altura ${r.depth_min} a ${r.depth_max}: peso ${cifra(r.weight)}` + (d.length ? ` (${d.map((x) => humanizar(sinNs(x.location || x))).join(', ')})` : '')); }
      if (j.entity_data?.entity?.type) nota('Encima de: ' + nombreEntidad(j.entity_data.entity.type));
      return { catalyst: j.catalyst, output: j.output };
    },
    'industrialforegoing:stonework_generate': (j) => ({ catalysts: [{ fluid: 'minecraft:water', amount: j.waterNeed }, { fluid: 'minecraft:lava', amount: j.lavaNeed }], output: j.output }),
    'industrialforegoing:fluid_extractor': (j) => ({ input: j.input, outputs: [j.output, j.result], breakChance: j.breakChance }),
    'functionalstorage:custom_compacting': (j) => ({ input: j.lower_input, output: j.higher_input }),
    'farmingforblockheads:market': (j) => ({ ingredient: j.payment?.ingredient || { item: 'minecraft:emerald' }, result: j.result, _: !j.payment && nota('Precio habitual: 1 Emerald') }),
    'astralsorcery:altar_crafting': (j) => {
      if (j.focus_constellation) nota('Constelación: ' + humanizar(sinNs(j.focus_constellation)));
      for (const l of [].concat(j.required_lumen || [])) nota(`Lumen: ${humanizar(sinNs(l.lumen))} (${cifra(l.amount)})`);
      for (const l of [].concat(j.required_starlight || [])) nota('Luz estelar: ' + humanizar(sinNs(typeof l === 'string' ? l : l.type || l.constellation || '')));
      if (j.only_night) nota('Solo de noche');
      if (j.required_type) nota('Altar: ' + humanizar(sinNs(j.required_type)));
      const { pattern = [], key = {}, relay_pattern: reles = [] } = j.grid || {}, resto = { outputs: j.outputs, duration: j.duration };
      if (!reles.join('').trim()) return { pattern, key, required_additional_inputs: j.required_additional_inputs, required_fluid: j.required_fluid, ...resto };
      // Con relés la rejilla no basta: 9 casillas, hasta 12 objetos añadidos y los 25 relés, cada uno en su sitio
      const fila = (filas, n) => Array.from({ length: n * n }, (_, i) => sitio(key[filas[Math.floor(i / n)]?.[i % n]]));
      const mas = [].concat(j.required_additional_inputs || [], j.required_fluid || []);
      return { ingredients: [...fila(pattern, 3), ...Array.from({ length: 12 }, (_, i) => sitio(mas[i])), ...fila(reles, 5)], ...resto };
    },
    'astralsorcery:liquid_starlight': (j) => ({ input: j.input, other_inputs: j.other_inputs, outputs: (j.output_modifiers || []).map((o) => o.result || o.output), duration: j.duration }),
    'astralsorcery:focal_transmutation': (j) => ({ input: j.input_display_stacks, outputs: (j.output_states || []).map((o) => o.data), duration: j.duration, _: j.required_constellation && nota('Constelación: ' + humanizar(sinNs(j.required_constellation))) }),
    'astralsorcery:focal_combine': (j) => ({ inputs: j.inputs, outputs: j.outputs, duration: j.duration, _: j.required_constellation && nota('Constelación: ' + humanizar(sinNs(j.required_constellation))) }),
    'astralsorcery:liquid_interaction': (j) => ({ reactant_a: j.reactant_a, reactant_b: j.reactant_b, result: j.result?.output || j.result?.state || null }),
    'neovitae:meteor': (j) => ({ input: j.input, syphon: j.syphon, results: [...new Set((j.layers || []).flatMap((l) => [l.fill, l.shell, ...(l.weighted || []).map((w) => w.entry)]))].filter(Boolean) }),
    'neovitae:flask_effect': (j) => ({ inputs: [...[].concat(j.input || []), { item: 'neovitae:alchemy_flask' }], syphon: j.syphon, ticks: j.ticks, upgradeLevel: j.upgradeLevel, result: { id: 'neovitae:alchemy_flask' }, _: nota(`Efecto: ${t('effect.' + j.effect.replace(':', '.')) || humanizar(sinNs(j.effect))} (${tiempo(j.baseDuration || 0)})`) }),
    'neovitae:flask_length': (j) => ({ inputs: [...[].concat(j.input || []), { item: 'neovitae:alchemy_flask' }], syphon: j.syphon, ticks: j.ticks, upgradeLevel: j.upgradeLevel, result: { id: 'neovitae:alchemy_flask' }, _: nota(`${t('effect.' + j.effect.replace(':', '.')) || humanizar(sinNs(j.effect))}: dura ×${cifra(j.lengthDurationMod)}`) }),
    'neovitae:flask_potency': (j) => ({ inputs: [...[].concat(j.input || []), { item: 'neovitae:alchemy_flask' }], syphon: j.syphon, ticks: j.ticks, upgradeLevel: j.upgradeLevel, result: { id: 'neovitae:alchemy_flask' }, _: nota(`${t('effect.' + j.effect.replace(':', '.')) || humanizar(sinNs(j.effect))}: nivel ${romano((j.amplifier || 0) + 1)}`) }),
    'neovitae:flask_effect_transform': (j) => ({ inputs: [...[].concat(j.input || []), { item: 'neovitae:alchemy_flask' }], syphon: j.syphon, ticks: j.ticks, upgradeLevel: j.upgradeLevel, result: { id: 'neovitae:alchemy_flask' }, _: nota(`${(j.inputEffects || []).map((e) => t('effect.' + e.replace(':', '.')) || humanizar(sinNs(e))).join(', ')} → ${(j.outputEffects || []).map((e) => t('effect.' + e.effect.replace(':', '.')) || humanizar(sinNs(e.effect))).join(', ')}`) }),
    'neovitae:flask_cycle': (j) => ({ ...j, count: undefined, input: undefined, ...conFrasco(j), _: nota('Cambia el orden de los efectos') }),
    'neovitae:flask_fill': (j) => ({ ...j, input: undefined, ...conFrasco(j), _: nota(`Rellena las dosis del frasco y conserva hasta ${j.max} efecto${j.max === 1 ? '' : 's'}`) }),
    'neovitae:flask_item_transform': (j) => ({ ...j, input: undefined, ...conFrasco(j) }),
    'productivemetalworks:item_casting': (j) => ({ ...j, cast: undefined, [j.consume_cast ? 'ingredient' : 'cast']: j.cast }),
    'productivemetalworks:block_casting': (j) => ({ ...j, cast: undefined, [j.consume_cast ? 'ingredient' : 'cast']: j.cast }),
    'sgearmetalworks:sg_gear_casting': (j) => ({ cast: j.cast, result: j.result, _: nota('Metal fundido del material que elijas') }),
    'draconicevolution:fusion_crafting': (j) => ({ ingredients: [j.catalyst, ...(j.ingredients || []).filter((x) => x.consume !== false).map((x) => x.ingredient || x)], catalysts: (j.ingredients || []).filter((x) => x.consume === false).map((x) => x.ingredient), result: j.result, totalEnergy: j.totalEnergy, _: nota('Nivel de los inyectores: ' + humanizar(j.techLevel)) }),
    'extendedae:crystal_fixer': (j) => ({ input: j.input, fuel: j.fuel, output: { ...j.output, chance: j.chance / 10000 } }),
    'pneumaticcraft:amadron': (j) => ({ input: j.input?.resource || j.input, output: j.output?.resource || j.output }),
    'pneumaticcraft:heat_frame_cooling': (j) => ({ input: j.input, output: j.output, _: nota('Por debajo de ' + cifra(j.temperature - 273) + ' °C') }),
    'twilightforest:uncrafting': (j) => ({ input: { ...j.input, count: j.input_count }, results: (j.pattern || []).join('').split('').filter((x) => j.key?.[x]).map((x) => j.key[x]), cost: j.cost }),
    'aether:repairing': (j) => ({ ingredient: j.ingredient, result: j.ingredient, repairTime: j.repairTime, _: nota('Repara el objeto') }),
    'ars_additions:charm_charging': (j) => ({ input: { item: j.item }, result: { id: j.item }, _: nota(j.costPerDamage ? `Recarga: ${j.costPerDamage} de Source por punto` : 'Recarga el amuleto con Source') }),
    'ars_nouveau:alakarkinos_conversion': (j) => ({ input: { item: j.input }, weight: j.weight, _: nota('Botín: ' + humanizar(sinNs(j.table))) }),
    'ars_nouveau:caster_tome': (j) => { nota(`«${j.name}»: ${j.flavour_text || ''}`.trim()); nota('Hechizo: ' + (j.spell || []).map((g) => nombrar(g).replace(/^Glyph of /, '')).join(', ')); return { result: { id: 'ars_nouveau:caster_tome' } }; },
    'apothic_enchanting:infusion': (j) => { const r = j.requirements || {}; nota(`Eterna ${cifra(r.eterna || 0)}, Quanta ${cifra(r.quanta || 0)} %, Arcana ${cifra(r.arcana || 0)} %`); return { input: j.input, result: j.result }; },
    'apotheosis:purity_upgrade': (j) => {
      nota('Sube la gema a pureza ' + humanizar(j.purity));
      if (j.right?.length > 1) nota('Material, uno de estos: ' + j.right.map((x) => `${x.count || 1} ${nombrar(x.item || x.id)}`).join(', '));
      return { inputs: [{ item: 'apotheosis:gem' }, { item: 'apotheosis:gem' }, sitio(j.left), sitio(j.right)], result: { id: 'apotheosis:gem' } };
    },
    'apotheosis:salvaging': (j) => ({ ingredient: j.input, ...j, input: undefined }),
    'apothic_spawners:spawner_modifier': (j) => { for (const s of j.stat_changes || []) nota(`${t('stat.' + String(s.type || s.id).replace(':', '.')) || humanizar(sinNs(s.type || s.id))}: ${typeof s.value === 'boolean' ? (s.value ? 'sí' : 'no') : (s.value > 0 && s.mode !== 'set' ? '+' : '') + s.value}`); return { ingredients: [j.mainhand], tool: j.offhand }; },
    'createaddition:liquid_burning': (j) => ({ ingredients: j.ingredients, burn_time: j.burn_time, _: j.superheated && nota('Sobrecalienta') }),
    'ad_astra:space_station_recipe': (j) => ({ ingredients: j.ingredients, _: nota('Construye la estación espacial en ' + humanizar(sinNs(j.dimension))) }),
    'chipped:workbench': () => null,
    'chipped:workbench_block': (j) => { ctx.maquina = j.banco === 'factory_blocks:mason_table' ? 'chipped:mason_table' : j.banco; return j; },
    'forbidden_arcanus:hephaestus_forge_ritual': (j) => {
      ctx.maquina = 'forbidden_arcanus:hephaestus_forge_tier_' + j.nivel;
      nota('Forja de nivel ' + j.nivel);
      for (const [k, n] of [['aureal', 'Aureal'], ['souls', 'Souls'], ['blood', 'Blood'], ['experience', 'Experience']]) if (j.esencias[k]) nota(`${cifra(j.esencias[k])} de ${n}`);
      return j;
    },
    'hostilenetworks:sim_chamber': (j) => { nota('Modelo: ' + j.modelo); nota(cifra(j.costo) + ' FE/t'); return j; },
    'hostilenetworks:loot_fabricator': (j) => { nota('Predicción: ' + j.modelo); return j; },
    'justdirethings:ability': (j) => ({ base: j.base, addition: j.addition, result: j.base, _: nota('Añade la habilidad a la herramienta') }),
    'ae2wtlib:combine': (j) => ({ terminalA: j.terminalA, terminalB: j.terminalB, result: 'ae2wtlib:wireless_universal_terminal' }),
    'ae2wtlib:upgrade': (j) => ({ ingredients: ['ae2wtlib:wireless_universal_terminal', j.terminal], result: 'ae2wtlib:wireless_universal_terminal', _: nota('Añade el terminal al universal') }),
    'rootsclassic:ritual': (j) => { if (j.effect !== 'rootsclassic:crafting') nota('Ritual: ' + (t('rootsclassic.rituals.' + sinNs(j.effect)) || humanizar(sinNs(j.effect)))); if (j.level) nota('Altar de nivel ' + j.level); return { ingredients: j.ingredients, incenses: j.incenses, result: j.effectConfig?.result || j.result }; },
    'extradisks:upgrade_recipe': (j) => ({ base_disk: j.base_disk, storage_part: j.storage_part, result: j.result }),
    'treetap:tap_extract': (j) => ({ inputs: [j.log, j.harvest_item], result: j.result, processing_time: j.processing_time, required_block_count: j.required_block_count }),
    'forbidden_arcanus:clibano_combustion': (j) => { if (j.fire_type) nota('Fuego: ' + humanizar(sinNs(j.fire_type))); if (j.enhancer) nota('Potenciador: ' + humanizar(sinNs(j.enhancer))); if (j.residue) nota(`Residuo: ${humanizar(sinNs(j.residue.type))} (${porcentaje(j.residue.chance)})`); return { ingredients: esLista(j.ingredients) || j.ingredients?.item || j.ingredients?.tag || j.ingredients?.type ? j.ingredients : Object.values(j.ingredients || {}), result: j.result, cooking_time: j.cooking_time, experience: j.experience }; },
    'iceandfire:dragonforge': (j) => { nota('Dragón: ' + { fire: 'fuego', ice: 'hielo', lightning: 'rayo' }[j.dragonType]); return { input: j.input, blood: j.blood, result: j.result, cookTime: j.cookTime }; },
    'actuallyadditions:coffee_ingredient': (j) => { for (const e of j.effects || []) nota(`${t('effect.' + e.effect.replace(':', '.')) || humanizar(e.effect)} ${romano((e.amplifier || 0) + 1)} (+${e.duration} s)`); return { ingredient: j.ingredient }; },
    'evilcraft:environmental_accumulator': (j) => { nota(`Tiempo: ${humanizar(String(j.input_weather).toLowerCase())} → ${humanizar(String(j.output_weather).toLowerCase())}`); return { input_item: j.input_item, output_item: j.output_item, duration: j.duration }; },
    'supplementaries:add_charges': (j) => ({ ingredients: [j.ingredient, j.charge], result: j.ingredient, charges_per_item: j.charges_per_item }),
    'immersiveengineering:generator_fuel': (j) => ({ inputs: [{ fluid: '#' + j.fluidTag, amount: 1000 }], burnTime: j.burnTime }),
    'sushigocrafting:cutting_board': (j) => ({ input: j.input, result: { id: 'sushigocrafting:' + ({ salmon: 'salmon_fillet', tuna: 'tuna_fillet', crab: 'imitation_crab', wasabi: 'wasabi_paste' }[j.ingredient] || j.ingredient + '_slices') } }),
    'reliquary:alkahestry_crafting': (j) => ({ ingredients: [{ item: 'reliquary:alkahestry_tome' }, j.ingredient], result: { ...j.ingredient, count: j.result_count }, _: nota(j.charge + ' cargas') }),
    'minecolonies:composting': (j) => ({ ingredient: { ingredient: j.input, count: 64 / j.strength }, result: { id: 'minecolonies:compost', count: 6 } }),
    'pylons:harvesting': (j) => ({ input: { item: PLANTAS[j.block]?.[0] || j.block }, output: j.output }),
    'bibliocraft:printing_table_binding_typewriter_pages': (j) => ({ inputs: [{ item: 'bibliocraft:typewriter_page' }, j.ingredient], result: { id: 'minecraft:written_book' }, duration: j.duration }),
    'computercraft:printout': (j) => ({ ingredients: [...(j.ingredients || []), ...Array(j.min_printouts || 1).fill(j.printout)], result: j.result }),
    'xycraft_machines:solidifier': (j) => ({ input: j.rule?.block, result: j.result }),
  };
  AJUSTES['industrialforegoing:laser_drill_fluid'] = AJUSTES['industrialforegoing:laser_drill_ore'];
  AJUSTES['apothic_enchanting:keep_nbt_infusion'] = AJUSTES['apotheosis:potion_charm_infusion'] = AJUSTES['apothic_enchanting:infusion'];

  // Tipos que no enseñan nada: cambian un dato del objeto, copian libros, limpian ajustes…
  const SOBRAN = /crafting_special|_clear$|:clear_|config_wipe|placement_(conversion|ban)|heat_properties|scry_ritual|everythingcopper:|silentgear:(smithing|salvaging\/(gear|compound)|quick|swap|mod_kit|fill)|securitycraft:|smithing_trim|locate_structure|fuel_quality|_category$|void_miner_program|cloning|duplicat(e|ion_recipe)$|cardclear|clear_colour|:colour$|dye(ing)?_?(bottle)?$|_coloring$|armor_coloring|recolour|bin_(extract|insert)|sentient_downgrade|seal_sticky|copy_sticky|label_gun|disk_reset|module_reset|wrench_reset|copy_clear|windmill_biome|revolver|shader_bag|powerpack|earmuffs|facade|repair(item|_recipe)?$|malice|supremacy|unnaming|withdrawal|socket|weathered_map|antique_book|item_lore|present|blackboard|flag_from|confetti|soap_clearing|bee_nbt_changer|gene_|set_horn|lumen_(generation|crystallization)|framed_recipe|apply_camo|camo_crafting|barrel_material|flat_top|rotate_shape|tag_filter|memory_programmer_cat/;

  const PAPEL = new Map([...ENTRADAS.map((k) => [k, 0]), ...FIJAS.map((k) => [k, 1]), ...SALIDAS.map((k) => [k, 2])]);

  function clavesDe(j) {
    const salida = { entradas: [], salidas: [] };
    for (const k in j) {
      const papel = PAPEL.get(k);
      if (papel === undefined || j[k] == null) continue;
      if (typeof j[k] === 'number' || typeof j[k] === 'boolean') continue;
      const c = { salida: papel === 2, alternativas: UNO.has(k) };
      if (NO_FLUIDO.test(k)) c.fluido = false; else if (ES_FLUIDO.test(k)) c.fluido = true;
      let v = j[k];
      if (k === 'secondary_output' && j.secondary_chance !== undefined && v && typeof v === 'object') v = { ...v, chance: j.secondary_chance };
      const abejas = [].concat(v).filter((x) => x?._abeja);
      const l = abejas.length ? [].concat(v).flatMap((x) => (x?._abeja ? huecos([].concat(x._abeja), { ...c, abeja: true, alternativas: true }) : huecos(x, { ...c, alternativas: true }))) : huecos(v, c);
      if (papel === 1) l.forEach((h) => { if (h) h.c = 1; });
      (papel === 2 ? salida.salidas : salida.entradas).push(...l);
    }
    return salida;
  }

  /** Junta los huecos iguales: ocho pedestales con lo mismo son un hueco de 8. `v` recuerda en qué sitios iba y cuánto en cada uno. */
  function juntar(l) {
    const vistos = new Map(), r = [];
    while (l.length && !l.at(-1)) l.pop();
    const salteados = l.includes(null);  // con casillas vacías en medio, cada hueco tiene que decir la suya
    l.forEach((h, sitio) => {
      if (!h) return;
      if (salteados) h.v = [[sitio, h.n]];
      const k = JSON.stringify([h.o, h.t, h.f, h.p, h.c]), ya = vistos.get(k);
      if (!ya) { vistos.set(k, { h, sitio }); r.push(h); return; }
      (ya.h.v ??= [[ya.sitio, ya.h.n]]).push([sitio, h.n]);
      if (!h.c) ya.h.n = Math.round((ya.h.n + h.n) * 1000) / 1000;
    });
    return r;
  }

  function traducir(id, original, estado) {
    let j = original;
    const tipo = j.type;
    if (SOBRAN.test(tipo) && !j.pattern && !(j.result && j.ingredients?.length > 1)) { contar(cuenta.tiradas, tipo); return null; }
    ctx = { notas: new Set(), ns: id.split(':')[0] };
    for (const k of ['recipe', 'baseRecipe']) if (j[k]?.type) j = { ...j[k], type: tipo };
    const ajuste = AJUSTES[tipo];
    if (ajuste) { j = ajuste(j); if (!j) return null; }
    if (j.shapedPattern) {
      // Forma fija más ingredientes sueltos, que van en cualquier casilla libre
      const pattern = j.shapedPattern.map((s) => (s.length === 1 ? ` ${s} ` : s.padEnd(3))), key = { ...j.shapedKey };
      [].concat(j.shapelessExtraIngredients || []).forEach((x, i) => { const y = pattern.findIndex((s) => s.includes(' ')); key[i] = x; if (y < 0) pattern.push(i + '  '); else pattern[y] = pattern[y].replace(' ', i); });
      if (j.maxAllowedPotions) nota(`Se le añaden hasta ${j.maxAllowedPotions} pociones`);
      j = { ...j, pattern, key, result: j.result || 'the_bumblezone:potion_candle' };
    }
    if (j.pattern && !esLista(j.pattern) && j.pattern.key) j = { ...j, key: j.pattern.key, pattern: j.pattern.pattern };

    // Rejilla
    let ancho = 0, alto = 0, rejilla = [];
    if (esLista(j.pattern) && j.key) {
      const filas = j.pattern.map(String);
      ancho = Math.max(...filas.map((s) => s.length)); alto = filas.length;
      const hechos = {};
      for (const s of filas) for (let x = 0; x < ancho; x++) {
        const c = s[x];
        if (!c || c === ' ' || !(c in j.key)) { rejilla.push(null); continue; }
        if (!(c in hechos)) {
          const habia = ctx.notas.size, v = j.key[c];
          hechos[c] = huecos(v, { alternativas: true })[0] || null;
          const id = v?.item || v?.id || (typeof v === 'string' ? v : '');
          if (!hechos[c] && v && ctx.notas.size === habia && !/^(?:minecraft:)?air$/.test(id)) nota(SIN_IDENTIFICAR + humanizar(sinNs(v.type || id || c)));
        }
        rejilla.push(hechos[c]);
      }
    }
    if (ORDEN[tipo]) j = { ...Object.fromEntries(ORDEN[tipo].map((k) => [k, j[k]])), ...j };
    const { entradas, salidas } = clavesDe(j);
    const sueltas = ancho ? [...rejilla, ...juntar(entradas)] : /^minecraft:crafting_shapeless$/.test(tipo) || (/shapeless/.test(tipo) && entradas.length <= 9) ? entradas : juntar(entradas);
    const fuera = juntar(salidas).filter((h) => h.o.length || h.f);
    // Una etiqueta vacía es un material de un mod que no está: en el juego esa receta no se puede hacer
    if (sueltas.some((h) => h && !h.o.length && !h.f)) { contar(cuenta.tiradas, tipo); return null; }
    // Los ingredientes que van fuera de la rejilla (altares con pedestales) ocupan filas nuevas debajo
    if (ancho && sueltas.length > ancho * alto) { alto = Math.ceil(sueltas.length / ancho); while (sueltas.length < ancho * alto) sueltas.push(null); }

    for (const k in j) {
      const v = typeof j[k] === 'object' && j[k] && 'raw:int' in j[k] ? j[k]['raw:int'] : j[k];
      if (typeof v !== 'number') continue;
      if (TICKS.has(k)) { if (v > 0) nota((/burn/i.test(k) ? 'Arde ' : '') + tiempo(v)); } else if (k === 'temperature') nota(cifra(v) + ' K');
      else if (NOTAS[k] && v !== 0) nota(NOTAS[k](v));
    }
    if (j.temperature?.min) nota('Desde ' + cifra(j.temperature.min - 273) + ' °C');
    if (j.temperature?.max) nota('Hasta ' + cifra(j.temperature.max - 273) + ' °C');
    if (j.heat_requirement) nota({ heated: 'Necesita Blaze Burner encendido', superheated: 'Necesita Blaze Burner sobrecalentado' }[j.heat_requirement] || 'Calor: ' + j.heat_requirement);
    if (j.per_tick_usage) nota('El químico se gasta en cada tick');
    if (typeof j.enchantment === 'string' && !ajuste) nota('Encantamiento: ' + encantamiento(j.enchantment, j.level));
    if (j.circumstance?.type === 'explosion') nota('Con una explosión'); else if (j.circumstance?.type === 'fluid' || (tipo === 'ae2:transform' && !j.circumstance)) { const en = sinNs(j.circumstance?.tag || 'water'); nota('Tirándolo ' + ({ water: 'al agua', lava: 'a la lava' }[en] || 'a: ' + humanizar(en))); }

    const hay = (l) => l.some((h) => h && (h.o.length || h.f));
    // Lo que fabrica es de un mod que no está: el juego tampoco carga esa receta
    if (!hay(fuera) && ctx.falta) { contar(cuenta.tiradas, tipo); return null; }
    if (!hay(fuera)) contar(cuenta.sinSalida, tipo);
    if (!hay(fuera) && !hay(sueltas)) { contar(cuenta.tiradas, tipo); return null; }
    if (!hay(fuera) && !ctx.notas.size) { contar(cuenta.tiradas, tipo); return null; }
    // Recetas que devuelven el mismo objeto que entra (vaciar, limpiar): no enseñan a hacer nada
    if (!ancho && !ajuste && sueltas.length === 1 && fuera.length === 1 && sueltas[0].o.length === 1 && sueltas[0].o[0] === fuera[0].o[0] && sueltas[0].n >= fuera[0].n && !ctx.notas.size) { contar(cuenta.tiradas, tipo); return null; }

    for (const h of [...sueltas, ...fuera]) if (h?.o.length === MAX) { const n = new Set(citados(h)).size; if (n > MAX) h.m = n; }
    let { titulo, maquina } = maquinaDe(tipo, ancho > 0);
    if (ctx.maquina && objetos.has(ctx.maquina)) { maquina = ctx.maquina; if (titulo !== 'Hephaestus Forge') titulo = nombrar(maquina); }
    return { id, tipo, titulo, maquina, ancho, alto, entradas: sueltas, salidas: fuera, notas: [...ctx.notas], estado: estado || '', completa: hay(fuera) && hay(sueltas) };
  }

  const citados = (h) => listas.get(h) || h.o;
  return { traducir, citados, cuenta, fallos, describir, huevo, nombreAbeja, nombreEntidad };
}
