// Objetos que el juego dibuja con un modelo de entidad: forma en modelos-entidad.json, textura y postura aquí.
import fs from 'node:fs';
import { partir } from './recursos.mjs';
import { Matriz, caja } from './cajas.mjs';

// [objeto, modelos, textura, {giro, sin, base, capa}] · giro: cómo da la vuelta el juego al modelo ('x': 1,-1,-1 · 'z': -1,-1,1)
const ARMA = { giro: 'x' };
const CATACLISMO = [
  ['abyssal_egg', 'Abyssal_Egg', 'block'], ['altar_of_abyss', 'Altar_of_Abyss', 'block'], ['altar_of_amethyst', 'Altar_of_Amethyst', 'block'], ['altar_of_void', 'Altar_of_Void', 'block'], ['emp', 'EMP', 'block'],
  ['goddess_statue', 'Goddess_Statue', 'block'], ['mechanical_fusion_anvil', 'Mechanical_Anvil', 'block'], ['ancient_spear', 'Ancient_Spear', 'item'], ['coral_spear', 'Coral_Spear', 'item'], ['coral_bardiche', 'Coral_Bardiche', 'entity'],
  ['astrape', 'Astrape', 'item'], ['black_steel_targe', 'Black_Steel_Targe', 'item'], ['azure_sea_shield', 'Azure_Sea_Shield', 'item'], ['brontes', 'Brontes', 'item'], ['bulwark_of_the_flame', 'Bulwark_of_the_flame', 'item'], ['ceraunus', 'Ceraunus_Item', 'item'],
  ['cursed_bow', 'Cursed_Bow', 'item'], ['gauntlet_of_bulwark', 'Gauntlet_of_Bulwark', 'item'], ['gauntlet_of_guard', 'Gauntlet_of_Guard', 'item'], ['gauntlet_of_maelstrom', 'Gauntlet_of_Maelstrom', 'item'], ['the_incinerator', 'Incinerator', 'item'],
  ['infernal_forge', 'Infernal_Forge', 'item'], ['laser_gatling', 'Laser_Gatling', 'item'], ['meat_shredder', 'Meat_Shredder', 'item'], ['soul_render', 'Soul_render', 'item'], ['the_annihilator', 'The_Annihilator', 'item'], ['the_immolator', 'The_Immolator', 'item'],
  ['tidal_claws', 'Tidal_Claws', 'item'], ['void_forge', 'Void_Forge', 'item'],
].map(([id, m, c]) => [new RegExp(`^${id}$`), `${m}_Model`, `${c}/${id}`, ARMA]);

const TABLA = {
  ad_astra: [[/^tier_(\d)_rocket$/, 'RocketModel.createTier$1Layer', 'entity/rocket/tier_$1_rocket', { giro: 'z', postura: [15, 35, 0] }], [/^tier_1_rover$/, 'RoverModel', 'entity/rover/tier_1_rover', { giro: 'z' }]],
  mekanism: [
    [/^jetpack$/, 'ModelJetpack', '@render/jetpack', { giro: 'z' }], [/^jetpack_armored$/, ['ModelJetpack', 'ModelArmoredJetpack'], '@render/jetpack', { giro: 'z' }],
    [/^free_runners$/, 'ModelFreeRunners', '@render/free_runners', { giro: 'z' }], [/^free_runners_armored$/, ['ModelFreeRunners', 'ModelArmoredFreeRunners'], '@render/free_runners', { giro: 'z' }],
    [/^scuba_mask$/, 'ModelScubaMask', '@render/scuba_set', { giro: 'z' }], [/^scuba_tank$/, 'ModelScubaTank', '@render/scuba_set', { giro: 'z' }],
    [/^flamethrower$/, 'ModelFlamethrower', '@render/flamethrower', { giro: 'z' }], [/^atomic_disassembler$/, 'ModelAtomicDisassembler', '@render/atomic_disassembler', { giro: 'z' }],
  ],
  mekanismgenerators: [[/^wind_generator$/, 'ModelWindGenerator.createLayerDefinition', '@render/wind_generator', { giro: 'z' }]],
  cataclysm: [...CATACLISMO,
    [/^altar_of_fire$/, 'Altar_of_Fire_Model', 'block/altar_of_fire/altar_of_fire', ARMA], [/^boss_respawner$/, 'Boss_Respawn_Spawner_Model', 'block/boss_respawner', ARMA],
    [/^void_assault_shoulder_weapon$/, 'Wither_Assault_SHoulder_Weapon_Model', 'item/void_assualt_shoulder_weapon', ARMA], [/^wither_assault_shoulder_weapon$/, 'Wither_Assault_SHoulder_Weapon_Model', 'item/wither_assualt_shoulder_weapon', ARMA],
    [/^wrath_of_the_desert$/, 'Wrath_of_Desert_Model', 'item/wrath_of_desert', ARMA],
    [/^aptrgangr_head$/, 'AptrgangrHeadModel', 'entity/draugar/aptrgangr', { giro: 'z' }], [/^draugr_head$/, 'DraugrHeadModel', 'entity/draugar/draugr', { giro: 'z' }], [/^kobolediator_skull$/, 'KobolediatorHeadModel', 'entity/koboleton/kobolediator', { giro: 'z' }],
  ],
  iceandfire: [
    [/^deathworm_gauntlet_(\w+)$/, 'DeathWormGauntletModel', 'entity/deathworm/deathworm_$1', {}],
    ...['mushroom_red', 'mushroom_brown', 'oak', 'birch', 'spruce', 'dark_oak'].map((x, i) => [new RegExp(`^pixie_house_${x}$`), 'PixieHouseModel', `entity/pixie/house/pixie_house_${i}`, { giro: 'x' }]),
    [/^troll_weapon_(\w+)$/, 'TrollWeaponModel', 'entity/troll/weapon/weapon_$1', {}],
  ],
  twilightforest: [
    [/^quest_ram_trophy$/, 'QuestRamModel.createJappaTrophy', 'entity/questram', { giro: 'z', postura: [30, 45, 0] }], [/^brazier$/, 'BrazierModel', 'entity/brazier/brazier_lit', { giro: 'x' }], [/^firefly$/, 'FireflyModel', 'entity/firefly-tiny', { giro: 'x', sin: /glow/ }],
    [/^cicada$/, 'CicadaModel', 'entity/cicada-model', { giro: 'x' }], [/^moonworm$/, 'MoonwormModel', 'entity/moonworm', { giro: 'x' }], [/^keepsake_casket$/, 'KeepsakeCasketModel', 'entity/casket/keepsake_casket_0', { giro: 'x' }],
  ],
  powah: [[/^reactor_(\w+)$/, 'cubo', 'model/tile/reactor_block_$1', { giro: 'x' }]],
  mekmm: [[/^large_wind_generator$/, 'ModelLargeWindGenerator.createLayerDefinition', 'block/large_machine/large_wind_generator/base', { giro: 'z' }]],
  railcraft: [[/^(\w+)_steam_engine$/, 'SteamEngineModel', 'entity/steam_engine/$1', {}]],
  securitycraft: [[/^security_camera$/, 'SecurityCameraModel', 'entity/security_camera/security_camera', { giro: 'z' }]],
  stevescarts: [[/^modularcart$/, ['ModelHull', 'ModelWheel'], ['models/hullmodelstandard', 'models/wheelmodel'], { giro: 'x' }]],
};

export function crearPiezas(I) {
  const { M } = I;
  const modelos = JSON.parse(fs.readFileSync(new URL('../modelos-entidad.json', import.meta.url), 'utf8'));
  modelos.cubo = { hoja: [64, 32], c: [[0, 0, -8, -8, -8, 16, 16, 16, 0, 0]] };
  const textura = (ns, r) => {
    if (!r.startsWith('@')) return M.textura(`${ns}:${r}`);
    const clave = `${ns}:${r}`;
    if (!M.texturas.has(clave)) M.texturas.set(clave, M.archivoTextura(`assets/${ns}/${r.slice(1)}.png`));
    return M.texturas.get(clave);
  };

  function caras(nombre, tex, base, sin) {
    const m = modelos[nombre], r = [];
    if (!m || !tex) return r;
    const recorrer = (p, P) => {
      if (sin?.test(p.n ?? '')) return;
      const N = P.pieza(...(p.p ?? [0, 0, 0]), ...(p.g ?? [0, 0, 0]));
      for (const [u, v, x, y, z, w, h, d, f, e] of p.c ?? []) r.push(...caja(N, { tex, uv: [u, v], de: [x, y, z], tam: [w, h, d], inflar: f, espejo: !!e, hoja: m.hoja }));
      for (const h of p.h ?? []) recorrer(h, N);
    };
    recorrer(m, base);
    return r;
  }

  /** Geometría del objeto o null si no está en la tabla. */
  return (id, g) => {
    const [ns, ruta] = partir(id), regla = TABLA[ns]?.find(([re]) => re.test(ruta));
    if (!regla) return null;
    const [re, ms, ts, { giro, sin, postura } = {}] = regla, lista = [ms].flat(), tex = [ts].flat();
    let base = new Matriz().mover(0.5, 0.5, 0.5);
    if (giro === 'x') base = base.escalar(1, -1, -1); else if (giro === 'z') base = base.escalar(-1, -1, 1);
    const r = lista.flatMap((m, i) => caras(ruta.replace(re, m), textura(ns, ruta.replace(re, tex[i] ?? tex[0])), base, sin));
    // La postura del modelo vale para el giro; el tamaño se ajusta al hueco
    return r.length ? { caras: r, capas: [], display: postura ? { gui: { rotation: postura, translation: [0, 0, 0], scale: [1, 1, 1] } } : g?.display ?? {}, luz: g?.luz ?? null, fiel: true, encajar: 'siempre', margen: 0.03 } : null;
  };
}
