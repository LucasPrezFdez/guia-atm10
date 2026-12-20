// Nombre estable de una tecla: las de control valen igual a izquierda y derecha, las demás por su posición
const LADOS: Record<string, string> = { Shift: 'Shift', Control: 'Control', Alt: 'Alt' };
export const codigoDe = (e: KeyboardEvent) => LADOS[e.key] ?? e.code;
export const esModificador = (codigo: string) => codigo in LADOS;
/** Estas hacen falta para manejar la app con el teclado */
export const RESERVADAS = new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab', 'Space', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Meta', 'AltGraph', 'CapsLock']);
const NOMBRES: Record<string, string> = { Control: 'Ctrl', Delete: 'Supr', Insert: 'Insert', Home: 'Inicio', End: 'Fin', PageUp: 'Re Pág', PageDown: 'Av Pág', Dead: 'Acento' };
export const nombreDe = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toUpperCase() : NOMBRES[e.key] ?? e.key);
