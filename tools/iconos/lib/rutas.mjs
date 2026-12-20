// Rutas de los orígenes (solo lectura) y de la salida.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURSEFORGE } from '../../entorno.mjs';

export const PROYECTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const INSTANCIA = process.env.ATM10_INSTANCIA
  ?? `${CURSEFORGE}/Instances/All the Mods 10 - ATM10`;
export const JUEGO = process.env.ATM10_JUEGO
  ?? `${CURSEFORGE}/Install/versions/1.21.1/1.21.1.jar`;
export const NEOFORGE = process.env.ATM10_NEOFORGE
  ?? `${CURSEFORGE}/Install/libraries/net/neoforged/neoforge`;
export const TUTORIALES = process.env.ATM10_TUTORIALES
  ?? path.join(PROYECTO, 'tutoriales');
export const SALIDA = path.join(PROYECTO, 'datos', 'iconos.db');
