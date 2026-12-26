// Caza de bosses: en qué orden ir a por ellos y la guía de cada uno. Los textos están escritos a mano en caza.json
// y `node tools/datos/comprobar-fichas.mjs` avisa si citan algo que no existe en el modpack.
import cruda from './caza.json';
import { marcas } from '../estado.svelte';

export type Paso = { t: string; d: string; o?: string };
export type Forma = { m: string; x: number; y: number; w: number; h: number };
/** Corte lateral, en bloques. El número de cada punto es el del paso de `llega`. */
export type Plano = {
  ancho: number; yMin: number; yMax: number; alturas: 'fijas' | 'aprox'; formas: Forma[]; ruta: [number, number][];
  puntos: { n: number; x: number; y: number; t: string }[]; jefe: { x: number; y: number }; nota?: string;
};
export type Cosa = { o: string; nombre?: string; n?: number; para: string };
export type Guia = {
  id: string; lugar: string; objetivo: string; listo: string; lleva: Cosa[]; encuentra: Paso[]; llega: Paso[]; invoca: Paso[];
  pelea: { si: string; haz: string }[]; error: string; ganas: Cosa[]; repetir: string | null; vuelas: string | null; brujula?: string; plano?: Plano;
};
export type Puesto = { id: string; necesario: 'atm-star' | 'progreso' | 'opcional'; porque: string };
export type Tramo = { id: string; nombre: string; resumen: string; bosses: Puesto[] };
export type Metodo = { nombre: string; icono: string; para: string; pasos: string[]; datos: string[] };

export const TRAMOS = cruda.tramos as Tramo[];
/** Cómo se usan los ojos de Cataclysm y las brújulas */
export const METODOS = cruda.metodos as Metodo[];
export const BRUJULA = 'explorerscompass:explorerscompass';
const GUIAS = cruda.guias as unknown as Record<string, Guia>;
export const ORDEN = TRAMOS.flatMap((t) => t.bosses.map((b) => b.id));
export const guiaDe = (id: string): Guia | undefined => GUIAS[id];
export const puestoDe = (id: string) => TRAMOS.flatMap((t) => t.bosses).find((b) => b.id === id);
export const tramoDe = (id: string) => TRAMOS.find((t) => t.bosses.some((b) => b.id === id));
export const siguienteDe = (id: string): string | undefined => ORDEN[ORDEN.indexOf(id) + 1];
export const cazado = (id: string) => marcas.caza.includes(id);
/** El primero de la lista que queda sin marcar */
export const tocaAhora = () => ORDEN.find((id) => !cazado(id));
const ARENAS = cruda.arenas as Record<string, string>;
/** La guía del sitio donde vive un minijefe */
export const arenaDeMinijefe = (id: string) => ARENAS[id] as string | undefined;
