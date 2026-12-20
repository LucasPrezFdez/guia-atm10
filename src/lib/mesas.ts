// Plantillas de las pantallas de todas las máquinas, una por tipo de receta
import type { Receta } from './tipos';
import { mesaDe as colocar, type Plantillas } from './colocar';
import formato from '../../tools/formato.txt?raw';

const archivos = import.meta.glob<Plantillas>('../../tools/mesas/plantillas/*.json', { eager: true, import: 'default' });
const todas: Plantillas = Object.assign({}, ...Object.values(archivos));
export const mesaDe = (r: Receta) => colocar(todas, r);
/** Fondo de una pantalla. Las imágenes se guardan en caché: el número cambia cuando cambian las plantillas */
export const fondoDeMesa = (imagen: string) => `http://icono.localhost/mc/mesas/${imagen}.png?${formato.trim()}`;
