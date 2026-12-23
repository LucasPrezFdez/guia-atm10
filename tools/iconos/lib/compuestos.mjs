// Objetos que el juego compone al vuelo: se montan aquí con las texturas de cada mod.
import fs from 'node:fs';
import path from 'node:path';
import { partir } from './recursos.mjs';
import { Matriz, caja, formas } from './cajas.mjs';
import { hex, TINTES_LANA } from './tintes.mjs';
import { INSTANCIA } from './rutas.mjs';

const GUI = (rotation, s = 1) => ({ gui: { rotation, translation: [0, 0, 0], scale: [s, s, s] } });
const deHex = (h) => hex(parseInt(String(h).replace('#', ''), 16));

export function crearCompuestos(I) {
  const { M } = I, T = (id) => M.textura(id);
  const parecidos = JSON.parse(fs.readFileSync(new URL('../parecidos.json', import.meta.url), 'utf8'));
  const capa = (t) => { const [id, c] = t.split('#'), tex = T(id); return tex && { tex, indice: -1, tinteFijo: c ? deHex(c) : null }; };
  const plano = (lista, fiel = true) => { const capas = lista.filter(Boolean); return capas.length ? { caras: [], capas, display: {}, luz: 'front', fiel } : null; };

  // ── Theurgy: tarro con la etiqueta de lo que lleva dentro
  const ORIGENES = ['minecraft', 'alltheores', 'allthemodium', 'theurgy', 'pamhc2crops', 'pamhc2trees', 'pamhc2foodcore', 'farmersdelight', 'twilightforest', 'aether', 'undergarden', 'eternal_starlight', 'ae2', 'mekanism', 'mysticalagriculture', 'silentgear', 'irons_spellbooks', 'forbidden_arcanus', 'iceandfire', 'productivetrees', 'regions_unexplored', 'actuallyadditions', 'ars_nouveau', 'occultism', 'deeperdarker', 'ad_astra', 'evilcraft', 'integrateddynamics', 'rootsclassic', 'xycraft_world', 'justdirethings', 'powah', 'create', 'aquaculture'];
  const origen = (n) => {
    const formasNombre = [n, `${n}_ingot`, `${n}_gem`, `raw_${n}`, `${n}_log`, `${n}_item`, `blue_${n}_log`, `${n}s`, `${n}_stem`, `${n}_block`, n.replace(/^(\w+)_tree$/, '$1_log'), `${n}_dust`];
    for (const x of formasNombre) for (const ns of ORIGENES) if (M.json(`${ns}:item/${x}`)) return `${ns}:${x}`;
    return null;
  };
  function tarro(ceramica, dentro, marco, S = 64) {
    const k = S / 16, d = new Uint8Array(S * S * 4);
    const pegar = (tex, x0, y0, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = (Math.floor((y * tex.h) / h) * tex.w + Math.floor((x * tex.w) / w)) * 4, p = ((y0 + y) * S + x0 + x) * 4, a = tex.d[q + 3] / 255;
        if (a < 0.1) continue;
        for (let i = 0; i < 3; i++) d[p + i] = tex.d[q + i] * a + d[p + i] * (1 - a);
        d[p + 3] = Math.max(d[p + 3], tex.d[q + 3]);
      }
    };
    for (const t of [ceramica ? 'empty_ceramic_jar' : 'empty_jar', 'jar_label', marco && `jar_label_frame_${marco}`]) { const x = t && T(`theurgy:item/${t}`); if (x) pegar(x, 0, 0, S, S); }
    const lado = Math.round(6.5 * k), x0 = Math.round(8 * k - lado / 2), y0 = Math.round(8.5 * k - lado / 2);
    if (dentro) pegar(dentro, x0, y0, lado, lado);
    return { img: { w: S, h: S, d }, fiel: !!dentro };
  }
  const azufre = (id, opciones) => tarro(false, id && I.objeto(id)?.img, null, opciones.tam ?? 64);

  // ── Cultivos añadidos por el pack a Mystical Agriculture
  let cultivos = null;
  const cultivo = (n) => {
    if (!cultivos) {
      cultivos = new Map();
      const dir = path.join(INSTANCIA, 'config/mysticalcustomization/crops');
      if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) try { cultivos.set(f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch { /* archivo a medias */ }
    }
    return cultivos.get(n);
  };

  // ── Silent Gear: piezas de madera y metal apiladas
  const HIERRO = '#7fdbe0', MADERA = '#96733c';
  function forja(n) {
    const t = (x, c) => { const tex = T(`silentgear:item/${n}/${x}`); return tex && { tex, indice: -1, tinteFijo: c ? deHex(c) : null }; };
    return plano([t('rod_generic_lc', MADERA) ?? t('rod', MADERA), t('bowstring_string'), t('guard_generic_hc', HIERRO), t('main_generic_hc', HIERRO) ?? t('main_generic_lc', HIERRO) ?? t('main', HIERRO), t('_highlight'), t('adornment_generic', '#e0405a'), t('binding_generic', '#b5452e')]);
  }

  // ── Tuberías y cables de Modern Industrialization: un tramo recto
  function tubo(textura, color, grueso) {
    const tex = T(textura), a = (16 - grueso) / 2;
    if (!tex || !color) return null;
    const caras = caja(new Matriz(), { tex, uv: [0, 0], de: [0, a, a], tam: [16, grueso, grueso], tinte: color });
    const U = [0, 8 / tex.w], V = [0, 24 / tex.h];
    for (const c of caras) c.uv = [U[1], V[0], U[0], V[0], U[0], V[1], U[1], V[1]];
    // En las caras largas la veta va a lo largo del tubo
    for (const i of [0, 1, 3, 5]) caras[i].uv = [U[0], V[1], U[0], V[0], U[1], V[0], U[1], V[1]];
    return { caras, capas: [], display: GUI([30, 225, 0], 0.8), luz: null, fiel: true };
  }
  const metal = (n) => {
    for (const t of [`modern_industrialization:item/${n}_wire`, `modern_industrialization:item/${n}_ingot`, `modern_industrialization:item/${n}_plate`, `alltheores:item/${n}_ingot`, `alltheores:item/${n}_plate`, `minecraft:item/${n}_ingot`, `modern_industrialization:item/${n}_cable`]) { const c = I.colorMedio(t); if (c) return c.map((v) => Math.min(255, v * 1.5)); }
    return [120, 200, 230];
  };

  // ── Draconic Evolution: modelos OBJ con su textura
  const objeto3d = (modelo, textura, rotation, tinte = null, extra = {}, grupos = null, giro = null) => {
    const tex = T(textura), caras = tex && M.carasObj({ texturas: {} }, { model: modelo, textura: tex, solo: grupos, flip_v: modelo.endsWith('.ie') });
    if (giro) for (const c of caras ?? []) { const p = c.p = Float64Array.from(c.p); for (let i = 0; i < p.length; i += 3) p.set(giro.punto(p[i], p[i + 1], p[i + 2]), i); }
    return caras?.length ? { caras: caras.map((c) => ({ ...c, tinteFijo: tinte, doble: true, ...extra })), capas: [], display: GUI(rotation), luz: null, fiel: true, encajar: 'siempre', margen: 0.03 } : null;
  };
  const NIVEL = { basic: 0x2aa6ff, wyvern: 0xb14cff, draconic: 0xff7a1a };
  function draconico(r) {
    const D = 'draconicevolution:models/', B = 'draconicevolution:block/';
    let q = /^(wyvern|draconic|chaotic)_(sword|axe|pickaxe|shovel|hoe|bow|staff|chestpiece)$/.exec(r);
    if (q) return objeto3d(`${D}item/equipment/${q[2] === 'chestpiece' ? 'chestpeice' : q[2]}.obj`, `draconicevolution:item/equipment/${r}`, q[2] === 'chestpiece' ? [0, 180, 0] : [0, 0, 0], null, {}, null, q[2] === 'chestpiece' ? null : new Matriz().girarY(0.35).girarZ(-Math.PI * 0.75).girarY(Math.PI / 2));
    q = /^(basic|wyvern|draconic)_(relay|io|wireless)_crystal$/.exec(r);
    if (q) return objeto3d(`${D}block/crystal${q[2] === 'io' ? '_half' : ''}.obj`, 'draconicevolution:models/crystal_no_shader', [20, 30, 0], hex(NIVEL[q[1]]));
    if (/^chaos_shard$|_chaos_frag$/.test(r)) return objeto3d(`${D}item/chaos_shard.obj`, 'draconicevolution:block/chaos_crystal', [10, 30, 20], [255, 150, 200]);
    q = /^reactor_(core|stabilizer|injector)$/.exec(r);
    if (q) return objeto3d(`${D}block/reactor/reactor_${q[1] === 'core' ? 'core_model' : q[1]}.obj`, `${B}reactor/reactor_${q[1] === 'core' ? 'core_texture' : q[1]}`, [30, 225, 0], q[1] === 'core' ? [255, 120, 40] : null, q[1] === 'core' ? { brilla: true } : {});
    const pieza = { stab_frame: /^frame/, in_rotor: /^inner_rotor/, out_rotor: /^outer_rotor/, rotor_full: /_rotor_/, focus_ring: /^(?:ring|focus)_/ }[r.replace('reactor_prt_', '')];
    if (pieza) return objeto3d(`${D}block/reactor/reactor_stabilizer.obj`, `${B}reactor/reactor_stabilizer`, [30, 225, 0], null, {}, pieza);
    return null;
  }

  const cofre = (id, t) => (T(t) ? { caras: formas.cofre(T(t)), capas: [], display: GUI([30, 45, 0], 0.625), luz: null, fiel: true } : null);

  function aldeano() {
    const base = T('minecraft:entity/villager/villager'), ropa = T('minecraft:entity/villager/type/plains');
    const P = new Matriz().mover(0.5, 0.5, 0.5).escalar(1, -1, -1), caras = [];
    for (const [tex, f] of [[base, 0], [ropa, 0.02]]) if (tex) {
      const c = (N, u, v, de, tam, inflar = 0) => caras.push(...caja(N, { tex, uv: [u, v], de, tam, inflar: inflar + f }));
      c(P, 0, 0, [-4, -10, -4], [8, 10, 8]); c(P, 32, 0, [-4, -10, -4], [8, 10, 8], 0.5); c(P, 24, 0, [-1, -3, -6], [2, 4, 2]);
      c(P, 16, 20, [-4, 0, -3], [8, 12, 6]); c(P, 0, 38, [-4, 0, -3], [8, 20, 6], 0.5);
      const B = P.pieza(0, 3, -1, -0.75);
      c(B, 44, 22, [-8, -2, -2], [4, 8, 4]); c(B, 44, 22, [4, -2, -2], [4, 8, 4]); c(B, 40, 38, [-4, 2, -2], [8, 4, 4]);
      c(P.pieza(2, 12, 0), 0, 22, [-2, 0, -2], [4, 12, 4]); c(P.pieza(-2, 12, 0), 0, 22, [-2, 0, -2], [4, 12, 4]);
    }
    return { caras, capas: [], display: GUI([10, 30, 0]), luz: null, fiel: true, encajar: 'siempre', margen: 0.02 };
  }

  function bandera(color) {
    const tela = T('supplementaries:entity/banner/flags/base'), palo = T('supplementaries:block/flag_post');
    if (!tela || !palo || TINTES_LANA[color] === undefined) return null;
    const cuadro = (x0, y0, x1, y1, [u0, v0, u1, v1], tex, tinteFijo = null) => ({ p: Float64Array.from([x0, y1, 0.5, x0, y0, 0.5, x1, y0, 0.5, x1, y1, 0.5].map((v, i) => (i % 3 === 2 ? v : v / 16))), uv: [u0, v0, u0, v1, u1, v1, u1, v0], tex, indice: -1, tinteFijo, brilla: true, doble: true });
    return { caras: [cuadro(1, 0, 2.5, 16, [0, 0, 1.5 / 16, 1], palo), cuadro(2.5, 6, 15.5, 15, [0, 0, 24 / 32, 1], tela, hex(TINTES_LANA[color]))], capas: [], display: {}, luz: 'front', fiel: true };
  }

  // ── Variantes de otros mods (a menudo sin instalar): la versión blanca o de roble del mismo objeto, teñida si lleva color
  const COLOR = /^(\w+?)_(peach|aquamarine|fluorescent|mint|maroon|bubblegum|lavender|persimmon|cherenkov|amber|honey|icy_blue|navy|rose|spring_green|wine|conifer|ultramarine)_(\w+)$/;
  function tenir(r, c) {
    const d = Uint8Array.from(r.img.d), k = Math.min(1.25, 250 / Math.max(...c));
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      if (mx - mn < 34) for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, (d[i + j] * c[j] * k) / 235);
    }
    return { img: { ...r.img, d }, plano: r.plano, fiel: false };
  }
  function hermano(ns, r, opciones) {
    const buscar = (l) => { for (const x of l) if (x && M.json(x.replace(':', ':item/'))) { const g = I.objeto(x, opciones); if (g) return g; } return null; };
    if (ns === 'dyenamicsandfriends') {
      const q = COLOR.exec(r), c = q && I.colorMedio(`dyenamics:block/${q[2]}_wool`);
      if (!c) return null;
      const mod = q[1].replace('_dim', ''), m = q[3], tenue = q[1].endsWith('_dim') ? 'dim_' : '';
      const forma = { stairs: 'quartz_stairs', slab: 'quartz_slab', wall: 'diorite_wall', door: 'iron_door', trapdoor: 'iron_trapdoor', pane: 'white_stained_glass_pane', glass: 'white_stained_glass', rune: 'white_dye', present: 'white_shulker_box' }[m.split('_').at(-1)];
      const g = buscar([`${mod}:${tenue}white_${m}`, `${mod}:${m}_white`, /pumpkin|lantern/.test(m) && `minecraft:${m}`, `minecraft:white_${m}`, forma && `minecraft:${forma}`]);
      if (g && /pumpkin|lantern/.test(m)) { const d = Uint8Array.from(g.img.d); for (let i = 0; i < d.length; i += 4) { const l = 0.5 * d[i] + 0.4 * d[i + 1] + 0.1 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = Math.min(255, l * 1.5); } return tenir({ ...g, img: { ...g.img, d } }, c); }
      return g && tenir(g, c);
    }
    const q = ns === 'bibliocraft' ? /_(bookcase|potion_shelf|tool_rack|shelf|table|label|fancy_armor_stand|armor_stand)$/.exec(r) : null;
    const g = q ? buscar([`bibliocraft:oak_${q[1]}`]) : ns === 'productivebees' && /^advanced_.*_beehive$/.test(r) ? buscar(['productivebees:advanced_oak_beehive']) : ns === 'productivebees' && /^expansion_box_/.test(r) ? buscar(['productivebees:expansion_box_oak']) : null;
    return g && { img: g.img, plano: g.plano, fiel: false };
  }

  /** Dibujo compuesto de un objeto o null si no es de estos. Puede traer ya la imagen hecha ({img}). */
  const compuesto = (id, opciones = {}) => {
    const p = parecidos[id];
    if (p && Array.isArray(p)) { const g = plano(p.map(capa)); if (g) return g; }
    else if (p?.startsWith('cubo:')) { const tex = T(p.slice(5)); if (tex) return { ...I.cuboDe(tex), fiel: false }; }
    else if (p?.startsWith('azufre:')) return azufre(p.slice(7), opciones);
    else if (p && p !== id) { const r = I.objeto(p, opciones); if (r) return { img: r.img, plano: r.plano, fiel: false }; }
    const [ns, r] = partir(id);
    let q;
    switch (ns) {
      case 'theurgy':
        if ((q = /^alchemical_niter_(\w+)_(abundant|commond?|rare|precious)$/.exec(r))) { const m = q[2].replace('commond', 'common'); return tarro(true, T(`theurgy:item/niters/${q[1]}_${m}`) ?? I.objeto({ animals: 'minecraft:leather', crops: 'minecraft:wheat', earthen_matters: 'minecraft:dirt', logs: 'minecraft:oak_log', mobs: 'minecraft:rotten_flesh' }[q[1]] ?? 'minecraft:quartz')?.img, m, opciones.tam ?? 64); }
        if (r.startsWith('alchemical_sulfur_')) return azufre(origen(r.slice(18)), opciones);
        return null;
      case 'mysticalagriculture':
        if ((q = /^(\w+)_(essence|seeds)$/.exec(r))) { const c = cultivo(q[1]); if (c) return plano([capa(`${q[2] === 'seeds' ? c.textures?.seeds ?? 'mysticalagriculture:item/mystical_seeds' : c.textures?.essence ?? 'mysticalagriculture:item/essence_ingot'}#${String(c.color ?? 'ffffff').replace('#', '')}`)]); }
        return null;
      case 'silentgear': return T(`silentgear:item/${r}/main_generic_hc`) ? forja(r) : null;
      case 'immersiveengineering':
        if (r === 'revolver') return objeto3d('immersiveengineering:models/item/revolver.obj.ie', 'immersiveengineering:item/revolvers/revolver', [0, 0, -20], null, {}, /^(?:barrel|cylinder|frame)$/);
        return null;
      case 'modern_industrialization':
        if ((q = /^(?:(\w+)_)?(item|fluid)_pipe$/.exec(r))) return tubo(`modern_industrialization:block/pipes/${q[2]}`, hex(TINTES_LANA[q[1]] ?? 0xdddddd), 6);
        if ((q = /^(?:(\w+)_)?me_wire$/.exec(r))) return tubo('modern_industrialization:block/pipes/me', hex(TINTES_LANA[q[1]] ?? 0xb08cff), 4);
        return (q = /^(\w+)_cable$/.exec(r)) ? tubo('modern_industrialization:block/pipes/electricity', metal(q[1]), 5) : null;
      case 'draconicevolution': return r === 'draconium_chest' ? cofre(id, 'draconicevolution:block/draconium_chest') : draconico(r);
      case 'aquaculture': return r === 'neptunes_bounty' ? cofre(id, 'aquaculture:entity/tileentity/neptunes_bounty') : null;
      case 'ad_astra':
        if (/_globe$/.test(r)) { const g = M.geometria(`ad_astra:item/${r}`), b = M.geometria(`ad_astra:block/${r}`), c = M.geometria(`ad_astra:block/${r}_cube`); return b && c ? { caras: [...b.caras, ...c.caras], capas: [], display: g?.display ?? GUI([30, 225, 0], 0.625), luz: null, fiel: true } : null; }
        return null;
      case 'mob_grinding_utils': { const g = /tank/.test(r) && M.geometria('mob_grinding_utils:block/jumbo_tank'); return g && g.caras.length ? { ...g, fiel: r === 'jumbo_tank' } : null; }
      case 'easy_villagers': return r === 'villager' ? aldeano() : null;
      case 'supplementaries': return (q = /^flag_(\w+)$/.exec(r)) ? bandera(q[1]) : null;
      case 'forbidden_arcanus': { const t = /obsidian_skull$/.test(r) && T(`forbidden_arcanus:block/obsidian_skull/${r}`); return t ? { caras: formas.cabeza(t, { hoja: [t.w, t.h].map((v) => (t.w > 64 ? (v * 64) / t.w : v)), sombrero: t.h === t.w }), capas: [], display: GUI([30, 45, 0], 1), luz: null, fiel: true, encajar: 'siempre', margen: 0.06 } : null; }
    }
    return null;
  };
  return { compuesto, hermano };
}
