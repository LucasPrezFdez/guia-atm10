<script lang="ts">
  import type { Hueco } from '../lib/tipos';
  import { ir, nombre, pistaObjeto, tengo } from '../lib/estado.svelte';
  import { ayuda, corto, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import { giro } from '../lib/giro.svelte';
  import Icono from './Icono.svelte';

  let { hueco, tam = 32, marco = true, alPulsar, seleccionado = false }: { hueco: Hueco; tam?: number; marco?: boolean; alPulsar?: (id: string) => void; seleccionado?: boolean } = $props();

  // Las etiquetas (cualquier lingote de hierro, por ejemplo) van rotando sus objetos, como en JEI
  const id = $derived(hueco?.o?.length ? hueco.o[hueco.o.length > 1 ? giro.n % hueco.o.length : 0] : null);
  const fluido = $derived(hueco?.f ?? null);
  const cant = $derived(hueco?.n ?? 1);
  const texto = $derived(hueco?.u ? `${corto(cant)} ${hueco.u}` : cant !== 1 ? corto(cant) : '');

  const datosGlobo = () => {
    const x = id ?? fluido;
    if (!x) return null;
    const lineas: string[] = [];
    if (hueco?.u) lineas.push(`${num(cant)} ${hueco.u}`);
    if (hueco?.p != null && hueco.p < 1) lineas.push(`Probabilidad: ${num(+(hueco.p * 100).toFixed(2))} %`);
    if (hueco?.c) lineas.push('No se gasta');
    if (hueco?.t) lineas.push(`Vale cualquiera de #${hueco.t}${hueco.m ? ` (${num(hueco.m)} objetos)` : ''}`);
    else if (hueco?.m) lineas.push(`Valen ${num(hueco.m)} objetos distintos`);
    const n = id ? tengo(id) : 0;
    if (n) lineas.push(`Llevas ${num(n)} encima`);
    return { titulo: nombre(x) || '…', lineas, mod: x.split(':')[0], pista: id ? pistaObjeto() : undefined };
  };
  function pulsa(rol: 0 | 1) {
    if (!id) return;
    suena('clic');
    if (alPulsar && rol === 0) alPulsar(id);
    else ir({ p: 'recetas', id, rol });
  }
</script>

<button
  class="ranura" class:marco class:vacia={!id && !fluido} class:seleccionado
  style:--t="{tam}px" tabindex={id ? 0 : -1}
  aria-label={id ? nombre(id) : undefined} data-obj={id}
  onclick={() => pulsa(0)}
  oncontextmenu={(e) => { e.preventDefault(); pulsa(1); }}
  use:ayuda={datosGlobo}
>
  {#if id}<Icono clave={'i/' + id} {tam} />{:else if fluido}<Icono clave={'f/' + fluido} {tam} />{/if}
  {#if texto}<span class="cant" class:pequena={texto.length > 3}>{texto}</span>{/if}
  {#if hueco?.p != null && hueco.p < 1}<span class="prob">{+(hueco.p * 100).toFixed(1)}%</span>{/if}
</button>

<style>
  .ranura { position: relative; display: grid; place-items: center; width: calc(var(--t) + 4px); height: calc(var(--t) + 4px); flex: none; }
  .marco { background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  .ranura:not(.vacia):hover::after, .seleccionado::after { content: ''; position: absolute; inset: 2px; background: rgb(255 255 255 / .42); }
  .ranura:focus-visible { outline-offset: -2px; z-index: 1; }
  .vacia { cursor: default; }
  .cant, .prob { position: absolute; z-index: 1; color: #fff; text-shadow: 2px 2px 0 #3f3f3f; line-height: 16px; pointer-events: none; white-space: nowrap; }
  .cant { right: 0; bottom: -1px; }
  .pequena { font-size: 8px; line-height: 10px; text-shadow: 1px 1px 0 #000, 0 0 2px #000; right: 3px; bottom: 2px; }
  .prob { left: 2px; top: 2px; font-size: 8px; line-height: 10px; color: var(--amarillo); text-shadow: 1px 1px 0 #000; }
</style>
