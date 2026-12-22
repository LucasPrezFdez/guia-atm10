// Maquetas de la mesa de encantar que salen dentro de los tutoriales. En el Markdown, una imagen cuyo texto
// es «lamina:<nombre>» se cambia por la maqueta con ese nombre. Medidas y valores: Apothic Enchanting 1.6.4.
export type Pieza = { objeto: string; nombre: string; da: string; lado: string; arriba: string; otro?: string; calavera?: true; color: string };
export type Puesto = { x: number; y: 0 | 1 | 2; z: number; pieza: string; marca?: '✔' | '✖' };
export type Lamina = { titulo: string; frase: string; puestos: Puesto[]; piezas: string[]; pasos: string[]; marca?: [eterna: number, quanta: number, arcana: number]; huecos?: true };

export const PIEZAS: Record<string, Pieza> = {
  pearl: { objeto: 'apothic_enchanting:pearl_endshelf', nombre: 'Pearlescent Endshelf', da: 'Sube los tres números', lado: 'pearlescent', arriba: 'base', color: '#ffe9ff' },
  echo: { objeto: 'apothic_enchanting:echoing_sculkshelf', nombre: 'Echoing Sculkshelf', da: 'Sobre todo, Arcana', lado: 'echoing', arriba: 'sculk-arriba', color: '#4fe0e8' },
  soul: { objeto: 'apothic_enchanting:soul_touched_sculkshelf', nombre: 'Soul-Touched Sculkshelf', da: 'Sobre todo, Quanta', lado: 'soul', arriba: 'sculk-arriba', color: '#6fa8ff' },
  drac: { objeto: 'apothic_enchanting:draconic_endshelf', nombre: 'Draconic Endshelf', da: 'La que deja llegar a Eterna 100', lado: 'draconic', arriba: 'base', color: '#d08bff' },
  geode: { objeto: 'apothic_enchanting:geode_shelf', nombre: 'Geode-Encased Bookshelf of Stability', da: 'Quita la mala suerte', lado: 'geode', otro: 'geode-lado', arriba: 'base', color: '#ff9be8' },
  treas: { objeto: 'apothic_enchanting:treasure_shelf', nombre: 'Deepshelf of Arcane Treasures', da: 'Deja salir Mending', lado: 'treasure', arriba: 'treasure-arriba', color: '#ffd23f' },
  book: { objeto: 'minecraft:bookshelf', nombre: 'Bookshelf', da: '+2 Eterna, hasta 30', lado: 'bookshelf', arriba: 'tablones', color: '#f0b46c' },
  heart: { objeto: 'apothic_enchanting:heart_seashelf', nombre: 'Heart-Forged Seashelf', da: '+15 Eterna y +20 Arcana', lado: 'heart', arriba: 'base', color: '#46d6b0' },
  skull: { objeto: 'minecraft:wither_skeleton_skull', nombre: 'Wither Skeleton Skull', da: '+10 Quanta cada una', lado: 'wither', arriba: 'wither', calavera: true, color: '#ffffff' },
};

// La L del fondo: primero el lado izquierdo, desde delante, y luego el derecho, desde la esquina
const L: [number, number][] = [[-2, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2], [0, -2], [1, -2], [2, -2]];
const fila = (y: 0 | 1, piezas: string): Puesto[] => piezas.split(' ').map((pieza, i) => ({ x: L[i][0], y, z: L[i][1], pieza }));
const suelto = (x: number, z: number, pieza: string): Puesto => ({ x, y: 0, z, pieza });

export const LAMINAS: Record<string, Lamina> = {
  'mesa-huecos': {
    titulo: 'Dónde van las estanterías', frase: 'A 2 bloques de la mesa, con 1 de aire en medio.',
    huecos: true, puestos: [], piezas: [], pasos: [],
  },
  'mesa-calaveras': {
    titulo: 'Cómo se ponen las calaveras', frase: 'En un hueco de estantería, por ejemplo encima de una Bookshelf.',
    puestos: [...fila(0, 'book book book book book book book book'), suelto(2, 0, 'book'), suelto(2, 1, 'book'), suelto(2, 2, 'book'), suelto(0, 2, 'book'), ...fila(1, 'skull skull heart book book book heart skull')],
    piezas: ['book', 'heart', 'skull'], marca: [60, 45, 40],
    pasos: ['Piso 1: 12 Bookshelf.', 'Piso 2: 3 Bookshelf y las 2 Heart-Forged Seashelf.', 'Clic derecho con cada calavera sobre una Bookshelf del piso 1. Da igual hacia dónde mire.', 'Con calaveras normales (+5) necesitas 5 en vez de 3.'],
  },
  'mesa-final': {
    titulo: 'Montaje final, todo al 100', frase: 'Solo estos 17 bloques. Aquí no hacen falta calaveras.',
    puestos: [...fila(0, 'pearl pearl pearl pearl pearl pearl pearl pearl'), suelto(2, 0, 'treas'), ...fila(1, 'pearl echo soul pearl pearl drac geode pearl')],
    piezas: ['pearl', 'echo', 'soul', 'drac', 'geode', 'treas'], marca: [100, 100, 100],
    pasos: ['Quita lo que tuvieras antes y deja 1 bloque de aire alrededor de la mesa.', 'Piso 1: 8 Pearlescent en forma de L y la 6 suelta.', 'Piso 2, encima de la L: 4 Pearlescent y las números 2, 3, 4 y 5.', 'Abre la mesa y mira que marque 100 en los tres.'],
  },
};

const libro = (x: number, y: 0 | 1 | 2, marca?: '✔' | '✖'): Puesto => ({ x, y, z: 0, pieza: 'book', marca });
export const EJEMPLOS: { bien: boolean; texto: string; puestos: Puesto[] }[] = [
  { bien: true, texto: 'Bien: con aire en medio', puestos: [libro(-2, 0), libro(-2, 1, '✔')] },
  { bien: false, texto: 'Mal: pegada a la mesa', puestos: [libro(-1, 0, '✖')] },
  { bien: false, texto: 'Mal: tercer piso', puestos: [libro(-2, 0), libro(-2, 1), libro(-2, 2, '✖')] },
  { bien: false, texto: 'Mal: algo en medio', puestos: [libro(-2, 0, '✖'), libro(-1, 0)] },
];
/** Los huecos del fondo; los de delante se ven pintados en el suelo para no tapar la mesa */
export const HUECOS = [0, 1].flatMap((y) => [[-2, -2] as [number, number], ...L].map(([x, z]) => ({ x, y, z })));
