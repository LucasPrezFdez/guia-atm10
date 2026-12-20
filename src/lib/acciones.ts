import type { Action } from 'svelte/action';
import { globo, type Globo } from './estado.svelte';

/** Muestra el globo de ayuda de Minecraft al pasar el ratón */
export const ayuda: Action<HTMLElement, () => Globo | null> = (nodo, dato) => {
  let f = dato, dentro = false;
  const mueve = (e: MouseEvent) => { globo.x = e.clientX; globo.y = e.clientY; };
  const entra = (e: MouseEvent) => { dentro = true; mueve(e); globo.dato = f?.() ?? null; };
  const sale = () => { dentro = false; globo.dato = null; };
  nodo.addEventListener('mouseenter', entra);
  nodo.addEventListener('mousemove', mueve);
  nodo.addEventListener('mouseleave', sale);
  return {
    update(nuevo) { f = nuevo; if (dentro) globo.dato = f?.() ?? null; },
    destroy() { if (dentro) sale(); nodo.removeEventListener('mouseenter', entra); nodo.removeEventListener('mousemove', mueve); nodo.removeEventListener('mouseleave', sale); },
  };
};

/** Avisa cuando el elemento entra en pantalla, para cargar más */
export const alVer: Action<HTMLElement, () => void> = (nodo, f) => {
  let g = f;
  const o = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && g?.(), { rootMargin: '600px' });
  o.observe(nodo);
  return { update(n) { g = n; }, destroy: () => o.disconnect() };
};

export const num = (n: number) => n.toLocaleString('es-ES');
export const corto = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : `${+n.toFixed(2)}`);
export const dimension = (d: string) => ({ 'minecraft:overworld': 'Overworld', 'minecraft:the_nether': 'Nether', 'minecraft:the_end': 'End' })[d] ?? d.split(':')[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
