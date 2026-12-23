// Modelos de GeckoLib (`*.geo.json`, formato de Bedrock) y qué modelo y textura usa cada objeto.
import { partir } from './recursos.mjs';
import { Matriz } from './cajas.mjs';

const RAD = Math.PI / 180;

/** Caras de un modelo de Bedrock ya colocadas en el bloque. `sin`: expresión con los huesos que no se dibujan. */
export function carasGeo(json, tex, { sin = null, base = new Matriz().mover(0.5, 0.51, 0.5) } = {}) {
  const g = json?.['minecraft:geometry']?.[0];
  if (!g || !tex) return [];
  const W = g.description?.texture_width || tex.w, H = g.description?.texture_height || tex.h;
  const huesos = new Map((g.bones ?? []).map((b) => [b.name, b])), hechas = new Map(), caras = [];
  const girada = (M, pivot = [0, 0, 0], r = [0, 0, 0]) => M.pieza(-pivot[0], pivot[1], pivot[2], -r[0] * RAD, -r[1] * RAD, r[2] * RAD).mover(pivot[0] / 16, -pivot[1] / 16, -pivot[2] / 16);
  const matriz = (b) => {
    if (!hechas.has(b.name)) {
      hechas.set(b.name, base);
      hechas.set(b.name, girada(huesos.has(b.parent) ? matriz(huesos.get(b.parent)) : base, b.pivot, b.rotation));
    }
    return hechas.get(b.name);
  };
  const oculto = (b) => sin && (sin.test(b.name) || (huesos.has(b.parent) && b.parent !== b.name && oculto(huesos.get(b.parent))));
  for (const b of g.bones ?? []) {
    if (b.neverRender || oculto(b)) continue;
    for (const c of b.cubes ?? []) {
      const M = c.rotation ? girada(matriz(b), c.pivot ?? b.pivot, c.rotation) : matriz(b);
      const f = c.inflate ?? b.inflate ?? 0, [w, h, d] = c.size ?? [0, 0, 0], o = c.origin ?? [0, 0, 0];
      const x0 = -(o[0] + w) - f, x1 = -o[0] + f, y0 = o[1] - f, y1 = o[1] + h + f, z0 = o[2] - f, z1 = o[2] + d + f;
      const p = (x, y, z) => M.punto(x / 16, y / 16, z / 16);
      // Orden de las esquinas: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda vistas desde fuera (girado)
      const lados = {
        west: [p(x0, y1, z1), p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1)], east: [p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), p(x1, y0, z0)],
        north: [p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0), p(x0, y0, z0)], south: [p(x1, y1, z1), p(x0, y1, z1), p(x0, y0, z1), p(x1, y0, z1)],
        up: [p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], down: [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)],
      };
      const espejo = c.mirror ?? b.mirror ?? false;
      let zonas;
      if (Array.isArray(c.uv)) {
        const [u, v] = c.uv, a = Math.floor(w), k = Math.floor(h), q = Math.floor(d);
        zonas = { west: [u + q + a, v + q, q, k], east: [u, v + q, q, k], north: [u + q, v + q, a, k], south: [u + q + a + q, v + q, a, k], up: [u + q, v, a, q], down: [u + q + a, v + q, a, -q] };
        if (espejo) [zonas.west, zonas.east] = [zonas.east, zonas.west];
      } else {
        zonas = {};
        for (const k in c.uv ?? {}) if (c.uv[k]?.uv) zonas[k] = [...c.uv[k].uv, ...(c.uv[k].uv_size ?? [w, h])];
      }
      for (const k in zonas) {
        const [u, v, a, b2] = zonas[k];
        if (!a || !b2) continue;
        const ua = (espejo ? u : u + a) / W, ub = (espejo ? u + a : u) / W, va = v / H, vb = (v + b2) / H;
        caras.push({ p: Float64Array.from(lados[k].flat()), uv: [ua, va, ub, va, ub, vb, ua, vb], tex, indice: -1, doble: true });
      }
    }
  }
  return caras;
}

// [objeto, modelo, textura, huesos ocultos]; `$1` es lo capturado en el objeto
const TABLA = {
  ars_nouveau: [
    [/^(?:novice|apprentice|archmage)_spell_book$/, 'spellbook_closed', 'item/spellbook_purple'], [/^creative_spell_book$/, 'spellbook_closed', 'item/spellbook_red'],
    [/^relay$/, 'source_relay', 'block/source_relay'], [/^relay_(\w+)$/, 'source_$1', 'block/source_$1'], [/^timer_spell_turret$/, 'spell_turret_timer', 'block/spell_turret_timer'],
    [/^rotating_spell_turret$/, 'spell_turret', 'block/spell_turret'], [/^enchanters_fishing_rod$/, 'enchanters_rod', 'item/enchanters_rod_stowed'],
    [/^enchanters_shield$/, 'shield', 'item/enchanters_shield'], [/^enchanters_sword$/, 'sword', 'item/enchanters_sword'], [/^spell_bow$/, 'spellbow', 'item/spellbow'],
    [/^scryers_oculus$/, 'scryers_eye', 'block/scryers_eye_idle'], [/^rune$/, 'rune', 'block/runes/rune'], [/^starbuncle_shades$/, 'carbuncle_shades', 'item/starbuncle_shades'],
    [/^wixie_hat$/, 'witch_hat', 'item/witch_hat'], [/^storage_lectern$/, 'book_wyrm_lectern', 'block/book_wyrm_lectern'], [/^repository_controller$/, 'repository', 'block/repository'],
    [/^whirlisprig_flower$/, 'whirlisprig_blossom', 'block/whirlisprig_blossom'],
  ],
  ars_elemental: [[/^(\w+)_relay$/, 'ars_nouveau:source_relay', 'block/$1_relay'], [/^(\w+)_turret$/, 'spell_turret', 'ars_nouveau:block/$1_turret'], [/^advanced_prism$/, 'ars_nouveau:advanced_prism', 'block/arc_prism']],
  ars_technica: [[/^transmutation_turret$/, 'ars_nouveau:spell_turret', 'block/transmutation_turret']],
  allthearcanistgear: [[/^(\w+)_spell_book$/, 'ars_nouveau:spellbook_closed', 'item/$1_spell_book']],
  not_enough_glyphs: [[/^spell_binder$/, 'spell_binder_closed', 'item/spell_binder_purple']],
  theurgy: [[/^incubator_(\w+)_vessel$/, 'incubator_vessel', 'block/incubator_vessel_$1']],
  starbunclemania: [[/^star_wand$/, 'ars_nouveau:wand', 'ars_nouveau:item/wand'], [/^star_sword$/, 'ars_nouveau:sword', 'ars_nouveau:item/enchanters_sword'], [/^(fluid_sourcelink|source_condenser)$/, 'ars_nouveau:$1', 'block/$1'], [/^star_balloon$/, 'ars_nouveau:star_balloon', 'entity/star_balloon']],
  ars_additions: [[/^enchanting_wixie_cauldron$/, 'none', 'none']],
};

export function crearGecko(I) {
  const { M, R } = I;
  let indice = null;
  /** Ruta de un modelo por su nombre, esté en la carpeta que esté. */
  const modelo = (ns, nombre) => {
    if (!indice) {
      indice = new Map();
      for (const m of R.buscar(/^assets\/([^/]+)\/(?:geo|geckolib\/models|geckolib)\/(.*)\.json$/)) indice.set(`${m[1]}:${m[2].replace(/\.geo$/, '').split('/').at(-1)}`, m[0]);
    }
    const r = indice.get(`${ns}:${nombre}`);
    return r && R.leerJson(r);
  };

  /** Geometría de un objeto de GeckoLib o null si no lo es. */
  return (id, g) => {
    const [ns, ruta] = partir(id), n = ruta.split('/').at(-1);
    let geo = null, tex = null, sin = /^(?:hidden|locator)/;
    const regla = TABLA[ns]?.find(([re]) => re.test(n));
    if (regla) {
      const metal = { mercury: 'iron', salt: 'bronze', sulfur: 'gold' };
      const [re, a, b, quitar] = regla, [na, ra] = partir(n.replace(re, a), ns), [nb, rb] = partir(n.replace(re, (t, x) => b.replace('$1', ns === 'theurgy' ? metal[x] ?? x : x)), ns);
      geo = modelo(na, ra); tex = M.textura(`${nb}:${rb}`) ?? M.textura(`ars_nouveau:${rb}`); sin = quitar ?? sin;
    } else {
      geo = modelo(ns, n);
      if (geo) for (const c of ['block/', 'item/', 'entity/', 'block/models/', 'item/models/', '']) if ((tex = M.textura(`${ns}:${c}${n}`))) break;
    }
    if (!geo || !tex) return null;
    const caras = carasGeo(geo, tex, { sin });
    return caras.length ? { caras, capas: [], display: g?.display ?? {}, luz: g?.luz ?? null, fiel: true } : null;
  };
}
