// Objetos que el juego dibuja por código (cofres, camas, cabezas…) y cargadores propios de los mods.
import { partir } from './recursos.mjs';
import { formas } from './cajas.mjs';
import { cubo } from './modelos.mjs';
import { hex, TINTES_LANA } from './tintes.mjs';
import { crearGecko } from './gecko.mjs';
import { crearPiezas } from './piezas.mjs';
import { crearCompuestos } from './compuestos.mjs';

// Posturas de inventario del juego, por si el modelo no trae la suya
const V = (rotation, scale, translation = [0, 0, 0]) => ({ gui: { rotation, translation, scale: [scale, scale, scale] } });
const POSTURA = {
  cofre: V([30, 45, 0], 0.625), cama: V([30, 160, 0], 0.5325, [2, 3, 0]), estandarte: V([30, 20, 0], 0.5325, [0, -3.25, 0]),
  escudo: V([15, -25, -5], 0.65, [2, 3, 0]), cabeza: V([30, 45, 0], 1, [0, 3, 0]), conduit: V([30, 45, 0], 1), vasija: V([30, 45, 0], 0.6),
};

const GUI_BLOQUE = { rotation: [30, 225, 0], translation: [0, 0, 0], scale: [0.625, 0.625, 0.625] };

const CABEZAS = {
  skeleton_skull: ['skeleton/skeleton', { hoja: [64, 32] }], wither_skeleton_skull: ['skeleton/wither_skeleton', { hoja: [64, 32] }],
  zombie_head: ['zombie/zombie', { sombrero: true }], creeper_head: ['creeper/creeper', { hoja: [64, 32] }],
  player_head: ['player/wide/steve', { sombrero: true }], piglin_head: ['piglin/piglin', { piglin: true }],
};

export function crearEspeciales(I) {
  const { M, R } = I;
  const gecko = crearGecko(I), piezas = crearPiezas(I), { compuesto, hermano } = crearCompuestos(I);
  const T = (id) => M.textura(id);

  // Texturas de entidad por mod, para encontrar la de un cofre, una cama… por su nombre
  let indice = null;
  const texturasEntidad = (ns) => {
    if (!indice) {
      indice = new Map();
      for (const m of R.buscar(/^assets\/([^/]+)\/textures\/(.*(?:entity|entities|model|chest|shulker|bed|banner|shield|skull|head|tile).*)\.png$/)) {
        if (!indice.has(m[1])) indice.set(m[1], []);
        indice.get(m[1]).push(m[2]);
      }
    }
    return indice.get(ns) ?? [];
  };

  /** Textura de entidad cuyo nombre comparte más palabras con el objeto. */
  function buscar(ns, nombre, tipo, vale) {
    const palabras = nombre.split(/[_/]/).filter((p) => p && !tipo.test(p));
    let mejor = null, nota = -Infinity;
    for (const ruta of texturasEntidad(ns)) {
      if (!tipo.test(ruta) || /(?:^|[_/])(?:left|right|double|gui|icon|item|items|particle|overlay|glow|emissive|e)(?:$|[_/])/.test(ruta)) continue;
      if (/^(?:blocks?)\//.test(ruta) && !/entity|model/.test(ruta)) continue;
      const otras = ruta.split(/[_/]/).filter((p) => !tipo.test(p) && !/^(entity|entities|models?|blocks?|tile|tileentity|textures|normal|base|single)$/.test(p));
      const comunes = palabras.filter((p) => otras.includes(p)).length;
      const n = comunes * 10 - (palabras.length - comunes) * 6 - (otras.length - comunes) * 2 - ruta.length * 0.01;
      if (n <= nota) continue;
      const t = T(`${ns}:${ruta}`);
      if (t && vale(t)) { nota = n; mejor = t; }
    }
    return mejor && { tex: mejor, seguro: nota > -7 };
  }
  const cuadrada = (t) => t.w === t.h && t.w >= 32;

  // Cabezas de bichos de los mods, con el cráneo de Minecraft
  const CRANEOS = {
    'supplementaries:enderman_head': ['supplementaries:entity/enderman_head'], 'enderio:enderman_head': ['supplementaries:entity/enderman_head'], 'supplementaries:spider_head': ['supplementaries:entity/spider_head', { uv: [32, 4] }],
    'twilightforest:minoshroom_trophy': ['twilightforest:entity/minoshroomtaur'], 'twilightforest:knight_phantom_trophy': ['twilightforest:entity/phantomskeleton'], 'eternal_starlight:tangled_skull': ['eternal_starlight:entity/tangled_skull'],
    'twilightforest:creeper_skull_candle': ['minecraft:entity/creeper/creeper'], 'twilightforest:zombie_skull_candle': ['minecraft:entity/zombie/zombie'], 'twilightforest:skeleton_skull_candle': ['minecraft:entity/skeleton/skeleton'],
    'twilightforest:wither_skeleton_skull_candle': ['minecraft:entity/skeleton/wither_skeleton'], 'twilightforest:player_skull_candle': ['minecraft:entity/player/wide/steve', { sombrero: true }], 'twilightforest:piglin_skull_candle': ['minecraft:entity/piglin/piglin', { piglin: true }],
  };

  const resultado = (g, caras, postura, fiel = true) => (caras?.length ? { caras, capas: [], display: g?.display?.gui ? g.display : postura, luz: null, fiel } : null);

  /** Objetos con `builtin/entity`, por el tipo que dice su nombre. */
  function entidad(id, g) {
    const [ns, ruta] = partir(id), n = ruta.split('/').at(-1);
    const geo = gecko(id, g) ?? piezas(id, g);
    if (geo) return geo;
    if (ns === 'sophisticatedstorage' && /(?:chest|shulker_box)$/.test(n)) {
      const nivel = n.match(/copper|iron|gold|diamond|netherite/)?.[0], caja = /shulker/.test(n);
      const t = (x) => T(`sophisticatedstorage:entity/${caja ? 'shulker_box' : 'chest'}/${x}`);
      const capas = [[t(`${nivel ?? (caja ? 'base' : 'wood')}_tier`), null]];
      return resultado(g, caja ? formas.shulker(t('no_tint'), capas) : formas.cofre(t('oak'), capas), POSTURA.cofre);
    }
    if (/(?:^|_)chest$/.test(n)) {
      if (ns === 'minecraft') return resultado(g, formas.cofre(T(`minecraft:entity/chest/${{ ender_chest: 'ender', trapped_chest: 'trapped' }[n] ?? 'normal'}`)), POSTURA.cofre);
      const r = buscar(ns, n, /chest/, cuadrada);
      return resultado(g, formas.cofre(r?.tex ?? T(`minecraft:entity/chest/${/trapped/.test(n) ? 'trapped' : 'normal'}`)), POSTURA.cofre, !!r?.seguro);
    }
    if (/shulker_box$|_shulker$/.test(n)) {
      const color = n.replace(/_?shulker(_box)?$/, '');
      const t = T(`${ns}:entity/shulker/shulker${color ? `_${color}` : ''}`) ?? buscar(ns, n, /shulker|box/, cuadrada)?.tex;
      return resultado(g, formas.shulker(t ?? T('minecraft:entity/shulker/shulker')), POSTURA.cofre, !!t);
    }
    if (/(?:^|_)bed$/.test(n)) {
      const t = T(`${ns}:entity/bed/${n.replace(/_?bed$/, '')}`) ?? buscar(ns, n, /bed/, cuadrada)?.tex;
      return t && resultado(g, formas.cama(t), POSTURA.cama);
    }
    if (/(?:^|_)banner$/.test(n)) {
      const color = n.replace(/_?banner$/, '');
      const c = TINTES_LANA[color] !== undefined ? hex(TINTES_LANA[color]) : I.colorMedio(`${ns}:block/${color}_wool`) ?? hex(TINTES_LANA.white);
      return resultado(g, formas.estandarte(T('minecraft:entity/banner_base'), T('minecraft:entity/banner/base') ?? T('minecraft:entity/banner_base'), c), POSTURA.estandarte);
    }
    if (/shield(?:_blocking)?$/.test(n)) {
      const r = ns === 'minecraft' ? { tex: T('minecraft:entity/shield_base_nopattern'), seguro: true } : buscar(ns, n.replace('_blocking', ''), /shield/, cuadrada);
      return r && resultado(g, formas.escudo(r.tex), POSTURA.escudo, r.seguro);
    }
    if (ns === 'minecraft' && n === 'dragon_head') return resultado(g, formas.cabezaDragon(T('minecraft:entity/enderdragon/dragon')), POSTURA.cabeza);
    if (ns === 'minecraft' && CABEZAS[n]) return resultado(g, formas.cabeza(T(`minecraft:entity/${CABEZAS[n][0]}`), CABEZAS[n][1]), POSTURA.cabeza);
    const craneo = CRANEOS[id], piel = craneo && T(craneo[0]);
    if (piel) return resultado({ display: {} }, formas.cabeza(piel, { hoja: [piel.w, piel.h], ...craneo[1] }), POSTURA.cabeza, !/candle/.test(n));
    if (n === 'conduit') return resultado(g, formas.conduit(T('minecraft:entity/conduit/base')), POSTURA.conduit);
    if (/(?:decorated|depthrock|gloomslate)_pot$/.test(n)) {
      const pieza = (p) => T(`${ns}:entity/decorated_pot/decorated_pot_${p}`) ?? T(`${ns}:entity/${n}/${n}_${p}`);
      return resultado(g, formas.vasija(pieza('base') ?? T('minecraft:entity/decorated_pot/decorated_pot_base'), pieza('side') ?? T('minecraft:entity/decorated_pot/decorated_pot_side')), POSTURA.vasija, ns === 'minecraft');
    }
    return null;
  }

  // ───────────── Cargadores de modelos propios de cada mod ─────────────

  /** Une varias geometrías en una, con la postura del modelo `m`. */
  function unir(m, lista, fiel = true) {
    const r = { caras: [], capas: [], display: {}, luz: m.luz, fiel, especial: null, modelo: m };
    for (const g of lista) {
      if (!g) { r.fiel = false; continue; }
      r.caras.push(...g.caras); r.capas.push(...g.capas);
      r.display = { ...r.display, ...g.display };
      r.luz ??= g.luz; r.fiel &&= g.fiel !== false; r.especial ??= g.especial;
    }
    r.display = { ...r.display, ...m.display };
    if (!r.display.gui && r.caras.length) r.display.gui = GUI_BLOQUE;
    return r.caras.length || r.capas.length || r.especial ? r : null;
  }

  /** Cubo con la textura que toque en cada cara; las que falten quedan abiertas. `f` engorda el cubo. */
  function capaCubo(caras, f = 0, extra = {}) {
    const t = { up: caras.up, down: caras.down, north: caras.north ?? caras.lado, south: caras.south ?? caras.lado, east: caras.east ?? caras.lado, west: caras.west ?? caras.lado };
    const lista = cubo({ ...t, up: t.up ?? VACIA }, [0, 0, 0], [16, 16, 16]);
    Object.keys(CARAS).forEach((d, i) => { lista[i].tex = t[d] ?? null; });
    return lista.filter((c) => c.tex).map((c) => ({ ...c, p: f ? c.p.map((v) => (v - 0.5) * (1 + f) + 0.5) : c.p, ...extra }));
  }
  const VACIA = { w: 16, h: 16, d: new Uint8Array(1024) };
  M.texturas.set('minecraft:missing_transparent', VACIA);
  const CARAS = { down: 0, up: 0, north: 0, south: 0, west: 0, east: 0 };

  const bloqueDe = (id) => I.bloque(id);
  const colorFinal = (n) => n.match(/_(light_blue|light_gray|[a-z]+)$/)?.[1];

  /** Máquinas de Modern Industrialization y sus ampliaciones: carcasa más dibujos por cara. */
  function maquina(m, c, nivel) {
    const [ns, ruta] = partir(c.casing ?? 'modern_industrialization:lv', 'modern_industrialization');
    const o = c.default_overlays ?? c.overlays ?? {};
    const t = (k) => (o[k] ? T(o[k]) : null);
    const lado = t('side');
    return unir(m, [
      M.geometria(`${ns}:machine_casing/${ruta}`, {}, nivel + 1),
      { caras: capaCubo({ north: t('front') ?? lado, lado, up: t('top') ?? t('up'), down: t('bottom') ?? t('down') }, 0.004), capas: [], display: {}, fiel: true },
    ]);
  }

  // Colores de XyCraft (nubes animadas teñidas)
  const XYCRAFT = { blue: 0x2a6cff, green: 0x2fd13a, red: 0xe52b2b, dark: 0x2c2c36, light: 0xf2f2f2 };
  // Runas y campos de fuerza de Twilight Forest
  const CREPUSCULO = { pink: 0xff00ff, blue: 0x00ffff, yellow: 0xffff00, violet: 0x8a2bff, orange: 0xff7f00, green: 0x00ff40 };

  function tintePropio(ns, ruta, indice, tex) {
    if (/cloudfx/.test(tex?.id ?? '')) return hex(XYCRAFT[colorFinal(ruta)] ?? (/xychorium/.test(ruta) && XYCRAFT[ruta.match(/blue|green|red|dark|light/)?.[0]]) ?? 0x6fd6ff);
    if (ns === 'twilightforest' && /rune_brick|force_field|castle_door/.test(ruta)) { const c = CREPUSCULO[ruta.match(/pink|blue|yellow|violet|orange|green/)?.[0]]; if (c) return hex(c); }
    if (ns === 'sophisticatedbackpacks' || /backpack/.test(ruta)) { if (indice === 0) return hex(0xcc613a); if (indice === 1) return hex(0x622e1a); }
    return undefined;
  }

  function cargador(tipo, m, c, nivel) {
    const G = (x, base = m.texturas) => (x ? M.geometria(x, base, nivel + 1) : null);
    const con = (...x) => unir(m, x);
    switch (tipo) {
      case 'modern_industrialization:machine': case 'extended_industrialization:machine_chainer': case 'extended_industrialization:tesla_tower': return maquina(m, c, nivel);
      case 'modern_industrialization:use_block_model': return bloqueDe(c.block);
      case 'mekanism:transmitter': {
        const visibility = {};
        for (const d of ['down', 'up', 'north', 'south', 'east', 'west']) for (const e of ['NONE', 'NORMAL', 'PUSH', 'PULL']) visibility[d + e] = e === (d === 'down' || d === 'up' ? 'NORMAL' : 'NONE');
        const caras = M.carasObj(m, { ...c, visibility });
        return caras?.length ? unir(m, [{ caras, capas: [], display: {}, fiel: true }]) : null;
      }
      case 'immersiveengineering:basic_split': case 'immersiveengineering:mirror': return con(G(c.inner_model));
      case 'immersiveengineering:conf_sides': {
        const t = (n) => T(`${c.base_name}_${n}_none`);
        return con({ caras: capaCubo({ lado: t('side'), up: t('up') ?? t('side'), down: t('down') ?? t('side') }), capas: [], display: {}, fiel: true });
      }
      case 'immersiveengineering:models/conveyor': {
        const n = partir(c.conveyorType)[1], cinta = { dropper: 'dropper', splitter: 'split', vertical: 'vertical', redstone: 'redstone' }[n];
        return con(G({ parent: `immersiveengineering:block/metal_device/ie_conveyor${n === 'vertical' ? '_vertical' : ''}`, textures: { conveyor: `immersiveengineering:block/conveyor/${cinta && cinta !== 'redstone' ? cinta : 'conveyor'}`, wall: 'immersiveengineering:block/conveyor/casing_side' } }),
          n !== 'vertical' && G({ parent: 'immersiveengineering:block/metal_device/ie_conveyor_wall_left', textures: { wall: 'immersiveengineering:block/conveyor/casing_side' } }) || { caras: [], capas: [] },
          n !== 'vertical' && G({ parent: 'immersiveengineering:block/metal_device/ie_conveyor_wall_right', textures: { wall: 'immersiveengineering:block/conveyor/casing_side' } }) || { caras: [], capas: [] });
      }
      case 'xycraft_core:connected_textures': {
        const t = m.texturas, base = T(t.base), una = T(t.texture_single ?? t.texture_connected);
        if (!una) return null;
        return con({ caras: [...(base ? capaCubo({ lado: base, up: base, down: base }, -0.002, { indice: c.base_tint_index ?? 0, brilla: c.base_emissivity > 10 }) : []), ...capaCubo({ lado: una, up: una, down: una }, 0, { indice: c.tint_index ?? -1 })], capas: [], display: {}, fiel: true });
      }
      case 'twilightforest:connected_texture_block': {
        const t = m.texturas, base = T(t.base_texture), runa = T(t.overlay_texture);
        if (!base) return null;
        return con({ caras: [...capaCubo({ lado: base, up: base, down: base }), ...(runa ? capaCubo({ lado: runa, up: runa, down: runa }, 0.004, { indice: 0, brilla: true }) : [])], capas: [], display: {}, fiel: true });
      }
      case 'little_big_redstone:logic': {
        const t = c.board_textures ?? {}, p = c.color_palette?.red ?? Object.values(c.color_palette ?? {})[0] ?? {};
        const color = (x) => (x ? hex(parseInt(x.slice(-6), 16)) : null);
        const capas = [['background', p.background], ['border', p.foreground], ['icon', p.foreground]].map(([k, x]) => ({ tex: t[k] && T(t[k]), tinteFijo: color(x), indice: -1 })).filter((x) => x.tex);
        return capas.length ? con({ caras: [], capas, display: {}, fiel: true }) : null;
      }
      case 'little_big_redstone:microchip': {
        const t = (k) => T(M.resolverTextura(m, `#${k}`)), luz = t('signal_on_overlay') ?? t('signal_off_overlay');
        return con({ caras: [...capaCubo({ lado: t('base'), up: t('base_up'), down: t('base_down') }), ...(luz ? capaCubo({ lado: luz }, 0.004) : [])], capas: [], display: {}, fiel: true });
      }
      case 'sophisticatedbackpacks:backpack': {
        const clips = m.texturas.clips, parte = (n) => G({ parent: `sophisticatedbackpacks:block/backpack_${n}`, textures: { clips } }, {});
        return con(...['base', 'straps', 'left_pouch', 'right_pouch', 'front_pouch'].map(parte));
      }
      case 'sophisticatedstorage:barrel': case 'sophisticatedstorage:limited_barrel': {
        // El padre trae las maderas; el hijo, las bandas de su nivel
        const padre = c.parent ? M.plegar({ ...M.json(c.parent) })?.crudo ?? {} : c;
        const raiz = padre.model_parts?.base ? padre : c;
        const madera = raiz.wood_overrides?.oak?.base?.textures ?? raiz.model_parts?.base?.textures;
        const nivelTex = { ...raiz.model_parts?.tier?.textures, ...c.model_parts?.tier?.textures };
        const parte = (textures) => G({ parent: 'sophisticatedstorage:block/barrel_part/base', textures }, {});
        return con(madera && parte(madera), Object.keys(nivelTex).length ? parte({ ...TRANSPARENTES, ...nivelTex }) : { caras: [], capas: [] });
      }
      case 'sophisticatedstorage:simple_composite': return con(...Object.values(c.parts ?? {}).map((x) => G(x)));
      case 'sophisticatedstorage:simple_material': return con(G(c.base));
      case 'framework:open_model': {
        const caras = M.caras(m, c.components);
        return caras.length ? con({ caras, capas: [], display: {}, fiel: !caras.perdidas }) : null;
      }
      case 'mekanism:robit': return c.elements ? con({ caras: M.caras({ ...m, texturas: { ...m.texturas, robit: 'mekanism:entity/robit/robit' }, cargador: null }), capas: [], display: {}, fiel: true }) : null;
      case 'evilcraft:broom': { const g = con(G('evilcraft:broom_part/rod_bare'), G('evilcraft:broom_part/brush_wheat')); return g && { ...g, encajar: 'siempre', margen: 0.04 }; }
      case 'mekanism:energy_cube': {
        const j = M.json('mekanism:block/energy_cube/base');
        return con({ caras: M.caras(m, ['frame', ...['bottom', 'top', 'front', 'back', 'right', 'left'].flatMap((x) => [`${x}LEDs`, `${x}Port`])].flatMap((k) => j[k] ?? [])), capas: [], display: {}, fiel: true });
      }
      case 'modularbees:connect_model': {
        const borde = T(c.border), lado = T(c.sides ?? c.west), up = T(c.top ?? c.up), down = T(c.down);
        return lado && con({ caras: [...capaCubo({ lado, north: T(c.north) ?? lado, up: up ?? lado, down: down ?? lado }), ...(borde ? capaCubo({ lado: borde, up: borde, down: borde }, 0.004) : [])], capas: [], display: {}, fiel: true });
      }
      case 'codechickenlib:class': {
        if (/EnderChest/.test(c.class)) return { caras: formas.cofre(T('enderstorage:enderchest') ?? T('minecraft:entity/chest/ender')), capas: [], display: POSTURA.cofre, luz: null, fiel: true };
        if (/EnderTank/.test(c.class)) { const caras = M.carasObj(m, { model: 'enderstorage:models/endertank.obj', textura: T('enderstorage:endertank') }); return caras?.length ? { caras: caras.map((x) => ({ ...x, doble: true })), capas: [], display: { gui: GUI_BLOQUE }, luz: null, fiel: true, encajar: 'siempre', margen: 0.05 } : null; }
        return null;
      }
      case 'enderio:painted_block': return G(partir(c.reference).join(':item/'));
      case 'modern_industrialization:delegate': return null;
      case 'moderndynamics:pipe': {
        const dir = `moderndynamics:pipe/${c.pipeType}`;
        return con(...(c.pipeType ? [G(`${dir}/straight`) ?? G(`${dir}/connector`)] : []));
      }
    }
    if (/(?:disk_interface|disk_drive|portable_grid)$/.test(tipo)) {
      const [ns, ruta] = partir(tipo), color = c.color ?? 'light_blue';
      const nombre = c.tier ? `${c.tier}_disk_interface` : ruta;
      for (const x of [`base_${color}`, 'base', color, 'inactive']) { const g = G(`${ns}:block/${nombre}/${x}`); if (g?.caras.length) return con(g); }
    }
    if (m.elementos) return null; // ya hay algo que dibujar sin el cargador
    // Nombres habituales del modelo que envuelven otros cargadores
    for (const k of ['base_model', 'inner_model', 'model', 'base', 'default', 'closed', 'item', 'block_model', 'unlit', 'delegate']) {
      const x = c[k];
      if (!x || (typeof x === 'string' && /\.(?:obj|json|glb)$/.test(x)) || Array.isArray(x)) continue;
      const g = G(x);
      if (g && (g.caras.length || g.capas.length)) return con(g);
    }
    for (const k of ['children', 'parts', 'models']) if (c[k] && typeof c[k] === 'object') {
      const g = con(...Object.values(c[k]).map((x) => G(x)));
      if (g) return g;
    }
    return null;
  }
  const TRANSPARENTES = Object.fromEntries(['top', 'top_trim', 'top_inner_trim', 'side', 'side_trim', 'bottom', 'bottom_trim', 'particle'].map((k) => [k, 'minecraft:missing_transparent']));

  const seguro = (nombre, f) => (...a) => {
    try { return f(...a); } catch (e) {
      const quien = typeof a[0] === 'string' ? a[0] : '';
      I.fallos.push(`${nombre} ${quien}: ${String(e?.stack ?? e).split('\n').slice(0, 2).join(' ').replace(/\s+/g, ' ')}`);
      return null;
    }
  };
  return { objeto: seguro('objeto', compuesto), hermano: seguro('hermano', hermano), entidad: seguro('entidad', entidad), cargador: seguro('cargador', cargador), tinte: seguro('tinte', tintePropio) };
}
