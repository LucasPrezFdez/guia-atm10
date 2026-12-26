// Cómo llegar a las arenas de L_Ender's Cataclysm (arenas.json, escrito a mano con lo que dicen el jar y la config).
// `node tools/datos/comprobar-fichas.mjs` avisa si citan algo que no existe.
import crudas from './arenas.json';

export type Arena = {
  id: string; lugar: string; estructura: string; brujula: string; ojo: string; biomas: string[]; altura: string; tamano: string; separacion: string; reconocer: string;
  lleva: { o: string; por: string }[]; pasos: { t: string; d: string; o?: string }[]; atajo: string | null; ojo_con: string[]; minijefes: string[];
};
export type Metodo = { nombre: string; icono: string; para: string; pasos: string[]; datos: string[] };

export const ARENAS = crudas.arenas as Arena[];
export const METODOS = crudas.metodos as Metodo[];
export const BRUJULA = 'explorerscompass:explorerscompass';
export const arenaDe = (jefe: string) => ARENAS.find((a) => a.id === jefe);
/** Las arenas donde vive un minijefe */
export const viveEn = (id: string) => ARENAS.filter((a) => a.minijefes.includes(id));
