import type { Action } from 'svelte/action';
import { globo, type Globo } from './estado.svelte';

/** Muestra el globo de ayuda de Minecraft al pasar el ratón */
export const ayuda: Action<HTMLElement, () => Globo | null> = (nodo, dato) => {
  let f = dato, dentro = false;
  const mueve = (e: MouseEvent) => { globo.x = e.clientX; globo.y = e.clientY; };
  const entra = (e: MouseEvent) => { dentro = true; mueve(e); globo.dato = f ?? null; };
  const sale = () => { dentro = false; globo.dato = null; };
  nodo.addEventListener('mouseenter', entra);
  nodo.addEventListener('mousemove', mueve);
  nodo.addEventListener('mouseleave', sale);
  return {
    update(nuevo) { f = nuevo; if (dentro) globo.dato = f ?? null; },
    destroy() { if (dentro) sale(); nodo.removeEventListener('mouseenter', entra); nodo.removeEventListener('mousemove', mueve); nodo.removeEventListener('mouseleave', sale); },
  };
};

/** Pide más cuando el elemento entra en pantalla. Si tras cargar sigue a la vista, vuelve a pedir; con `false` (ya no hay más o ha fallado) para */
export const alVer: Action<HTMLElement, () => Promise<boolean>> = (nodo, f) => {
  let g = f;
  const o = new IntersectionObserver(async (es) => {
    if (es.at(-1)?.isIntersecting && (await g()) && nodo.isConnected) { o.unobserve(nodo); o.observe(nodo); }
  }, { rootMargin: '600px' });
  o.observe(nodo);
  return { update(n) { g = n; }, destroy: () => o.disconnect() };
};

/** Ventana que se queda con el tabulador; al cerrarla, el foco vuelve a donde estaba */
export const modal: Action<HTMLElement> = (nodo) => {
  const antes = document.activeElement as HTMLElement | null;
  const baja = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const l = [...nodo.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((x) => x.tabIndex >= 0 && x.offsetParent), a = document.activeElement;
    if (!l.length) return;
    if (!nodo.contains(a) || a === l[e.shiftKey ? 0 : l.length - 1]) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  };
  addEventListener('keydown', baja, true);
  return { destroy() { removeEventListener('keydown', baja, true); if (antes?.isConnected && antes !== document.body) antes.focus(); } };
};

export const num = (n: number) => n.toLocaleString('es-ES');
export const corto = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : `${+n.toFixed(2)}`);
export const dimension = (d: string) => ({ 'minecraft:overworld': 'Overworld', 'minecraft:the_nether': 'Nether', 'minecraft:the_end': 'End' })[d] ?? d.split(':')[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
