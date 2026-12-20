// Fluidos y químicos: su textura quieta con el tinte que les pone cada mod.
import fs from 'node:fs';
import { partir } from './recursos.mjs';
import { hex, TINTES_LANA } from './tintes.mjs';

const TIPOS = /^(?:fluid_type|fluid|chemical|gas|infuse_type|pigment|slurry)\.([a-z0-9_-]+)\.([a-z0-9_/]+)$/;

/** Nombre limpio: sin «flowing», «still» ni «type». */
const limpiar = (r) => r.replace(/^(?:flowing|still)_/, '').replace(/_(?:fluid_type|flowing|still|source|flow|type)$/, '');

/** Ids de fluidos y químicos que aparecen en los mods. */
export function listaFluidos(R) {
  const ids = new Set(['minecraft:water', 'minecraft:lava', 'minecraft:milk']);
  for (const m of R.buscar(/^assets\/([^/]+)\/lang\/en_us\.json$/)) for (const k in R.leerJson(m[0]) ?? {}) {
    const q = TIPOS.exec(k);
    if (!q || /flowing|_flow$|^attribute/.test(q[2])) continue;
    ids.add(`${q[1]}:${q[2]}`);
    ids.add(`${q[1]}:${limpiar(q[2])}`);
  }
  // Los cubos dicen con su id real qué fluido llevan
  for (const m of R.buscar(/^assets\/([^/]+)\/models\/item\/.*bucket.*\.json$/)) {
    const f = R.leerJson(m[0])?.fluid;
    if (typeof f === 'string' && f !== 'minecraft:empty') ids.add(partir(f).join(':'));
  }
  // Y las texturas, para los que no tienen nombre propio
  for (const m of R.buscar(/^assets\/([^/]+)\/textures\/(?:block|fluid|liquid)s?\/(?:(?:fluid|liquid)s?\/)?([a-z0-9_]+)_still\.png$/)) if (!/^(?:molten|atm_molten|water|lava|thick_fluid|thin_fluid)$/.test(m[2]) || m[1] === 'minecraft') ids.add(`${m[1]}:${m[2]}`);
  return [...ids];
}

// Texturas comunes que cada mod tiñe por código
const COMUN = {
  mekanism: ['mekanism:liquid/liquid'], mekanismgenerators: ['mekanism:liquid/liquid'], mekmm: ['mekanism:liquid/liquid'],
  alltheores: ['alltheores:block/fluid/molten_metal'], productivemetalworks: ['productivemetalworks:block/fluid/molten_metal'], sgearmetalworks: ['productivemetalworks:block/fluid/molten_metal'],
  mysticalagradditions: ['mysticalagradditions:block/molten_still'], allthemodium: ['allthemodium:block/fluid/molten_metal', 'allthemodium:block/fluid/molten_still'],
  pneumaticcraft: ['pneumaticcraft:block/fluid/thick_fluid_still'], oritech: ['oritech:block/fluid/fluid_molten'],
};

export function crearFluidos(I) {
  const { M } = I;
  const { fluidos: colores, a_mano: { fluidos: aMano = {} } } = JSON.parse(fs.readFileSync(new URL('../colores.json', import.meta.url), 'utf8'));
  const deHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const vistos = new Map();

  /** Color de un metal o gema, por su lingote, gema o bloque. */
  function colorMaterial(ns, nombre) {
    const n = nombre.replace(/^(?:molten|liquid|clean|dirty|infused)_/, '').replace(/_slurry$/, '');
    for (const x of [ns, 'alltheores', 'minecraft', 'mekanism', 'immersiveengineering', 'allthemodium', 'productivemetalworks', 'silentgems', 'enderio', 'create']) for (const t of [`item/${n}_ingot`, `item/${n}`, `item/ingot_${n}`, `item/metal_${n}`, `item/${n}_gem`, `item/raw_${n}`, `item/ingots/${n}`, `block/${n}_block`, `block/${n}`, `block/${n}_top`]) {
      const c = M.textura(`${x}:${t}`);
      if (c) return I.colorMedio(c);
    }
    return null;
  }

  /** Color del líquido en el dibujo del cubo: lo que no es del cubo vacío. */
  function colorCubo(ns, nombre) {
    const c = M.textura(`${ns}:item/${nombre}_bucket`), v = M.textura('minecraft:item/bucket');
    if (!c || c.w !== 16 || !v) return null;
    const s = [0, 0, 0]; let k = 0;
    for (let i = 0; i < 1024; i += 4) if (c.d[i + 3] > 200 && Math.abs(c.d[i] - v.d[i]) + Math.abs(c.d[i + 1] - v.d[i + 1]) + Math.abs(c.d[i + 2] - v.d[i + 2]) > 40) { for (let j = 0; j < 3; j++) s[j] += c.d[i + j]; k++; }
    return k > 4 ? s.map((x) => x / k) : null;
  }

  /** {tex, tinte, fiel} de un fluido o químico; null si no se sabe nada de él. */
  function aspecto(id) {
    if (vistos.has(id)) return vistos.get(id);
    const [ns, ruta] = partir(id), n = limpiar(ruta), corto = n.replace(/^(?:liquid|molten)_/, '');
    const propio = colores[id] ?? colores[`${ns}:${n}`];
    let r = null;
    // A mano: «#color», «mod:textura» o «mod:textura#color»
    const mano = aMano[id]?.split('#');
    if (mano) r = { tex: M.textura(mano[0] || (COMUN[ns] ?? [])[0]) ?? M.textura('mekanism:liquid/liquid'), tinte: mano[1] ? deHex(`#${mano[1]}`) : null, fiel: true };
    if (!r && ns === 'mekanism' && TINTES_LANA[n]) r = { tex: M.textura('mekanism:pigment/base'), tinte: hex(TINTES_LANA[n]), fiel: true };
    const lodo = /^(clean|dirty)_(?!.*_bucket)/.exec(n);
    if (!r && lodo && ns !== 'xycraft_world') { const t = propio ? deHex(propio) : colorMaterial(ns, n); if (t) r = { tex: M.textura(`mekanism:slurry/${lodo[1]}`), tinte: propio ? t : aclarar(t), fiel: true }; }
    const tinta = /^(\w+)_dye$/.exec(n);
    if (!r && ns === 'create_dragons_plus' && tinta) { const c = tinta[1].replace(/^(?:dyenamics|dye_depot|arts_and_crafts)_/, ''); r = { tex: M.textura('create_dragons_plus:fluid/dye_still'), tinte: TINTES_LANA[c] ? hex(TINTES_LANA[c]) : I.colorMedio(`dyenamics:block/${c}_wool`), fiel: true }; if (!r.tinte) r = null; }
    const rutas = [];
    if (!r) for (const x of new Set([ruta, n, n.replace(/^fluid_/, ''), corto, n.replace(/_fluid$/, ''), `${n}_fluid`])) for (const c of ['block/', 'block/fluid/', 'block/fluids/', 'fluid/', 'fluids/', 'liquid/', 'liquids/', 'block/liquid/', 'block/liquids/', 'chemical/', 'gas/', 'infuse_type/', 'infusion/', 'pigment/', 'slurry/', ''])
      rutas.push(`${c}${x}_still`, `${c}${x}/still`, `${c}${x}/source`, `${c}still_${x}`, ...(c === 'block/' || !c ? [] : [`${c}${x}`]));
    for (const t of rutas) {
      const tex = M.textura(`${ns}:${t}`);
      if (tex) { r = { tex, tinte: propio && I.esGris(tex) ? deHex(propio) : null, fiel: true }; break; }
    }
    if (!r && ns === 'minecraft' && n === 'milk') r = { tex: M.textura('neoforge:block/milk_still'), tinte: null, fiel: true };
    if (!r) {
      const tinte = propio ? deHex(propio) : colorCubo(ns, ruta) ?? colorCubo(ns, n) ?? colorMaterial(ns, n);
      const tex = [...(COMUN[ns] ?? []), 'mekanism:liquid/liquid', 'neoforge:block/milk_still'].map((t) => M.textura(t)).find(Boolean);
      if (tex && tinte) r = { tex, tinte: propio ? tinte : aclarar(tinte), fiel: !!propio };
    }
    if (r && id === 'minecraft:water') r.tinte = [63, 118, 228];
    vistos.set(id, r);
    return r;
  }
  const aclarar = (c) => { const k = Math.min(1.5, 235 / Math.max(...c, 1)); return c.map((v) => v * k); };

  /** Cuadrado de 32 píxeles como mucho con el fluido, para listas y recetas. */
  function imagen(id) {
    const a = aspecto(id);
    if (!a) return null;
    const { tex, tinte } = a, w = Math.min(32, tex.w), d = new Uint8Array(w * w * 4);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const q = ((y % tex.h) * tex.w + (x % tex.w)) * 4, p = (y * w + x) * 4;
      for (let i = 0; i < 3; i++) d[p + i] = tinte ? tex.d[q + i] * tinte[i] / 255 : tex.d[q + i];
      d[p + 3] = Math.max(tex.d[q + 3], 200); // casi opaco: se ve sobre cualquier fondo
    }
    return { img: { w, h: w, d }, calidad: a.fiel ? 'fiel' : 'alternativa' };
  }

  return { aspecto, imagen };
}
