// Datos de la página de hechizos. Los JSON salen del código y la configuración de ATM10 8.7; los hechizos, además,
// los repasa `npm run comprobar-ars`, que falla si uno no se puede escribir o no cabe donde se recomienda.
import glifosJson from './glifos.json';
import hechizosJson from './hechizos.json';
import lanzadoresJson from './lanzadores.json';
import manaJson from './mana.json';
import { coste, cuenta, cuentas, frases, nivel, valida, valor, type Frase, type Glifo, type Lanzador, type Medida, type Tipo } from './motor';

export type Hechizo = { id: string; nombre: string; tema: Tema; glifos: Glifo[]; que: string; uso: string; en: string[]; avisos: string[]; top?: boolean };
export type Foco = { id: string; nombre: string; escuelas: string[]; amp: number; otras: number; descuento: number; dano?: number; glifos?: Record<string, number>; notas: string[] };
type Dato = { que: string; valor: string };
export type Apartado = { titulo: string; icono: string; texto: string[]; datos: Dato[] };

export const GLIFOS = (glifosJson as unknown as Glifo[]);
export const GLIFO = new Map(GLIFOS.map((g) => [g.id, g]));
export const LANZADORES = lanzadoresJson as unknown as Lanzador[];
export const LANZADOR = new Map(LANZADORES.map((x) => [x.id, x]));
export const FOCOS = manaJson.focos as Foco[];
export const APARTADOS = manaJson.apartados as Apartado[];
export const RESET_LIMITS = manaJson.resetLimits;
export const REGLAS = manaJson.reglas;

export const TEMAS = [
  { id: 'dano', nombre: 'Daño a uno', icono: 'i/ars_nouveau:glyph_harm' },
  { id: 'zona', nombre: 'Daño en zona', icono: 'i/ars_nouveau:glyph_burst' },
  { id: 'control', nombre: 'Control', icono: 'i/ars_nouveau:glyph_snare' },
  { id: 'defensa', nombre: 'Curar y proteger', icono: 'i/ars_nouveau:glyph_heal' },
  { id: 'movimiento', nombre: 'Moverse', icono: 'i/ars_nouveau:glyph_launch' },
  { id: 'mineria', nombre: 'Minar y talar', icono: 'i/ars_nouveau:glyph_break' },
  { id: 'construir', nombre: 'Construir', icono: 'i/ars_nouveau:glyph_place_block' },
  { id: 'granja', nombre: 'Granja', icono: 'i/ars_nouveau:glyph_grow' },
  { id: 'objetos', nombre: 'Objetos y máquinas', icono: 'i/ars_nouveau:glyph_pickup' },
  { id: 'invocar', nombre: 'Invocar', icono: 'i/ars_nouveau:glyph_summon_wolves' },
  { id: 'trampas', nombre: 'Trampas y torretas', icono: 'i/ars_nouveau:rune' },
  { id: 'armas', nombre: 'Armas y armadura', icono: 'i/ars_nouveau:enchanters_sword' },
] as const;
export type Tema = (typeof TEMAS)[number]['id'];
export const TIPOS: { id: Tipo; nombre: string; uno: string; icono: string; que: string }[] = [
  { id: 'forma', nombre: 'Formas', uno: 'Forma', icono: 'i/ars_nouveau:glyph_projectile', que: 'Van primero y dicen a qué le da el hechizo. Solo cabe una.' },
  { id: 'efecto', nombre: 'Efectos', uno: 'Efecto', icono: 'i/ars_nouveau:glyph_harm', que: 'Lo que pasa donde da el hechizo. Se resuelven en orden.' },
  { id: 'aumento', nombre: 'Aumentos', uno: 'Aumento', icono: 'i/ars_nouveau:glyph_amplify', que: 'Cambian el glifo que tienen a su izquierda, y solo ese.' },
  { id: 'propagador', nombre: 'Propagadores', uno: 'Propagador', icono: 'i/not_enough_glyphs:glyph_propagate_plane', que: 'Van en medio y lanzan otra vez lo que queda de hechizo desde donde dio.' },
  { id: 'filtro', nombre: 'Filtros', uno: 'Filtro', icono: 'i/toomanyglyphs:glyph_filter_monster', que: 'Cortan el hechizo si el objetivo no cumple lo que piden.' },
  { id: 'contingencia', nombre: 'Contingencias', uno: 'Contingencia', icono: 'i/not_enough_glyphs:glyph_contingency_health', que: 'Guardan el resto del hechizo y lo sueltan cuando pasa algo.' },
];
export const NIVELES = ['', 'I', 'II', 'III'];
export const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const ESCUELAS: Record<string, { nombre: string; color: string }> = {
  fire: { nombre: 'Fuego', color: '#b33a12' }, water: { nombre: 'Agua', color: '#1d5fa8' }, earth: { nombre: 'Tierra', color: '#2f6b1f' }, air: { nombre: 'Aire', color: '#8a6d00' },
  abjuration: { nombre: 'Abjuración', color: '#8a2f86' }, conjuration: { nombre: 'Conjuración', color: '#1a6e6e' }, manipulation: { nombre: 'Manipulación', color: '#a04a12' }, necromancy: { nombre: 'Nigromancia', color: '#5a2a2a' },
};

export const deIds = (l: string[]) => l.map((x) => GLIFO.get(x)).filter((g) => !!g);
export const HECHIZOS: Hechizo[] = hechizosJson.map((h) => ({ ...h, glifos: deIds(h.glifos) }) as Hechizo);
export const fallos = (l: Glifo[]) => valida(l, RESET_LIMITS);

const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const casa = (texto: string, q: string) => plano(q).split(/\s+/).filter(Boolean).every((p) => texto.includes(p));
const textoHechizo = new Map(HECHIZOS.map((h) => [h.id, plano([h.nombre, h.que, h.uso, TEMAS.find((t) => t.id === h.tema)?.nombre, ...h.glifos.map((g) => g.nombre)].join(' '))]));
const textoGlifo = new Map(GLIFOS.map((g) => [g.id, plano([g.nombre, g.resumen, g.tema, g.criatura, g.bloque, ...g.escuelas.map((e) => ESCUELAS[e]?.nombre)].join(' '))]));
/** `soloNombre`: para el buscador general, donde un texto largo casaría con cualquier cosa */
export const buscarHechizos = (q: string, soloNombre = false) => HECHIZOS.filter((h) => casa(soloNombre ? plano(h.nombre) : textoHechizo.get(h.id)!, q));
export const buscarGlifos = (q: string, soloNombre = false) => GLIFOS.filter((g) => casa(soloNombre ? plano(g.nombre) : textoGlifo.get(g.id)!, q));

// ---------- Quién lanza: lo que lleva puesto cambia el maná y el daño ----------
export const LIBROS = [
  { nivel: 1, nombre: 'Novice Spell Book', icono: 'i/ars_nouveau:novice_spell_book' }, { nivel: 2, nombre: "Mage's Spell Book", icono: 'i/ars_nouveau:apprentice_spell_book' }, { nivel: 3, nombre: 'Archmage Spell Book', icono: 'i/ars_nouveau:archmage_spell_book' },
  { nivel: 4, nombre: 'Allthemodium Spell Book', icono: 'i/allthearcanistgear:allthemodium_spell_book' }, { nivel: 5, nombre: 'Vibranium Spell Book', icono: 'i/allthearcanistgear:vibranium_spell_book' }, { nivel: 6, nombre: 'Unobtainium Spell Book', icono: 'i/allthearcanistgear:unobtainium_spell_book' },
];
/** Armaduras completas (4 piezas): maná, maná por segundo y Spell Power */
export const ARMADURAS = [
  { nombre: 'Sin armadura mágica', icono: 'i/minecraft:diamond_chestplate', mana: 0, regen: 0, poder: 0 },
  { nombre: 'Sorceror, Arcanist o Battlemage de nivel 1', icono: 'i/ars_nouveau:sorcerer_robes', mana: 120, regen: 4, poder: 0 },
  { nombre: 'Sorceror, Arcanist o Battlemage de nivel 2', icono: 'i/ars_nouveau:sorcerer_robes', mana: 240, regen: 8, poder: 0 },
  { nombre: 'Sorceror, Arcanist o Battlemage de nivel 3', icono: 'i/ars_nouveau:sorcerer_robes', mana: 360, regen: 12, poder: 0 },
  { nombre: 'Elemental, Ars Elemancy o Ars Technica', icono: 'i/ars_elemental:fire_focus', mana: 400, regen: 16, poder: 0 },
  { nombre: 'Allthemodium Arcanist', icono: 'i/allthearcanistgear:allthemodium_robes', mana: 800, regen: 24, poder: 24 },
  { nombre: 'Vibranium Arcanist', icono: 'i/allthearcanistgear:vibranium_robes', mana: 1300, regen: 36, poder: 36 },
  { nombre: 'Unobtainium Arcanist', icono: 'i/allthearcanistgear:unobtainium_robes', mana: 1800, regen: 48, poder: 48 },
];
const def = { libro: 1, glifos: 0, armadura: 0, boost: 0, regen: 0, poder: 0, anillos: 0, foco: '' };
export const mago = $state<typeof def>((() => { try { return { ...def, ...JSON.parse(localStorage.getItem('ars-mago') ?? '{}') }; } catch { return { ...def }; } })());
export const guardarMago = () => { try { localStorage.setItem('ars-mago', JSON.stringify(mago)); } catch { /* sin sitio en el disco: solo no se recuerda */ } };
export const focoPuesto = () => FOCOS.find((f) => f.id === mago.foco);
/** Maná, maná por segundo y Spell Power con el equipo elegido. Mana Boost y Mana Regen son el nivel en cada una de las 4 piezas. */
export function numerosDelMago() {
  const a = ARMADURAS[mago.armadura] ?? ARMADURAS[0];
  return {
    mana: Math.trunc(100 + 15 * mago.glifos + 50 * mago.libro + a.mana + 100 * mago.boost + (mago.anillos ? 20 : 0)),
    regen: 5 + 0.33 * mago.glifos + mago.libro + a.regen + 8 * mago.regen + (mago.anillos ? 2 : 0),
    poder: a.poder + mago.poder + (focoPuesto()?.dano ?? 0),
  };
}
/** Lo que paga este mago: dos anillos quitan 20 o 40 y el foco rebaja si algún glifo es de su escuela */
export function costeConEquipo(l: Glifo[]) {
  const c = coste(l), f = focoPuesto(), rebaja = f?.descuento && l.some((g) => g.escuelas.some((e) => f.escuelas.includes(e))) ? f.descuento : 0;
  return Math.max(0, Math.trunc(c - mago.anillos - c * rebaja));
}
const ELEMENTOS = ['fire', 'water', 'earth', 'air'];
/** Amplify de más (o de menos) que el foco da a un glifo; los Lesser restan a los demás elementos, no a las otras escuelas */
export function ampDeFoco(g: Glifo, f?: Foco) {
  if (!f) return 0;
  if (f.glifos) return f.glifos[g.id] ?? 0;
  return g.escuelas.some((e) => f.escuelas.includes(e)) ? f.amp : g.escuelas.some((e) => ELEMENTOS.includes(e)) ? f.otras : 0;
}

export const cifra = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const UNIDAD: Partial<Record<string, string>> = { dano: 'de daño', cura: 'de vida', radio: 'bloques', distancia: 'bloques', duracion: 's' };
const UNO: Record<string, string> = { proyectiles: 'proyectil', impactos: 'impacto', veces: 'vez', bloques: 'bloque', objetos: 'objeto', golpes: 'golpe', usos: 'uso', pulsos: 'pulso', capas: 'capa', criaturas: 'criatura', explosiones: 'explosión', aplicaciones: 'aplicación', chorros: 'chorro', cohetes: 'cohete', pociones: 'poción', brasas: 'brasa', fragmentos: 'fragmento', puntos: 'punto' };
export type Linea = { que: string; valor: string; si: string; clase: string; n: number };
/** Las medidas de una frase, ya calculadas y en palabras */
export function lineas(f: Frase, poder = 0, foco = 0): Linea[] {
  const c = cuentas(f);
  return f.glifo.medidas.filter((m: Medida) => cuenta(m, f)).map((m) => {
    // Las que dicen «con el foco tal» ya lo llevan sumado
    const v = valor(m, c, poder, /\bcon (el|un) .*foc/i.test(m.resto ?? m.si ?? '') ? 0 : foco);
    const u = m.u ?? UNIDAD[m.tipo] ?? '';
    const texto = m.u === 'nivel' ? `nivel ${cifra(v.n)}` : m.tipo === 'efecto' ? `${v.nivel > 1 ? 'nivel ' + v.nivel + ', ' : ''}${cifra(v.n)} s` : `${m.golpes && m.golpes > 1 ? m.golpes + ' × ' : ''}${cifra(v.n)} ${v.n === 1 ? UNO[u] ?? u : u}`.trim();
    return { que: m.que, valor: texto, si: m.solo ? '' : m.resto ?? m.si ?? '', clase: m.tipo, n: v.n };
  });
}
export { coste, frases, nivel };
