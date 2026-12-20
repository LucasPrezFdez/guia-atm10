// Rutas de los orígenes (solo lectura) y de las salidas.
import path from 'node:path';
import * as entorno from '../../entorno.mjs';

export const { INSTANCIA, JUEGO, NEOFORGE, TUTORIALES } = entorno;
export const BASE_DATOS = path.join(entorno.SALIDA, 'atm10.db');
export const SALIDA = path.join(entorno.SALIDA, 'iconos.db');
export const MODELOS = path.join(entorno.SALIDA, 'modelos-entidad.json');
export const INFORME = path.join(entorno.SALIDA, 'informe.txt');
