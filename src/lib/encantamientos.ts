// Qué hace cada encantamiento de ATM10 8.7. Los textos son propios; los niveles y los números salen de los
// archivos de cada mod y del config de Apotheosis, que sube el máximo de casi todos.
export type Medida = [que: string, valor: (n: number) => string];
export type Encantamiento = { id: string; nombre: string; icono: string; donde: string; max: number; normal: number; texto: string; medidas: Medida[]; top: boolean; malo: boolean; choca: string; sirve: Objeto[] };
type Tipo = 'armas' | 'distancia' | 'herramientas' | 'armadura' | 'escudo' | 'todo' | 'mods' | 'maldicion';

export const OBJETOS = [
  { id: 'sword', nombre: 'Espada', icono: 'i/minecraft:diamond_sword' },
  { id: 'axe', nombre: 'Hacha', icono: 'i/minecraft:diamond_axe' },
  { id: 'pickaxe', nombre: 'Pico', icono: 'i/minecraft:diamond_pickaxe' },
  { id: 'shovel', nombre: 'Pala', icono: 'i/minecraft:diamond_shovel' },
  { id: 'hoe', nombre: 'Azada', icono: 'i/minecraft:diamond_hoe' },
  { id: 'helmet', nombre: 'Casco', icono: 'i/minecraft:diamond_helmet' },
  { id: 'chestplate', nombre: 'Pechera', icono: 'i/minecraft:diamond_chestplate' },
  { id: 'leggings', nombre: 'Pantalones', icono: 'i/minecraft:diamond_leggings' },
  { id: 'boots', nombre: 'Botas', icono: 'i/minecraft:diamond_boots' },
  { id: 'shield', nombre: 'Escudo', icono: 'i/minecraft:shield' },
  { id: 'bow', nombre: 'Arco', icono: 'i/minecraft:bow' },
  { id: 'crossbow', nombre: 'Ballesta', icono: 'i/minecraft:crossbow' },
  { id: 'trident', nombre: 'Tridente', icono: 'i/minecraft:trident' },
  { id: 'mace', nombre: 'Maza', icono: 'i/minecraft:mace' },
  { id: 'shears', nombre: 'Tijeras', icono: 'i/minecraft:shears' },
  { id: 'fishing_rod', nombre: 'Caña de pescar', icono: 'i/minecraft:fishing_rod' },
] as const;
export type Objeto = (typeof OBJETOS)[number]['id'];
export type Grupo = Objeto | 'mods' | 'maldicion';
export const GRUPOS: { id: Grupo; nombre: string; icono: string }[] = [
  ...OBJETOS,
  { id: 'mods', nombre: 'Objetos de mods', icono: 'i/create:potato_cannon' },
  { id: 'maldicion', nombre: 'Maldiciones', icono: 'i/minecraft:wither_skeleton_skull' },
];
export const deGrupo = (g: Grupo) => ENCANTAMIENTOS.filter((x) => (g === 'maldicion' ? x.malo : g === 'mods' ? !x.sirve.length : x.sirve.includes(g)));

// A qué se le puede poner cada uno, según las etiquetas de objetos del juego y de todos los mods (* = a todo)
const SIRVE: [objetos: string, ids: string][] = [
  ['helmet', 'aqua_affinity respiration ad_astra_giselle_addon:space_breathing tombstone:spectral_conjurer'],
  ['sword axe mace', 'bane_of_arthropods smite deeperdarker:catalysis deeperdarker:sculk_smite dungeons_arise:discharge dungeons_arise:ensnaring dungeons_arise:lolths_curse evilcraft:life_stealing minecolonies:raider_damage_enchant occultism:fracture_soul'],
  ['helmet chestplate leggings boots', 'binding_curse blast_protection fire_protection projectile_protection protection thorns ars_additions:spellweave ars_elemental:curse_mana ars_nouveau:mana_boost ars_nouveau:mana_regen dungeons_arise:purification eternal_starlight:poisoning tombstone:blessing twilightforest:chill_aura twilightforest:fire_react'],
  ['mace', 'breach density wind_burst'],
  ['trident', 'channeling impaling loyalty riptide the_bumblezone:potent_poison'],
  ['boots', 'depth_strider feather_falling frost_walker soul_speed ad_astra_giselle_addon:gravity_normalizing apothic_enchanting:stable_footing tombstone:spectral_bite'],
  ['axe pickaxe shovel hoe shears', 'efficiency'],
  ['sword mace', 'fire_aspect'],
  ['bow', 'flame infinity power punch apothic_enchanting:endless_quiver evilcraft:poison_tip'],
  ['axe pickaxe shovel hoe', 'fortune silk_touch astralsorcery:scorching_heat'],
  ['sword', 'knockback looting sweeping_edge forbidden_arcanus:soul_looting reliquary:severing'],
  ['fishing_rod', 'luck_of_the_sea lure'],
  ['*', 'mending unbreaking vanishing_curse apothic_enchanting:life_mending ars_elemental:soulbound ars_nouveau:reactive evilcraft:breaking evilcraft:unusing evilcraft:vengeance tombstone:soulbound'],
  ['crossbow', 'multishot piercing quick_charge apothic_enchanting:crescendo_of_bolts dungeons_arise:voltaic_shot'],
  ['sword axe', 'sharpness apothic_enchanting:knowledge_of_the_ages apothic_enchanting:scavenger apothic_spawners:capturing draconicevolution:reaper eternal_starlight:fearless'],
  ['leggings', 'swift_sneak'],
  ['chestplate', 'ad_astra_giselle_addon:acid_rain_proof ad_astra_giselle_addon:space_fire_proof apothic_enchanting:berserkers_fury apothic_enchanting:icy_thorns tombstone:curse_of_bones'],
  ['pickaxe', 'quarryplus:quarry_pickaxe apothic_enchanting:boon_of_the_earth'],
  ['axe', 'apothic_enchanting:chainsaw'],
  ['shears', 'apothic_enchanting:chromatic apothic_enchanting:growth_serum apothic_enchanting:worker_exploitation'],
  ['hoe', 'apothic_enchanting:natures_blessing apothic_enchanting:tempting'],
  ['chestplate leggings', 'apothic_enchanting:rebounding'],
  ['shield', 'apothic_enchanting:reflective_defenses apothic_enchanting:shield_bash ars_elemental:mirror_shield'],
  ['hoe shears', 'botanypots:idle_hands'],
  ['sword shears', 'the_bumblezone:comb_cutter'],
  ['sword axe mace bow crossbow trident', 'tombstone:decrepitude tombstone:frostbite tombstone:incurable_wounds tombstone:magic_siphon tombstone:plague_bringer tombstone:ruthless_strike tombstone:sanctified'],
];
const sirveA = new Map(SIRVE.flatMap(([o, ids]) => ids.split(' ').map((id) => [id.includes(':') ? id : 'minecraft:' + id, (o === '*' ? OBJETOS.map((x) => x.id) : o.split(' ')) as Objeto[]] as const)));

const ROMANOS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function romano(n: number) { let r = ''; for (const [v, s] of ROMANOS) while (n >= v) { r += s; n -= v; } return r; }

const cifra = (x: number) => (Math.round(x * 10) / 10).toLocaleString('es-ES');
/** Valor que sube `paso` por nivel desde `base`, sin pasar de `tope` ni bajar de `suelo` */
const v = (base: number, paso: number, fin = '', antes = '', tope = Infinity, suelo = -Infinity) => (n: number) => antes + cifra(Math.max(suelo, Math.min(tope, base + paso * (n - 1)))) + fin;
const pct = (x: number, antes = '', tope = Infinity) => v(x, x, ' %', antes, tope);
const seg = (base: number, paso = base) => v(base, paso, ' s');

const DONDE: Record<string, [Tipo, string, string]> = {
  arma: ['armas', 'diamond_sword', 'Espada y hacha'], espada: ['armas', 'diamond_sword', 'Espada'], maza: ['armas', 'mace', 'Maza'], todas: ['armas', 'netherite_sword', 'Cualquier arma'],
  arco: ['distancia', 'bow', 'Arco'], ballesta: ['distancia', 'crossbow', 'Ballesta'], tridente: ['distancia', 'trident', 'Tridente'],
  util: ['herramientas', 'diamond_pickaxe', 'Pico, hacha, pala y azada'], pico: ['herramientas', 'diamond_pickaxe', 'Pico'], hacha: ['herramientas', 'diamond_axe', 'Hacha'], azada: ['herramientas', 'diamond_hoe', 'Azada'], tijeras: ['herramientas', 'shears', 'Tijeras'], cana: ['herramientas', 'fishing_rod', 'Caña de pescar'],
  armadura: ['armadura', 'diamond_chestplate', 'Las 4 piezas'], casco: ['armadura', 'diamond_helmet', 'Casco'], pechera: ['armadura', 'diamond_chestplate', 'Pechera'], pantalon: ['armadura', 'diamond_leggings', 'Pantalones'], botas: ['armadura', 'diamond_boots', 'Botas'],
  escudo: ['escudo', 'shield', 'Escudo'], todo: ['todo', 'anvil', 'Todo lo que se gasta'],
};
type Extra = { top?: 1; choca?: string; grupo?: Tipo; icono?: string; donde?: string };
const e = (id: string, nombre: string, sitio: string, max: number, normal: number, texto: string, medidas: Medida[] = [], x: Extra = {}): Encantamiento => {
  const [, icono, donde] = DONDE[sitio] ?? ['mods', 'enchanted_book', sitio];
  const clave = id.includes(':') ? id : 'minecraft:' + id;
  return { id: clave, nombre, malo: x.grupo === 'maldicion', sirve: sirveA.get(clave) ?? [], icono: 'i/' + (x.icono ?? 'minecraft:' + icono), donde: x.donde ?? donde, max, normal, texto, medidas, top: !!x.top, choca: x.choca ?? '' };
};
const DANO = 'los otros de daño extra (Smite, Bane of Arthropods…)';
const MALO: Extra = { grupo: 'maldicion' };

export const ENCANTAMIENTOS: Encantamiento[] = [
  // ---------- Espadas y otras armas ----------
  e('sharpness', 'Sharpness', 'arma', 9, 5, 'Más daño contra todo.', [['Daño extra', v(1, .5, '', '+')]], { top: 1 }),
  e('looting', 'Looting', 'espada', 8, 3, 'Los mobs sueltan más cosas y es más fácil que salga lo raro.', [['Objetos de más, hasta', v(1, 1, '', '+')]], { top: 1 }),
  e('smite', 'Smite', 'arma', 10, 5, 'Mucho más daño a los no muertos: zombis, esqueletos, Wither…', [['Daño extra', v(2.5, 2.5, '', '+')]], { choca: 'Bane of Arthropods y parecidos' }),
  e('bane_of_arthropods', 'Bane of Arthropods', 'arma', 10, 5, 'Mucho más daño a arañas, abejas y otros bichos, y los frena.', [['Daño extra', v(2.5, 2.5, '', '+')]], { choca: 'Smite y parecidos' }),
  e('sweeping_edge', 'Sweeping Edge', 'espada', 8, 3, 'El barrido de la espada hace más daño a los que están alrededor.', [['Daño a los de al lado', (n) => cifra(100 * n / (n + 1)) + ' %']]),
  e('fire_aspect', 'Fire Aspect', 'espada', 5, 2, 'Prende fuego a lo que golpeas. La carne sale ya cocinada.', [['Arde durante', seg(4)]]),
  e('knockback', 'Knockback', 'espada', 5, 2, 'Empuja más lejos a lo que golpeas.', [['Empuje', v(1, 1, '', '+')]]),
  e('tombstone:ruthless_strike', 'Ruthless Strike', 'todas', 13, 10, 'Tus golpes críticos hacen mucho más daño. Pega mientras caes de un salto.', [['Daño de los críticos', pct(15, '+')]], { top: 1 }),
  e('tombstone:sanctified', 'Sanctified', 'todas', 13, 10, 'Al golpear te curas poco a poco, y haces daño sagrado a los no muertos.', [['Regeneration durante', seg(1)]], { top: 1, choca: 'Decrepitude' }),
  e('tombstone:decrepitude', 'Decrepitude', 'todas', 13, 10, 'Quita al enemigo un porcentaje de su vida poco a poco.', [['Dura', seg(2)]], { choca: 'Sanctified' }),
  e('tombstone:frostbite', 'Frostbite', 'todas', 13, 10, 'Congela al enemigo y le va haciendo daño.', [['Dura', seg(5, 1)]], { choca: 'Fire Aspect' }),
  e('tombstone:incurable_wounds', 'Incurable Wounds', 'todas', 13, 10, 'El enemigo se cura menos. Útil contra jefes que se regeneran.', [['Dura', seg(5, 2)]]),
  e('tombstone:magic_siphon', 'Magic Siphon', 'todas', 13, 10, 'Robas un efecto bueno al enemigo que golpeas.', [['Te dura', seg(30)]], { choca: 'Plague Bringer' }),
  e('tombstone:plague_bringer', 'Plague Bringer', 'todas', 13, 10, 'Pone un efecto malo al azar al enemigo.', [['Dura', seg(2)]], { choca: 'Magic Siphon' }),
  e('evilcraft:life_stealing', 'Life Stealing', 'arma', 6, 3, 'Te cura una parte del daño que haces.', [], { top: 1 }),
  e('apothic_enchanting:scavenger', 'Scavenger', 'arma', 3, 3, 'El mob puede soltar todo su botín dos veces.', [['Probabilidad', pct(2.5)]]),
  e('apothic_spawners:capturing', 'Capturing', 'arma', 7, 3, 'El mob puede soltar su huevo de spawn.', [['Probabilidad', pct(.5)]], { top: 1 }),
  e('apothic_enchanting:knowledge_of_the_ages', 'Knowledge of the Ages', 'arma', 3, 3, 'Convierte el botín en experiencia. Ojo: pierdes los objetos.', [['XP por objeto', v(25, 25)]]),
  e('density', 'Density', 'maza', 10, 5, 'Cuanto más alto caes, más daño hace el golpe de maza.', [['Daño por bloque caído', v(.5, .5, '', '+')]], { choca: 'Breach, ' + DANO }),
  e('breach', 'Breach', 'maza', 8, 4, 'La armadura del enemigo protege menos.', [['Armadura que ignora', pct(15, '', 100)]], { choca: 'Density, ' + DANO }),
  e('wind_burst', 'Wind Burst', 'maza', 8, 3, 'Al acertar cayendo, sales disparado hacia arriba para volver a golpear.'),
  e('deeperdarker:sculk_smite', 'Sculk Smite', 'arma', 10, 5, 'Más daño a los mobs de sculk, incluido el Warden.', [['Daño extra', v(2.5, 2.5, '', '+')]], { choca: DANO }),
  e('deeperdarker:catalysis', 'Catalysis', 'arma', 5, 3, 'Al matar un mob, el sculk se extiende alrededor. Sirve para conseguir sculk.'),
  e('draconicevolution:reaper', 'Reaper', 'arma', 9, 5, 'Más fácil que el mob suelte su alma, para los spawners de Draconic Evolution.'),
  e('occultism:fracture_soul', 'Fracture Soul', 'arma', 20, 5, 'El mob puede soltar un fragmento de su alma, para Occultism.'),
  e('forbidden_arcanus:soul_looting', 'Soul Looting', 'espada', 8, 3, 'Al matar puede aparecer un alma perdida de Forbidden & Arcanus.', [['Probabilidad', pct(5)]]),
  e('reliquary:severing', 'Severing', 'espada', 9, 5, 'Más fácil conseguir los objetos raros que Reliquary saca de los mobs.'),
  e('dungeons_arise:discharge', 'Discharge', 'arma', 5, 3, 'Al golpear ganas velocidad. Cuando llegas al máximo, explota y te daña a ti también.', [['Probabilidad de acelerar', pct(15)]]),
  e('dungeons_arise:ensnaring', 'Ensnaring', 'arma', 6, 4, 'Puede dejar clavado al enemigo y sacar colmillos del suelo.', [['Probabilidad', v(10, 10, ' %', '', 50)]]),
  e('eternal_starlight:fearless', 'Fearless', 'arma', 6, 2, 'Empujas más y te lanzas hacia el enemigo al golpear.', [['Empuje', v(.5, .5, '', '+')]]),
  e('minecolonies:raider_damage_enchant', "Raider's Bane", 'arma', 6, 2, 'Más daño a los asaltantes de MineColonies. El nivel I no suma nada.', [['Daño', v(100, 20, ' %')]]),
  e('farmersdelight:backstabbing', 'Backstabbing', 'Cuchillo', 8, 3, "Más daño si atacas por la espalda con un cuchillo de Farmer's Delight.", [['Daño por la espalda', v(1.4, .2, '', '×')]], { grupo: 'armas', icono: 'farmersdelight:diamond_knife' }),

  // ---------- Arco, ballesta y tridente ----------
  e('power', 'Power', 'arco', 9, 5, 'Las flechas hacen más daño.', [['Daño de la flecha', pct(25, '+')]], { top: 1 }),
  e('infinity', 'Infinity', 'arco', 1, 1, 'Flechas normales infinitas, mientras lleves una encima.', [], { choca: 'Mending' }),
  e('apothic_enchanting:endless_quiver', 'Endless Quiver', 'arco', 1, 1, 'Como Infinity, pero con todas las flechas: también las de poción.', [], { top: 1, choca: 'Infinity' }),
  e('flame', 'Flame', 'arco', 1, 1, 'Las flechas prenden fuego.'),
  e('punch', 'Punch', 'arco', 5, 2, 'Las flechas empujan más.', [['Empuje', v(1, 1, '', '+')]]),
  e('evilcraft:poison_tip', 'Poison Tip', 'arco', 7, 3, 'Las flechas envenenan. No afecta a los no muertos.', [['Dura, hasta', seg(40, 20)]]),
  e('multishot', 'Multishot', 'ballesta', 1, 1, 'Dispara 3 flechas a la vez y gasta solo 1.', [], { choca: 'Piercing' }),
  e('piercing', 'Piercing', 'ballesta', 8, 4, 'La flecha atraviesa enemigos y escudos.', [['Enemigos que atraviesa', v(1, 1)]], { choca: 'Multishot' }),
  e('quick_charge', 'Quick Charge', 'ballesta', 5, 3, 'La ballesta se carga antes. Con nivel V, al instante.', [['Tarda en cargar', (n) => (Math.max(0, 1.25 - .25 * n)).toLocaleString('es-ES') + ' s']], { top: 1 }),
  e('apothic_enchanting:crescendo_of_bolts', 'Crescendo of Bolts', 'ballesta', 5, 5, 'Varios disparos con una sola carga.', [['Disparos de más', v(1, 1, '', '+')]], { top: 1 }),
  e('dungeons_arise:voltaic_shot', 'Voltaic Shot', 'ballesta', 1, 1, 'La flecha vuela recta y explota al dar.'),
  e('loyalty', 'Loyalty', 'tridente', 9, 3, 'El tridente vuelve solo a tu mano. Más nivel, más rápido.', [], { top: 1, choca: 'Riptide' }),
  e('impaling', 'Impaling', 'tridente', 10, 5, 'Más daño a los mobs del agua, como los Guardian.', [['Daño extra', v(2.5, 2.5, '', '+')]], { choca: DANO }),
  e('riptide', 'Riptide', 'tridente', 9, 3, 'Al lanzarlo sales volando con él. Solo en el agua o con lluvia.', [], { choca: 'Loyalty y Channeling' }),
  e('channeling', 'Channeling', 'tridente', 1, 1, 'Si hay tormenta, cae un rayo sobre lo que golpeas.', [], { choca: 'Riptide' }),

  // ---------- Herramientas ----------
  e('efficiency', 'Efficiency', 'util', 9, 5, 'Picas más rápido.', [['Velocidad extra', (n) => '+' + cifra(n * n + 1)]], { top: 1 }),
  e('fortune', 'Fortune', 'util', 8, 3, 'Más diamantes, carbón y demás de cada mena.', [['De media por mena', (n) => '×' + cifra(1 / (n + 2) + (n + 1) / 2)]], { top: 1, choca: 'Silk Touch' }),
  e('silk_touch', 'Silk Touch', 'util', 1, 1, 'Coges el bloque entero: menas, cristal, hielo, sculk…', [], { top: 1, choca: 'Fortune' }),
  e('apothic_enchanting:boon_of_the_earth', 'Boon of the Earth', 'pico', 5, 5, 'Al picar piedra normal pueden salir menas.', [['En piedra y Netherrack', pct(1)], ['En Deepslate', pct(1.5)]]),
  e('astralsorcery:scorching_heat', 'Scorching Heat', 'util', 1, 1, 'Lo que picas sale ya fundido. Es de Astral Sorcery.', [], { choca: 'Silk Touch' }),
  e('quarryplus:quarry_pickaxe', 'Quarry Enchantment', 'pico', 1, 1, 'Es de QuarryPlus: da al pico funciones de cantera.'),
  e('apothic_enchanting:chainsaw', 'Chainsaw', 'hacha', 1, 1, 'Talas el árbol entero de una vez.', [], { top: 1 }),
  e('apothic_enchanting:natures_blessing', "Nature's Blessing", 'azada', 7, 3, 'La azada hace crecer los cultivos, como el Bone Meal.', [['Durabilidad por uso', v(5, -1, '', '', Infinity, 1)]]),
  e('apothic_enchanting:tempting', 'Temptation', 'azada', 1, 1, 'Los animales de granja te siguen mientras la llevas en la mano.'),
  e('apothic_enchanting:worker_exploitation', 'Worker Exploitation', 'tijeras', 1, 1, 'El doble de lana, pero la oveja se hace daño.'),
  e('apothic_enchanting:growth_serum', 'Growth Serum', 'tijeras', 1, 1, 'La mitad de las veces, la lana vuelve a crecer al momento.'),
  e('apothic_enchanting:chromatic', 'Chromatic Aberration', 'tijeras', 1, 1, 'La lana sale de un color al azar.'),
  e('luck_of_the_sea', 'Luck of the Sea', 'cana', 8, 3, 'Más tesoros y menos basura al pescar.', [], { top: 1 }),
  e('lure', 'Lure', 'cana', 8, 3, 'Los peces pican antes.', [['Espera', v(5, 5, ' s', '−')]]),

  // ---------- Armadura ----------
  e('protection', 'Protection', 'armadura', 8, 4, 'Menos daño de casi todo. Las 4 piezas se suman, con un tope del 85 %.', [['Cada pieza quita', pct(2.5)], ['Con las 4 piezas', pct(10, '', 85)]], { top: 1 }),
  e('fire_protection', 'Fire Protection', 'armadura', 9, 4, 'Menos daño de fuego y lava, y ardes menos tiempo.', [['Cada pieza quita', pct(5)]], { choca: 'las otras protecciones especiales' }),
  e('blast_protection', 'Blast Protection', 'armadura', 9, 4, 'Menos daño y menos empuje de las explosiones.', [['Cada pieza quita', pct(5)]], { choca: 'las otras protecciones especiales' }),
  e('projectile_protection', 'Projectile Protection', 'armadura', 11, 4, 'Menos daño de flechas y otros proyectiles.', [['Cada pieza quita', pct(5)]], { choca: 'las otras protecciones especiales' }),
  e('thorns', 'Thorns', 'armadura', 5, 3, 'Quien te pega puede hacerse daño. Gasta la armadura.', [['Probabilidad', pct(15)], ['Daño', () => 'de 1 a 5']]),
  e('twilightforest:fire_react', 'Fire React', 'armadura', 8, 3, 'Quien te pega puede arder.', [['Probabilidad', pct(15, '', 100)], ['Arde durante', seg(2, 3)]], { choca: 'Thorns y Chill Aura' }),
  e('twilightforest:chill_aura', 'Chill Aura', 'armadura', 8, 3, 'Quien te pega puede quedarse congelado 10 segundos.', [['Probabilidad', pct(15, '', 100)]], { choca: 'Thorns y Fire React' }),
  e('eternal_starlight:poisoning', 'Poisoning', 'armadura', 8, 4, 'Envenena a quien te hace daño.'),
  e('tombstone:blessing', 'Blessing', 'armadura', 13, 10, 'Al recibir un golpe puedes ganar un efecto bueno.', [['Probabilidad', pct(1)], ['Dura', seg(2)]]),
  e('dungeons_arise:purification', 'Purification', 'armadura', 4, 3, 'Te quita el veneno y el Wither al poco de tenerlos, con una onda que daña a los de cerca.'),
  e('ars_nouveau:mana_boost', 'Mana Boost', 'armadura', 7, 3, 'Más maná máximo para Ars Nouveau.', [['Maná por pieza', v(25, 25, '', '+')]], { top: 1 }),
  e('ars_nouveau:mana_regen', 'Mana Regen', 'armadura', 7, 3, 'El maná de Ars Nouveau se recupera antes.', [['Recuperación por pieza', v(2, 2, '', '+')]], { top: 1 }),
  e('ars_additions:spellweave', 'Spellweave', 'armadura', 27, 3, 'Abre un hueco para un hilo de Ars Nouveau en una armadura que no es de Ars, incluida la de Allthemodium, Vibranium y Unobtainium.', [['Nivel del hueco', (n) => String([1, 2, 3, 4, 4][n - 1] ?? 5)]]),
  e('respiration', 'Respiration', 'casco', 7, 3, 'Aguantas más bajo el agua.', [['Aire para', seg(30, 15)]], { top: 1 }),
  e('aqua_affinity', 'Aqua Affinity', 'casco', 1, 1, 'Picas bajo el agua a velocidad normal.', [], { top: 1 }),
  e('tombstone:spectral_conjurer', 'Spectral Conjurer', 'casco', 13, 10, 'Al recibir un golpe puede aparecer un lobo fantasma que te defiende.', [['Probabilidad', pct(5)], ['Se queda', seg(5)]]),
  e('ad_astra_giselle_addon:space_breathing', 'Space Breathing', 'casco', 1, 1, 'Respiras en los planetas de Ad Astra. Necesitas una Oxygen Can encima.'),
  e('ad_astra_giselle_addon:space_fire_proof', 'Space Fire Proof', 'pechera', 1, 1, 'No ardes en los planetas calientes de Ad Astra. Gasta energía o durabilidad.'),
  e('ad_astra_giselle_addon:acid_rain_proof', 'Acid Rain Proof', 'pechera', 1, 1, 'La lluvia ácida de Ad Astra no te hace daño. Gasta energía o durabilidad.'),
  e('apothic_enchanting:rebounding', 'Rebounding', 'pechera', 5, 3, 'Quien te pega de cerca sale volando.', [], { donde: 'Pechera y pantalones' }),
  e('apothic_enchanting:icy_thorns', 'Icy Thorns', 'pechera', 5, 3, 'Quien te pega se queda lento.', [['Probabilidad', v(50, 50, ' %', '', 100)]], { choca: 'Thorns' }),
  e('tombstone:curse_of_bones', 'Curse of Bones', 'pechera', 13, 10, 'Pese al nombre es bueno: a veces te da un escudo de huesos que devuelve daño.', [['Probabilidad', pct(2)], ['Dura', seg(5, 2)]]),
  e('swift_sneak', 'Swift Sneak', 'pantalon', 5, 3, 'Caminas más rápido agachado. Perfecto para una Ancient City.', [['Velocidad agachado', v(45, 15, ' %', '', 100)]], { top: 1 }),
  e('feather_falling', 'Feather Falling', 'botas', 11, 4, 'Menos daño al caer.', [['Quita', pct(7.5)]], { top: 1 }),
  e('depth_strider', 'Depth Strider', 'botas', 7, 3, 'Te mueves más rápido por el agua. Desde el nivel III ya no mejora.', [['Freno del agua que quita', (n) => cifra(Math.min(100, 100 * n / 3)) + ' %']], { choca: 'Frost Walker' }),
  e('frost_walker', 'Frost Walker', 'botas', 7, 2, 'Congela el agua que pisas. Tampoco te queman los Magma Block.', [['Radio del hielo', v(3, 1, ' bloques')]], { choca: 'Depth Strider' }),
  e('soul_speed', 'Soul Speed', 'botas', 7, 3, 'Corres más sobre Soul Sand y Soul Soil. Gasta las botas.', [['Velocidad', v(40.5, 10.5, ' %', '+')]]),
  e('apothic_enchanting:stable_footing', 'Stable Footing', 'botas', 1, 1, 'Picas a velocidad normal mientras vuelas.', [], { top: 1 }),
  e('tombstone:spectral_bite', 'Spectral Bite', 'botas', 13, 10, 'Al recibir un golpe puedes soltar un ataque alrededor.', [['Probabilidad', pct(5)], ['Daño', v(1, 1)]]),
  e('ad_astra_giselle_addon:gravity_normalizing', 'Gravity Normalizing', 'botas', 1, 1, 'Gravedad como la del Overworld en los planetas de Ad Astra.'),

  // ---------- Escudo ----------
  e('apothic_enchanting:reflective_defenses', 'Reflective Defenses', 'escudo', 7, 5, 'Al bloquear, puede devolver parte del daño.', [['Probabilidad', v(15, 10, ' %')], ['Daño que devuelve', pct(15)]], { top: 1 }),
  e('apothic_enchanting:shield_bash', 'Shield Bash', 'escudo', 7, 4, 'Puedes pegar con el escudo. Lo gasta bastante.', [['Daño extra', v(3.5, 3.5, '', '+')]], { choca: DANO }),
  e('ars_elemental:mirror_shield', 'Spell Reflection', 'escudo', 7, 3, 'Puede devolver los hechizos que te lanzan. Con nivel IV, siempre.', [['Probabilidad', pct(25, '', 100)]]),

  // ---------- Casi cualquier objeto ----------
  e('mending', 'Mending', 'todo', 1, 1, 'La experiencia que coges repara el objeto: 2 de durabilidad por punto. Solo sale en la mesa con la Deepshelf of Arcane Treasures.', [], { top: 1, choca: 'Infinity y Life-Mending' }),
  e('unbreaking', 'Unbreaking', 'todo', 8, 3, 'Se gasta mucho más despacio.', [['Las herramientas duran', v(2, 1, '', '×')], ['La armadura dura', (n) => '×' + cifra(1 / (1 - 2 * n / (5 + 5 * n)))]], { top: 1 }),
  e('tombstone:soulbound', 'Tombstone Soulbound', 'todo', 1, 1, 'No pierdes el objeto al morir. Es el de Corail Tombstone.', [], { top: 1, choca: 'Curse of Vanishing' }),
  e('evilcraft:unusing', 'Unusing', 'todo', 1, 1, 'Cuando le queda 1 de durabilidad deja de funcionar, así no se rompe.'),
  e('ars_nouveau:reactive', 'Reactive', 'todo', 8, 4, 'Lanza el hechizo de Ars Nouveau que le grabes, al usar el objeto o al recibir daño.', [['Probabilidad', pct(25, '', 100)]], { donde: 'Cualquier objeto' }),

  // ---------- Objetos propios de un mod ----------
  e('ars_elemental:soulbound', 'Soulbound', 'todo', 1, 1, 'No pierdes el objeto al morir. Es el de Ars Elemental.', [], { top: 1 }),
  e('create:capacity', 'Capacity', 'Backtank (Create)', 6, 3, 'El tanque de aire comprimido guarda más aire.', [], { icono: 'create:copper_backtank' }),
  e('create:potato_recovery', 'Potato Recovery', 'Potato Cannon (Create)', 6, 3, 'A veces el disparo no gasta la patata.', [], { icono: 'create:potato_cannon' }),
  e('deeperdarker:reverberation', 'Reverberation', 'Sonorous Staff', 8, 3, 'El rayo sónico llega más lejos.', [], { icono: 'deeperdarker:sonorous_staff' }),
  e('deeperdarker:volume', 'Volume', 'Sonorous Staff', 9, 4, 'El rayo sónico hace más daño.', [], { icono: 'deeperdarker:sonorous_staff' }),
  e('mysticalagriculture:mystical_enlightenment', 'Mystical Enlightenment', 'Armas de esencia', 9, 5, 'El Wither y el Ender Dragon sueltan Cognizant Dust.', [], { icono: 'mysticalagriculture:supremium_sword' }),
  e('mysticalagriculture:soul_siphoner', 'Soul Siphoner', 'Soulium Dagger', 9, 5, 'Más almas por cada mob que matas.', [['Almas', pct(10, '+')]], { icono: 'mysticalagriculture:soulium_dagger' }),
  e('railcraft:wrecking', 'Wrecking', 'Crowbar (Railcraft)', 9, 5, 'La palanca hace más daño.', [], { icono: 'railcraft:diamond_crowbar' }),
  e('railcraft:implosion', 'Implosion', 'Crowbar (Railcraft)', 10, 5, 'Más daño a los Creeper.', [['Daño extra', v(2.5, 2.5, '', '+')]], { icono: 'railcraft:diamond_crowbar' }),
  e('railcraft:destruction', 'Destruction (Railcraft)', 'Crowbar (Railcraft)', 7, 3, 'Desmonta vías en una zona más grande.', [], { icono: 'railcraft:diamond_crowbar' }),
  e('railcraft:smack', 'Smack', 'Crowbar (Railcraft)', 9, 4, 'Empuja más fuerte los trenes.', [], { icono: 'railcraft:diamond_crowbar' }),
  e('twilightforest:destruction', 'Destruction (Twilight Forest)', 'Block and Chain', 8, 3, 'La bola rompe bloques más duros, pero hace menos daño.', [['Daño', v(1.5, 1.5, '', '−')]], { icono: 'twilightforest:block_and_chain' }),
  e('twilightforest:renewal', 'Renewal', 'Cetros de Twilight Forest', 1, 1, 'El cetro se recarga solo si llevas lo que necesita.', [], { icono: 'twilightforest:lifedrain_scepter' }),
  e('undergarden:longevity', 'Longevity', 'Slingshot (Undergarden)', 7, 3, 'El tirachinas dura más.', [], { icono: 'undergarden:slingshot' }),
  e('undergarden:ricochet', 'Ricochet', 'Slingshot (Undergarden)', 7, 3, 'Los proyectiles rebotan en los bloques.', [], { icono: 'undergarden:slingshot', choca: 'Self Sling' }),
  e('undergarden:self_sling', 'Self Sling', 'Slingshot (Undergarden)', 1, 1, 'El tirachinas te lanza a ti. Tienes que estar en el suelo.', [], { icono: 'undergarden:slingshot', choca: 'Ricochet' }),
  e('supplementaries:stasis', 'Stasis', 'Slingshot (Supplementaries)', 1, 1, 'Los disparos vuelan rectos, sin caer.', [], { icono: 'supplementaries:slingshot' }),
  e('supplementaries:carousel', 'Carousel', 'Quiver y Lunch Basket', 1, 1, 'Pasa a la siguiente flecha o comida después de cada uso.', [], { icono: 'supplementaries:quiver', choca: 'Whimsy' }),
  e('supplementaries:whimsy', 'Whimsy', 'Quiver y Lunch Basket', 1, 1, 'Elige flecha o comida al azar.', [], { icono: 'supplementaries:quiver', choca: 'Carousel' }),
  e('the_bumblezone:comb_cutter', 'Comb Cutter', 'Tijeras y espadas', 3, 2, 'Rompes panales y cera más rápido, y las colmenas dan el doble.', [], { icono: 'minecraft:honeycomb' }),
  e('the_bumblezone:hive_lifeline', 'Hive Lifeline', 'Armadura de abeja', 1, 1, 'El daño que recibes se lo lleva una abeja cercana.', [], { icono: 'minecraft:bee_spawn_egg' }),
  e('the_bumblezone:neurotoxins', 'Neurotoxins', 'Armas de The Bumblezone', 13, 2, 'Puede paralizar al enemigo. Falla más cuanta más vida tenga.', [['Parálisis, hasta', seg(5)]], { icono: 'the_bumblezone:stinger_spear' }),
  e('the_bumblezone:potent_poison', 'Potent Poison', 'Armas de The Bumblezone', 11, 3, 'Envenena más tiempo y con más fuerza.', [], { icono: 'the_bumblezone:stinger_spear' }),
  e('eternal_starlight:abyssal_touch', 'Abyssal Touch', 'Látigo (Eternal Starlight)', 6, 2, 'Prende al enemigo con fuego abisal.', [['Arde durante', seg(5)]]),
  e('eternal_starlight:swift_lash', 'Swift Lash', 'Látigo (Eternal Starlight)', 9, 5, 'El látigo ataca más rápido.', [['Velocidad de ataque', v(.2, .2, '', '+')]]),
  e('eternal_starlight:gathering', 'Gathering', 'Bumerán (Eternal Starlight)', 6, 2, 'El bumerán recoge los objetos por donde pasa.', [['Radio extra', v(1, .75, ' bloques')]]),
  e('eternal_starlight:homing', 'Homing', 'Bumerán (Eternal Starlight)', 7, 3, 'El bumerán persigue a los enemigos.'),
  e('eternal_starlight:precision', 'Precision', 'Bumerán (Eternal Starlight)', 9, 5, 'El bumerán puede hacer críticos.', [['Probabilidad', pct(16, '', 100)]]),
  e('eternal_starlight:fertile', 'Fertile', 'Lanzasemillas (Eternal Starlight)', 7, 3, 'Lanza más semillas de golpe.', [['Semillas', v(2, 2, '', '+')]]),
  e('eternal_starlight:glacial_sowing', 'Glacial Sowing', 'Lanzasemillas (Eternal Starlight)', 6, 2, 'Las semillas congelan.', [['Dura', seg(4)]], { choca: 'Overheat' }),
  e('eternal_starlight:overheat', 'Overheat', 'Lanzasemillas (Eternal Starlight)', 6, 2, 'Las semillas salen ardiendo.', [], { choca: 'Glacial Sowing' }),
  e('eternal_starlight:soul_snatcher', 'Soul Snatcher', 'Chain of Souls', 5, 3, 'La cadena hace más daño.', [['Daño extra', v(.5, .5, '', '+')]]),
  e('eternal_starlight:tracing', 'Tracing', 'Chain of Souls', 6, 2, 'El enemigo brilla y lo ves a través de las paredes.', [['Dura', seg(4.5, 2.5)]]),
  e('eternal_starlight:tearing', 'Tearing', 'Pungency Fruit Spear', 1, 1, 'La lanza hace llorar al enemigo (efecto Teary).'),

  // ---------- Maldiciones y pegas ----------
  e('binding_curse', 'Curse of Binding', 'armadura', 1, 1, 'Una vez puesto, no te lo puedes quitar hasta que mueras o se rompa.', [], { ...MALO, donde: 'Lo que te pones' }),
  e('vanishing_curse', 'Curse of Vanishing', 'todo', 1, 1, 'El objeto desaparece si mueres.', [], MALO),
  e('evilcraft:breaking', 'Curse of Breaking', 'todo', 8, 3, 'Se gasta más deprisa.', [], MALO),
  e('evilcraft:vengeance', 'Curse of Vengeance', 'todo', 8, 3, 'Al usarlo pueden aparecer espíritus que te atacan.', [], MALO),
  e('ars_elemental:curse_mana', 'Mana Seal', 'armadura', 1, 1, 'Te bloquea una cuarta parte del maná mientras lo llevas.', [], MALO),
  e('dungeons_arise:lolths_curse', 'Curse of Lolth', 'arma', 1, 1, 'A veces te cura al golpear, pero del enemigo pueden salir arañas y te daña si pegas a un bicho.', [], MALO),
  e('apothic_enchanting:berserkers_fury', "Berserker's Fury", 'pechera', 3, 3, 'Al recibir daño pierdes vida, pero ganas Resistance, Strength y Speed 25 segundos. Vuelve a los 45.', [['Nivel de los efectos', (n) => romano(n)]], MALO),
  e('apothic_enchanting:life_mending', 'Life-Mending', 'todo', 3, 3, 'Lo que te curas se gasta en reparar el objeto, así que tú no te curas.', [['Durabilidad por punto de vida', (n) => cifra(2 ** (n - 1))]], { ...MALO, choca: 'Mending' }),
  e('botanypots:idle_hands', 'Curse of Idle Hands', 'util', 1, 1, 'No te sirve en la mano, pero no se gasta dentro de una Botany Pot.', [], { ...MALO, donde: 'Herramientas de cosechar' }),
];

const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const indice = ENCANTAMIENTOS.map((x) => ({ x, nombre: plano(x.nombre), todo: plano([x.nombre, x.donde, x.texto, ...(x.sirve.length < OBJETOS.length ? OBJETOS.filter((o) => x.sirve.includes(o.id)).map((o) => o.nombre) : [])].join(' ')) }));
export function buscarEncantamientos(q: string, soloNombre = false) {
  const t = plano(q.trim()).split(/\s+/);
  return indice.filter((f) => t.every((p) => (soloNombre ? f.nombre : f.todo).includes(p))).map((f) => f.x);
}
