// De dónde sale cada objeto cuando no basta con una receta: bichos, cofres, bloques que se pican, menas y sus
// alturas, pesca, trueques y misiones. Todo sale de los botines y del generador de mundo del ATM10 instalado.
import { readFileSync } from 'node:fs';
import { cifra, humanizar, leerJson } from './comun.mjs';

const COLORES = / (White|Orange|Magenta|Light Blue|Yellow|Lime|Pink|Gray|Light Gray|Cyan|Purple|Blue|Brown|Green|Red|Black)(?= (Suspicious|Reward))/;
const MAX = 5;  // de cada clase se enseñan los mejores sitios; el resto se cuenta
const DIMENSIONES = {
  minecraft: 'Overworld', twilightforest: 'Twilight Forest', aether: 'The Aether', undergarden: 'The Undergarden', deeperdarker: 'The Otherside',
  eternal_starlight: 'Eternal Starlight', the_bumblezone: 'The Bumblezone', ad_astra: 'los planetas de Ad Astra', biomeswevegone: 'Overworld', regions_unexplored: 'Overworld', compactmachines: 'Compact Machine',
};
const FONDO = { Overworld: [-64, 320], Nether: [0, 128], End: [0, 256] };
const lista = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const conMod = (id) => (typeof id === 'string' ? (id.includes(':') ? id : 'minecraft:' + id) : '');
const enumerar = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1));
export const pct = (p) => (p >= 0.995 ? 'siempre' : p >= 0.1 ? Math.round(p * 100) + ' %' : p >= 0.001 ? cifra(Math.round(p * 1000) / 10) + ' %' : 'menos del 0,1 %');

/** Número de un botín: fijo, entre dos o al azar. Devuelve [mínimo, máximo]. */
function rango(n) {
  if (typeof n === 'number') return [n, n];
  if (!n || typeof n !== 'object') return [1, 1];
  if (n.value != null) return rango(n.value);
  if (n.n != null) return [0, rango(n.n)[1]];
  if (n.min != null || n.max != null) return [rango(n.min ?? 0)[0], rango(n.max ?? n.min)[1]];
  return [1, 1];
}

/** `hechos`: objetos que salen de alguna receta. `mods`: los de la tabla mod. `propios`: textos escritos a mano. */
export function leerOrigenes(m, { hechos, mods, misiones, propios = {} }) {
  const { f, objetos, nombrar, miembros, unificar } = m;
  const fuente = (carpeta) => [...f.botines].filter(([k]) => k.startsWith(carpeta + '|')).map(([k, v]) => [k.slice(carpeta.length + 1), v]);
  const tablas = new Map(fuente('loot_table').map(([id, t]) => [id, leerJson(t)]).filter(([, j]) => j));
  const nombreMod = (ns) => (ns === 'minecraft' ? '' : (mods.get(ns)?.nombre || humanizar(ns)).replace(/ [\d.]+$/, ''));
  const entidad = (id) => f.lang['entity.' + id.replace(':', '.').replace(/\//g, '.')] || humanizar(id.split(':')[1]);

  // ───────────────────────── Etiquetas de biomas y de criaturas ─────────────────────────
  function etiquetas(carpeta) {
    const crudas = new Map(fuente(carpeta).map(([id, textos]) => {
      let l = [];
      for (const j of textos.map(leerJson)) if (j) { if (j.replace) l = []; l.push(...(j.values || []).map((v) => (typeof v === 'string' ? v : v.id))); }
      return [id, l];
    }));
    const listas = new Map();
    const abrir = (id) => {
      if (listas.has(id)) return listas.get(id);
      const s = new Set();
      listas.set(id, s);
      for (const v of crudas.get(id) || []) if (v[0] === '#') for (const x of abrir(v.slice(1))) s.add(x); else s.add(conMod(v));
      return s;
    };
    return abrir;
  }
  const biomas = etiquetas('tags/worldgen/biome'), criaturas = etiquetas('tags/entity_type');

  // ───────────────────────── Botines ─────────────────────────
  /** Lo que limita un botín, en palabras. Lo que no se reconoce no se cuenta: mejor callar que equivocarse. */
  function condiciones(l) {
    let p = 1;
    const notas = new Set();
    for (const c of lista(l)) {
      const t = String(c.condition || '').replace(/^.*:/, '');
      if (t === 'random_chance') p *= rango(c.chance)[1];
      else if (t === 'random_chance_with_enchanted_bonus' || t === 'random_chance_with_looting') p *= rango(c.unenchanted_chance ?? c.chance ?? 1)[1];
      else if (t === 'killed_by_player') notas.add('si lo matas tú');
      else if (t === 'all_of') { const r = condiciones(c.terms); p *= r.p; for (const n of r.notas) notas.add(n); }
      else if (t === 'match_tool') {
        const s = JSON.stringify(c.predicate || {}), que = lista(c.predicate?.items)[0];
        if (/silk_touch/.test(s)) notas.add('con Silk Touch');
        else if (typeof que === 'string') notas.add('con ' + (/shear/.test(que) ? 'Shears' : que[0] === '#' ? humanizar(que.replace(/^.*[/:]/, '')) : nombrar(que)));
      } else if (t === 'block_state_property' && c.properties && Object.keys(c.properties).some((k) => k === 'age')) notas.add('cuando ha crecido');
    }
    return { p: Math.min(1, p), notas };
  }
  /** Suma a `res` un objeto con su probabilidad y cantidad; si ya estaba, junta las dos ocasiones. */
  function sumar(res, id, p, [a, b], notas) {
    if (!(p > 0)) return;
    const x = res.get(id);
    if (!x) { res.set(id, { p, a, b, notas: new Set(notas) }); return; }
    x.p = 1 - (1 - x.p) * (1 - p); x.a = Math.min(x.a, a); x.b = Math.max(x.b, b);
    for (const n of x.notas) if (!notas.has(n)) x.notas.delete(n);
  }
  const citadas = new Set(), calculadas = new Map();
  function salidasDe(id) {
    if (calculadas.has(id)) return calculadas.get(id);
    calculadas.set(id, new Map());  // corta los ciclos
    const r = salidas(tablas.get(id));
    calculadas.set(id, r);
    return r;
  }
  function salidas(tabla) {
    const res = new Map();
    for (const pool of tabla?.pools || []) {
      const [r1, r2] = rango(pool.rolls ?? 1), tiradas = Math.max(0, (r1 + r2) / 2), deGrupo = condiciones(pool.conditions);
      const una = new Map();
      const total = (l) => l.reduce((n, e) => n + (e.weight ?? 1), 0);
      const recorre = (e, parte, notas, cuenta) => {
        const c = condiciones(e.conditions), n2 = new Set([...notas, ...c.notas]), p = parte * c.p, tipo = String(e.type || '').replace(/^.*:/, '');
        let q = cuenta, da = 1;
        for (const fn of [...lista(e.functions), ...lista(pool.functions), ...lista(tabla.functions)]) if (/set_count$/.test(fn.function || '')) {
          q = rango(fn.count);
          if (q[0] <= 0 && q[1] >= 1) { da = (Math.floor(q[1])) / (Math.floor(q[1]) - Math.ceil(q[0]) + 1); q = [1, q[1]]; } else if (q[1] <= 0) da = 0;
          q = [Math.max(1, Math.round(q[0])), Math.max(1, Math.round(q[1]))];
        }
        if (e.children) { for (const h of e.children) recorre(h, p, n2, q); return; }
        if (tipo === 'item') sumar(una, conMod(e.name), p * da, q, n2);
        else if (tipo === 'tag') for (const x of miembros('item', conMod(e.name))) sumar(una, x, p * da / (e.expand ? Math.max(1, miembros('item', conMod(e.name)).length) : 1), q, n2);
        else if (tipo === 'loot_table') {
          const de = e.value ?? e.name, dentro = typeof de === 'object' ? salidas(de) : (citadas.add(conMod(de)), salidasDe(conMod(de)));
          for (const [x, y] of dentro) sumar(una, x, p * y.p, [y.a, y.b], new Set([...n2, ...y.notas]));
        }
      };
      const entradas = pool.entries || [], peso = total(entradas) || 1;
      for (const e of entradas) recorre(e, (e.weight ?? 1) / peso, new Set(deGrupo.notas), [1, 1]);
      for (const [x, y] of una) sumar(res, x, deGrupo.p * (1 - (1 - Math.min(1, y.p)) ** tiradas), [y.a, y.b], y.notas);
    }
    return res;
  }

  const porObjeto = new Map();  // objeto → [{t, de, ...}]
  const anotar = (id, o) => {
    if (id === 'minecraft:air' || !objetos.has(id)) return;
    const l = porObjeto.get(id);
    if (!l) { porObjeto.set(id, [o]); return; }
    const ya = l.find((x) => x.t === o.t && x.de === o.de);
    if (!ya) l.push(o); else if ((o.p ?? 0) > (ya.p ?? 0)) Object.assign(ya, o);
  };
  const VAGO = /^(common|uncommon|rare|treasure|chest|chests|loot|barrel|barrels|main|secret|food|generic|template|default|normal|supply|junk|hall|room|library|kitchen|storage|end|start|boss|middle|top|bottom|small|large|big|low|high|tier_?\d|\d+)$/;
  function nombreCofre(id) {
    const [ns, ruta] = id.split(':'), p = ruta.split('/').filter((x) => !/^(chests?|structures?|loot|barrels?|pots|archaeology|archeology|spawners)$/.test(x));
    const n = VAGO.test(p.at(-1) || '') ? p.slice(-2) : p.slice(-1), m2 = nombreMod(ns);
    return humanizar((n.length ? n : [ruta]).join(' ')) + (m2 ? ` (${m2})` : '');
  }
  /** Qué clase de sitio es una tabla. Vacío si no se sabe decir en claro. */
  function sitio(id) {
    const [ns, ruta] = id.split(':');
    if (ruta.startsWith('blocks/')) { const b = ns + ':' + ruta.slice(7); return { t: 'picar', de: b }; }
    if (/^(entities|bosses)\//.test(ruta)) {
      const p = ruta.split('/');
      if (/_common$/.test(p.at(-1))) return null;
      const cual = [p.at(-1), p[1]].find((x) => f.lang[`entity.${ns}.${x}`]);
      return cual || !/loot/.test(ruta) ? { t: 'bicho', de: ns + ':' + (cual || p.at(-1)) } : { t: 'cofre', de: nombreCofre(id) };
    }
    if (/^arch(a?e)ology\//.test(ruta)) return { t: 'cepillar', de: nombreCofre(id) };
    if (/^gameplay\/fishing/.test(ruta) || (/fish/.test(ruta) && ns === 'the_bumblezone')) return { t: 'pesca', de: '' };
    if (/^gameplay\/piglin_barter/.test(ruta)) return { t: 'trueque', de: '' };
    if (/^gameplay\/hero_of_the_village/.test(ruta)) return { t: 'regalo', de: humanizar(ruta.split('/').pop().replace(/_gift$/, '')) };
    if (/^gameplay\/sniffer_digging/.test(ruta)) return { t: 'sniffer', de: '' };
    if (/^gameplay\/cat_morning_gift/.test(ruta)) return { t: 'gato', de: '' };
    if (/^gameplay\//.test(ruta)) return null;
    if (/^shearing\//.test(ruta)) return { t: 'esquilar', de: ns + ':' + ruta.split('/')[1] };
    if (/inject|equipment|selector|advancement|stripping|dispel|^items\/|gift|reward_pool/.test(ruta)) return null;
    if (/^(chests?|structures?|pots|spawners|dispensers)\//.test(ruta) || /chest|treasure|loot|barrel/.test(ruta) || /^(formations|structory|dungeon|explorify|towns|philip)/.test(ns)) return { t: 'cofre', de: nombreCofre(id) };
    return null;
  }
  for (const id of tablas.keys()) salidasDe(id);
  const reparte = (donde, res, extra = 1, notas = []) => { for (const [x, y] of res) if (!(donde.t === 'picar' && donde.de === x)) anotar(x, { ...donde, p: y.p * extra, a: y.a, b: y.b, notas: [...new Set([...y.notas, ...notas])] }); };
  for (const id of tablas.keys()) { if (citadas.has(id) && !/:(blocks|entities|chests?|bosses)\//.test(id)) continue; const s = sitio(id); if (s) reparte(s, salidasDe(id)); }

  // Lo que otros mods añaden a botines ajenos
  for (const [, texto] of fuente('loot_modifiers')) {
    const j = leerJson(texto);
    if (!j?.type || j.replace === true && !j.lootTable) continue;
    const donde = [], notas = new Set();
    let p = typeof j.chance === 'number' ? j.chance : typeof j.chanceToReplace === 'number' ? j.chanceToReplace : 1;
    const mira = (c) => {
      const t = String(c?.condition || '').replace(/^.*:/, '');
      if (t === 'loot_table_id') { const s = sitio(conMod(c.loot_table_id)); if (s) donde.push(s); }
      else if (t === 'entity_properties' && c.entity === 'this') for (const e of lista(c.predicate?.type)) for (const x of e[0] === '#' ? criaturas(e.slice(1)) : [e]) donde.push({ t: 'bicho', de: conMod(x) });
      else if (t === 'block_state_property' && c.block) donde.push({ t: 'picar', de: conMod(c.block) });
      else if (t === 'any_of' || t === 'all_of') lista(c.terms).forEach(mira);
      else { const r = condiciones([c]); p *= r.p; for (const n of r.notas) notas.add(n); }
    };
    lista(j.conditions).forEach(mira);
    for (const id of [...lista(j.loot_tables), ...(donde.length ? [] : lista(j.loot_table_to_inject_into))]) { const s = sitio(conMod(id)); if (s) donde.push(s); }
    if (!donde.length) continue;
    const res = new Map(), cantidad = [j.min ?? 1, j.max ?? (typeof j.count === 'number' ? j.count : 1)];
    const varios = lista(j.items);
    for (const x of [j.item, j.addition, j.gloves, j.added_item, j.slice, ...varios]) {
      const id = typeof x === 'string' ? x : x?.id || x?.item;
      if (typeof id === 'string' && id[0] !== '#') sumar(res, conMod(id), varios.length ? 1 / varios.length : 1, cantidad, new Set());
    }
    for (const x of [j.table, j.lootTable, j.loot_table, j.key]) if (typeof x === 'string') for (const [o, y] of salidasDe(conMod(x))) sumar(res, o, y.p, [y.a, y.b], y.notas);
    for (const s of donde) reparte(s, res, p, notas);
  }

  // ───────────────────────── Qué genera el mundo ─────────────────────────
  const deTodo = (dim) => (dim === 'Nether' ? 'minecraft:is_nether' : dim === 'End' ? 'minecraft:is_end' : 'minecraft:is_overworld');
  const [nether, end] = ['Nether', 'End'].map((d) => biomas(deTodo(d)));
  function dimension(bioma) {
    const [ns, ruta] = bioma.split(':');
    if (ns === 'allthemodium') return ruta === 'mining' ? 'Mining Dimension' : ruta === 'the_beyond' ? 'The Beyond' : 'The Other';
    if (ns === 'ad_astra') return { lunar: 'la Luna', martian: 'Marte', venus: 'Venus', infernal: 'Venus', mercury: 'Mercurio', glacio: 'Glacio' }[ruta.split('_')[0]] || 'los planetas de Ad Astra';
    return nether.has(bioma) ? 'Nether' : end.has(bioma) ? 'End' : DIMENSIONES[ns] || 'Overworld';
  }
  const puestos = new Map(fuente('worldgen/placed_feature').map(([id, t]) => [id, leerJson(t)]));
  const figuras = new Map(fuente('worldgen/configured_feature').map(([id, t]) => [id, leerJson(t)]));
  const bloquesDe = new Map();
  function bloques(id) {
    if (bloquesDe.has(id)) return bloquesDe.get(id);
    const s = new Set();
    bloquesDe.set(id, s);
    const anda = (x, k) => {
      if (typeof x === 'string') {
        if (k === 'Name' || k === 'block') s.add(conMod(x));
        else if (/feature|^default$|^0$|^\d+$/.test(k) && x.includes(':') && x !== id) { const otra = puestos.get(x)?.feature ?? (figuras.has(x) ? x : null); if (typeof otra === 'string') for (const b of bloques(otra)) s.add(b); else if (otra) anda(otra, ''); }
      } else if (x && typeof x === 'object') {
        if (x.ore_type?.type && /mekanism/.test(id)) for (const b of ['', 'deepslate_']) s.add(`mekanism:${b}${x.ore_type.type}_ore`);
        for (const q in x) if (!/^(target$|predicate|can_place_on|cannot_replace|invalid_blocks|replaceable|ignores)/.test(q)) anda(x[q], q);
      }
    };
    anda(figuras.get(id), '');
    return s;
  }
  const mundo = new Map();  // bloque → dimensión → {biomas, y}
  function plantar(idPuesto, biomasDe) {
    const p = typeof idPuesto === 'string' ? puestos.get(conMod(idPuesto)) : idPuesto;
    if (!p) return;
    const alto = lista(p.placement).find((x) => /(^|:)height_range$/.test(x.type || ''))?.height;
    const nivel = (n, [abajo, arriba]) => (n == null ? null : typeof n === 'number' ? n : n.absolute ?? (n.above_bottom != null ? abajo + n.above_bottom : n.below_top != null ? arriba - 1 - n.below_top : null));
    const sale = typeof p.feature === 'string' ? bloques(conMod(p.feature)) : (figuras.set('~' + idPuesto, p.feature), bloques('~' + idPuesto));
    const dims = new Map();
    for (const b of biomasDe) { const d = dimension(b); if (!dims.has(d)) dims.set(d, new Set()); dims.get(d).add(b); }
    for (const [d, bs] of dims) {
      const lim = FONDO[d] || [NaN, NaN], y = alto ? [nivel(alto.min_inclusive ?? alto.value, lim), nivel(alto.max_inclusive ?? alto.value, lim)] : null;
      const bien = y && y.every((n) => Number.isFinite(n)) ? [Math.max(y[0], lim[0] || -64), Math.min(y[1], (lim[1] || 321) - 1)] : null;
      for (const b of sale) {
        if (!mundo.has(b)) mundo.set(b, new Map());
        const x = mundo.get(b), z = x.get(d);
        if (!z) x.set(d, { biomas: new Set(bs), y: bien });
        else { for (const q of bs) z.biomas.add(q); if (bien && z.y) z.y = [Math.min(z.y[0], bien[0]), Math.max(z.y[1], bien[1])]; else z.y ??= bien; }
      }
    }
  }
  const todosBiomas = fuente('worldgen/biome').map(([id, t]) => [id, leerJson(t)]);
  const deBiomas = (b) => lista(b?.type ? (b.biomes ?? b.values ?? []) : b).flatMap((x) => (typeof x !== 'string' ? deBiomas(x) : x[0] === '#' ? [...biomas(x.slice(1))] : [conMod(x)]));
  for (const [id, j] of todosBiomas) for (const paso of j?.features || []) for (const x of lista(paso)) if (typeof x === 'string' && x[0] !== '#') plantar(x, [id]);
  for (const [, t] of fuente('neoforge/biome_modifier')) { const j = leerJson(t); if (/add_features/.test(j?.type || '')) { const b = deBiomas(j.biomes); if (b.length) for (const x of lista(j.features)) plantar(x, b); } }

  // Con qué se pica: manda la herramienta más exigente
  const PICOS = [['minecraft:needs_stone_tool', 'piedra'], ['minecraft:needs_iron_tool', 'hierro'], ['minecraft:needs_diamond_tool', 'diamante'], ['neoforge:needs_netherite_tool', 'netherita']];
  const picos = PICOS.map(([t, n]) => [new Set(miembros('block', t)), n]);
  const pico = (b) => picos.findLast(([s]) => s.has(b))?.[1];
  const nombreBioma = (b) => f.lang['biome.' + b.replace(':', '.')] || humanizar(b);
  /** «Overworld (Y -64 a 30) y Nether, con pico de hierro» */
  function lugar(b) {
    const w = mundo.get(b);
    if (!w) return '';
    // El Overworld se pone delante; los biomas solo se nombran si son pocos
    const partes = [...w].sort((x, y) => (x[0] !== 'Overworld') - (y[0] !== 'Overworld')).slice(0, 4).map(([d, { biomas: bs, y }]) => {
      const n = [...new Set([...bs].map(nombreBioma))], det = [y && `Y ${y[0]} a ${y[1]}`, n.length <= 3 && /^(Overworld|Nether|End|The Other)$/.test(d) && 'bioma ' + enumerar(n)].filter(Boolean);
      return d + (det.length ? ` (${det.join(', ')})` : '');
    });
    return enumerar(partes);
  }

  // ───────────────────────── Misiones que lo regalan ─────────────────────────
  const premios = new Map();
  for (const q of misiones) if (!q.invisible) for (const p of q.premios) if (p.o) { if (!premios.has(p.o)) premios.set(p.o, []); premios.get(p.o).push(q); }

  // ───────────────────────── Frases ─────────────────────────
  const PESO = { propio: 0, igual: 1, mundo: 2, bicho: 3, picar: 4, cofre: 5, cepillar: 6, trueque: 7, pesca: 8, esquilar: 9, sniffer: 10, regalo: 11, gato: 12, mision: 13, nota: 14 };
  const cant = (o) => (o.b > 1 ? (o.a === o.b ? `${o.a}` : `${o.a}-${o.b}`) + ' unidades' : '');
  function frase(o) {
    const extra = [o.p != null && pct(o.p), cant(o), ...(o.notas || [])].filter(Boolean).join(', ');
    switch (o.t) {
      case 'bicho': return { x: `Lo suelta ${entidad(o.de)}`, d: extra, e: o.de };
      case 'picar': { const l = lugar(o.de), k = pico(o.de); return { x: `Picando ${nombrar(o.de)}`, d: [extra, k && 'pico de ' + k + ' o mejor', l].filter(Boolean).join(' · '), o: o.de }; }
      case 'cofre': return { x: `En cofres: ${o.de}`, d: extra };
      case 'cepillar': return { x: `Cepillando con un Brush: ${o.de}`, d: extra, o: 'minecraft:brush' };
      case 'pesca': return { x: 'Pescando', d: extra, o: 'minecraft:fishing_rod' };
      case 'trueque': return { x: 'Trueque con Piglin: tírale Gold Ingot', d: extra, e: 'minecraft:piglin' };
      case 'regalo': return { x: `Regalo de aldeano tras ganar una invasión: ${o.de}`, d: extra };
      case 'sniffer': return { x: 'Lo desentierra un Sniffer', d: extra };
      case 'gato': return { x: 'Regalo de tu gato al despertar', d: extra };
      case 'esquilar': return { x: `Esquilando ${entidad(o.de)} con Shears`, d: extra, e: o.de };
      default: return o;
    }
  }
  const filas = [];
  for (const id of objetos) {
    const l = [], tiene = hechos.has(id);
    if (propios[id]) l.push({ t: 'propio', x: propios[id] });
    const otro = unificar.get(id);
    if (!tiene && otro && otro !== id && objetos.has(otro)) l.push({ t: 'igual', x: `Es lo mismo que ${nombrar(otro)}${nombrar(otro) === nombrar(id) ? ` de ${nombreMod(otro.split(':')[0]) || 'Minecraft'}` : ''}: en ATM10 se usa ese`, o: otro });
    const w = lugar(id);
    if (w) l.push({ t: 'mundo', x: `Está en el mundo: ${w}`, d: pico(id) ? `pico de ${pico(id)} o mejor` : '' });
    const suyos = porObjeto.get(id) || [], clases = Map.groupBy(suyos, (o) => o.t);
    for (const [t, g] of clases) {
      // Primero lo que está en el mundo o es de Minecraft: es más fácil dar con ello
      g.sort((a, b) => a.de.length - b.de.length);
      const valor = (o) => (o.p ?? 0) * (t === 'picar' && !mundo.has(o.de) ? 0.3 : 1) * (mundo.get(o.de)?.has('Overworld') ? 2 : 1) * (/^minecraft:/.test(o.de) || !/\)$/.test(o.de) ? 1.3 : 1);
      g.sort((a, b) => valor(b) - valor(a));
      const vistos = new Set();
      for (const o of g) {
        if (t === 'picar' && hechos.has(o.de) && !mundo.has(o.de) && !/_ore$/.test(o.de)) continue;  // un bloque que se fabrica no es de donde sale
        const x = { t, ...frase(o) };
        x.x = x.x.replace(COLORES, '').replace(/ Suspicious\b/, '');
        // La misma mena en piedra, pizarra, Nether o End cuenta una vez
        const cual = /_ore$/.test(o.de) ? o.de.replace(/(deepslate|nether|end|other|slate|stone|netherrack|end_stone)_/g, '') : x.x;
        if (vistos.has(cual)) continue;
        vistos.add(cual);
        if (vistos.size <= MAX) l.push(x);
      }
      if (vistos.size > MAX) l.at(-1).mas = vistos.size - MAX;
    }
    if (!tiene || l.length === 0) for (const q of (premios.get(id) || []).slice(0, 3)) l.push({ t: 'mision', x: `Premio de la misión «${q.titulo}»`, q: q.id, c: q.capitulo });
    if (!tiene && !l.length) {
      const n = nombrar(id);
      if (/spawn_egg/.test(id)) l.push({ t: 'nota', x: 'No se consigue jugando: los huevos generadores son del modo creativo' });
      else if (/(^|[:_/])creative([_/]|$)/.test(id)) l.push({ t: 'nota', x: 'Es del modo creativo: no se consigue jugando' });
      else if (/_bucket$/.test(id)) l.push({ t: 'nota', x: `Llena un Bucket con ${n.replace(/ Bucket$/, '')}: clic derecho en el líquido o en el tanque que lo tenga`, o: 'minecraft:bucket' });
    }
    if (!l.length) continue;
    // Picar algo que está en el mundo va antes que cualquier bicho
    const peso = (x) => (x.t === 'picar' && mundo.has(x.o) && x.d.startsWith('siempre') ? PESO.mundo : PESO[x.t]);
    l.sort((a, b) => peso(a) - peso(b));
    // Si se fabrica, el resumen solo interesa cuando hay otra manera segura de conseguirlo
    const claro = !tiene || l[0].t === 'propio' || peso(l[0]) === PESO.mundo || (l[0].t === 'bicho' && l[0].d.startsWith('siempre'));
    filas.push([id, claro ? l[0].x + (l[0].d && l[0].t !== 'propio' ? ` (${l[0].d})` : '') : '', JSON.stringify(l)]);
  }
  return filas;
}

/** Lo que solo sabe quien ha leído el mod: {objeto: texto} */
export const leerPropios = () => leerJson(readFileSync(new URL('./origenes.json', import.meta.url))) || {};
