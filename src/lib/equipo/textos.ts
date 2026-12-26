// Cómo se enseña cada número del equipo
import type { Atributo, FichaAtributo, Hueco, Mejora } from './motor';

const cifra = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const signo = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + cifra(Math.abs(n));
const legible = (a: string) => a.split(':').pop()!.split('.').pop()!.replace(/_/g, ' ');
export const nombreAtributo = (f: FichaAtributo | undefined, a: string) => f?.nombre ?? legible(a);
/** Un total: «83,4» o «35 %» */
export const valorDe = (f: FichaAtributo | undefined, n: number) => (f?.formato === 'sino' ? (n > 0 ? 'Sí' : 'No') : f?.formato === 'porcentaje' ? cifra(n * 100 * (f.escala ?? 1)) + ' %' : cifra(n));
/** Lo que suma algo: «+12», «+60 %» o «×1,6» según cómo cuenta el juego */
export function aporte(f: FichaAtributo | undefined, x: { n: number; op: Atributo['op'] }) {
  if (x.op !== 'suma') return signo(x.n * 100) + ' %' + (x.op === 'total' ? ' del total' : '');
  return f?.formato === 'porcentaje' ? signo(x.n * 100 * (f.escala ?? 1)) + ' %' : signo(x.n);
}
/** Varios atributos en una línea; si son un montón con la misma cifra, es «a todas las estadísticas» */
export const lineaAtributos = (fichas: Record<string, FichaAtributo>, l: Atributo[] = []) => (l.length > 8 && l.every((x) => x.n === l[0].n && x.op === l[0].op) ? `${signo(l[0].n * 100)} % a todas las estadísticas` : l.map((x) => lineaAtributo(fichas, x)).join(', '));
export const lineaAtributo = (fichas: Record<string, FichaAtributo>, x: Atributo) => fichas[x.a]?.formato === 'sino' ? fichas[x.a].nombre : `${aporte(fichas[x.a], x)} ${nombreAtributo(fichas[x.a], x.a)}`;

export const TIPOS_MEJORA: Record<string, { nombre: string; uno: string; icono: string }> = {
  hilos: { nombre: 'Hilos (threads)', uno: 'Hilo', icono: 'i/ars_nouveau:blank_thread' },
  hechizo: { nombre: 'Hechizo grabado', uno: 'Hechizo', icono: 'i/irons_spellbooks:scroll' },
  orbes: { nombre: 'Upgrade Orbs', uno: 'Orbe', icono: 'i/irons_spellbooks:upgrade_orb' },
  'modulos-meka': { nombre: 'Módulos de MekaSuit', uno: 'Módulo', icono: 'i/mekanism:module_base' },
  'tarjetas-aae': { nombre: 'Tarjetas cuánticas', uno: 'Tarjeta', icono: 'i/advanced_ae:quantum_upgrade_base' },
  'mejoras-pnc': { nombre: 'Mejoras neumáticas', uno: 'Mejora', icono: 'i/pneumaticcraft:armor_upgrade' },
  'mejoras-jdt': { nombre: 'Mejoras de Just Dire Things', uno: 'Mejora', icono: 'i/justdirethings:upgrade_blank' },
  augments: { nombre: 'Augments', uno: 'Augment', icono: 'i/mysticalagriculture:unattuned_augment' },
  'partes-sg': { nombre: 'Partes de Silent Gear', uno: 'Parte', icono: 'i/silentgear:blueprint_paper' },
  'modificadores-fa': { nombre: 'Modificadores', uno: 'Modificador', icono: 'i/forbidden_arcanus:draco_arcanus_chestplate' },
  'modulos-de': { nombre: 'Módulos de Draconic', uno: 'Módulo', icono: 'i/draconicevolution:item_draconium_energy' },
  modificador: { nombre: "Modificadores de Traveller's Gear", uno: 'Modificador', icono: 'i/twilightforest:travellers_goggles' },
  accesorio: { nombre: 'Colgantes', uno: 'Colgante', icono: 'i/eternal_starlight:crescent_pendant' },
  'hellforged-nv': { nombre: 'Hellforged', uno: 'Mejora', icono: 'i/neovitae:ingot_hellforged' },
  'mejoras-nv': { nombre: 'Mejoras de Neo Vitae', uno: 'Mejora', icono: 'i/neovitae:sentient_plate' },
  encantamiento: { nombre: 'Encantamientos especiales', uno: 'Encantamiento', icono: 'i/minecraft:enchanted_book' },
};
export const tipoDe = (t: string) => TIPOS_MEJORA[t] ?? { nombre: legible(t), uno: legible(t), icono: 'i/minecraft:nether_star' };
export const sirveEn = (m: Mejora, h: Hueco, conjunto: string) => (!m.h.length || m.h.includes(h)) && (!m.en.length || m.en.includes(conjunto));

/** Las pasivas, por temas: de lo que te salva la vida a lo que solo es cómodo */
export const TEMAS = [
  { t: 'Lo que ya no te daña', k: ['fuego', 'lava', 'caida', 'ahogo', 'choque', 'vacio', 'wither', 'veneno', 'magia', 'congelacion', 'explosion', 'proyectiles', 'radiacion', 'oxigeno', 'levitacion', 'oscuridad', 'ceguera', 'invulnerable', 'aliento', 'inmolacion', 'dragon', 'rayo', 'electricidad', 'asfixia', 'aplastamiento', 'maquinas', 'elemento', 'meteoros', 'mirada', 'sirena', 'nausea', 'lentitud', 'efectos'] },
  { t: 'En combate', k: ['espinas', 'regeneracion', 'empuje', 'gema', 'dano', 'escudo', 'resistencia', 'fuerza', 'vida', 'invisible', 'absorcion', 'proteccion', 'muerte', 'esquiva', 'furia', 'sigilo', 'wither-enemigo', 'lentitud-enemigo', 'hechizos', 'hechizo', 'mana', 'armadura', 'hielo'] },
  { t: 'Moverse y ver', k: ['vuelo', 'planeo', 'salto', 'velocidad', 'agua', 'vision', 'nieve', 'alcance', 'mineria', 'escalar', 'trepar', 'paso', 'miel', 'eter', 'planos'] },
] as const;
export const temaDe = (k: string) => TEMAS.find((x) => (x.k as readonly string[]).includes(k))?.t ?? 'Y además';
export { cifra, signo };
