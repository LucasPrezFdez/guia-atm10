import { ajustes } from './estado.svelte';

const sonidos = new Map<string, HTMLAudioElement>();
const VOLUMEN: Record<string, number> = { clic: 0.16, pagina1: 0.3, pagina2: 0.3, pagina3: 0.3, orbe: 0.2, nivel: 0.2, cofre: 0.16, logro: 0.35 };

export function suena(nombre: 'clic' | 'pagina' | 'orbe' | 'nivel' | 'cofre' | 'logro') {
  if (!ajustes.sonido) return;
  const n = nombre === 'pagina' ? `pagina${1 + Math.floor(Math.random() * 3)}` : nombre;
  let a = sonidos.get(n);
  if (!a) { a = new Audio(`http://icono.localhost/mc/sonidos/${n}.ogg`); a.volume = VOLUMEN[n]; sonidos.set(n, a); }
  a.currentTime = 0;
  a.play().catch(() => {});
}
