// Colores que Minecraft y los mods aplican por código sobre texturas grises.
import fs from 'node:fs';
import { partir } from './recursos.mjs';

export const hex = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

export const TINTES_LANA = { white: 0xf9fffe, orange: 0xf9801d, magenta: 0xc74ebd, light_blue: 0x3ab3da, yellow: 0xfed83d, lime: 0x80c71f, pink: 0xf38baa, gray: 0x474f52, light_gray: 0x9d9d97, cyan: 0x169c9c, purple: 0x8932b8, blue: 0x3c44aa, brown: 0x835432, green: 0x5e7c16, red: 0xb02e26, black: 0x1d1d21 };
const COLOR = new RegExp(`(?:^|_)(${Object.keys(TINTES_LANA).sort((a, b) => b.length - a.length).join('|')})(?=$|_)`);
const CRECE = /(?:^|[/_])(?:grass|tall_grass|fern|clover|turf|sod|bush)/;
const HOJAS = /leaves|leaf|vine|foliage|hedge|lily|ivy/;

export function crearTintes(I) {
  const { M } = I;
  const mapa = (nombre, t, h) => {
    const m = M.textura(`minecraft:colormap/${nombre}`);
    if (!m) return [121, 192, 90];
    const x = Math.floor((1 - t) * 255), y = Math.floor((1 - h * t) * 255), q = (y * m.w + x) * 4;
    return [m.d[q], m.d[q + 1], m.d[q + 2]];
  };
  const hierba = mapa('grass', 0.5, 1), hojas = hex(0x48b518);
  const colores = JSON.parse(fs.readFileSync(new URL('../colores.json', import.meta.url), 'utf8'));
  const deHex = (t) => (t ? hex(parseInt(t.slice(1), 16)) : null);
  const aMano = new Map(), empieza = [];
  for (const [k, v] of Object.entries(colores.a_mano?.objetos ?? {})) if (k.endsWith('*')) empieza.push([k.slice(0, -1), v]); else aMano.set(k, v);
  const material = (id) => I.colorMedio(id);
  const aclarar = (c, k = 1.25) => c?.map((v) => Math.min(255, v * k));

  /** Reglas por mod: devuelven un color, null (sin teñir) o undefined (que decida otra regla). */
  const PROPIAS = {
    productivetrees(ruta, i, tex) {
      const arbol = ruta.replace(/_(?:potted_)?sapling$|_fruit$|_leaves$|_beehive$/, '').replace(/^advanced_|^expansion_box_/, '');
      if (/sapling/.test(ruta)) {
        if (/stem|trunk/.test(tex.id)) return aclarar(material(`productivetrees:block/log/${arbol}`), 1.3);
        if (/fruit/.test(tex.id)) return aclarar(material(`productivetrees:item/${arbol}`) ?? material(`productivetrees:block/leaves/${arbol}`), 1.3);
        return aclarar(material(`productivetrees:block/leaves/${arbol}`), 1.5);
      }
      if (/beehive|expansion_box/.test(ruta)) return aclarar(material(`productivetrees:block/planks/${arbol}`));
      return undefined;
    },
    productivebees(ruta, i, tex) {
      if (!/tinted/.test(tex.id ?? '')) return undefined;
      const m = ruta.replace(/^advanced_|^expansion_box_|_beehive$/g, ''), corto = m.replace(/^(?:regions_unexplored|byg|bwg|rue|biomeswevegone)_/, '');
      for (const t of [`minecraft:block/${corto.replace(/_canvas$/, '')}_planks`, `productivetrees:block/planks/${corto}`, `regions_unexplored:block/${corto}_planks`, `biomeswevegone:block/${corto}/planks`, `biomeswevegone:block/${corto}_planks`]) { const c = material(t); if (c) return aclarar(c); }
      return undefined;
    },
    securitycraft(ruta) {
      if (/crystal_quartz/.test(ruta)) return hex(/^reinforced/.test(ruta) ? 0x0e7063 : 0x15b3a2);
      return /^reinforced_/.test(ruta) ? hex(0x999999) : undefined;
    },
    xycraft_world(ruta, i, tex) {
      const c = { blue: 0x2a6cff, green: 0x2fd13a, red: 0xe52b2b, dark: 0x3a3a46, light: 0xf2f2f2 }[ruta.match(/_(blue|green|red|dark|light)$/)?.[1]];
      return c && /xychorium/.test(ruta + tex.id) ? hex(c) : undefined;
    },
    enderio: (ruta) => { const c = /^(?:clear_glass|fused_quartz)/.test(ruta) && ruta.match(COLOR)?.[1]; return c ? hex(TINTES_LANA[c]) : undefined; },
    redstonepen: () => hex(0xc81010),
    mekanism: (ruta, i, tex) => (/leds/.test(tex.id) ? hex(0x3c9ec2) : undefined),
  };

  return (id, indice, tex) => {
    const [ns, ruta] = partir(id);
    if (!tex) return null;
    const especial = I.especiales.tinte(ns, ruta, indice, tex);
    if (especial !== undefined) return especial;
    const huevo = colores.huevos[id];
    if (huevo && /spawn_egg|egg/.test(tex.id ?? '')) return deHex(huevo[indice]);
    const mano = aMano.get(id) ?? empieza.find(([p]) => id.startsWith(p))?.[1];
    if (mano) return deHex(mano[indice]);
    const propio = PROPIAS[ns]?.(ruta, indice, tex);
    if (propio !== undefined) return propio;
    if (!gris(tex)) return null;
    // Vegetación: manda la textura y, si no dice nada, el nombre del objeto
    const t = tex.id ?? '';
    if (/grass_block_(?:top|side_overlay)/.test(t) || CRECE.test(t)) return hierba;
    if (HOJAS.test(t)) return hojas;
    // Un color de tinte en el nombre y una textura gris que no lo lleva en el suyo: la comparten todos los colores
    const color = ruta.match(COLOR)?.[1];
    if (color && !t.includes(color.split('_').at(-1))) return hex(TINTES_LANA[color]);
    if (CRECE.test(ruta) || /moss/.test(ruta)) return hierba;
    return HOJAS.test(ruta) ? hojas : null;
  };
}

/** ¿La textura es (casi) gris? Solo entonces tiene sentido teñirla sin saber más. */
export function gris(t) {
  if (!t) return false;
  if (t.gris === undefined) {
    let n = 0, s = 0;
    for (let i = 0; i < t.d.length; i += 4) if (t.d[i + 3] > 25) { n++; s += Math.max(t.d[i], t.d[i + 1], t.d[i + 2]) - Math.min(t.d[i], t.d[i + 1], t.d[i + 2]); }
    t.gris = n > 0 && s / n < 14;
  }
  return t.gris;
}
