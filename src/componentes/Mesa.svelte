<script lang="ts">
  // Una receta dentro de la pantalla de su máquina. Un píxel del juego son 2 px, como en los paneles
  import { icono } from '../lib/api';
  import { ayuda, num } from '../lib/acciones';
  import { nombre } from '../lib/estado.svelte';
  import { fondoDeMesa, mesaDe } from '../lib/mesas';
  import type { Hueco, Receta } from '../lib/tipos';
  import Ranura from './Ranura.svelte';

  let { r, alPulsar }: { r: Receta; alPulsar?: (id: string) => void } = $props();
  const m = $derived(mesaDe(r));
  const tanque = (h: NonNullable<Hueco>) => () => ({ titulo: nombre(h.f!) || '…', lineas: h.n ? [`${num(h.n)} ${h.u ?? 'mB'}`] : [], mod: h.f!.split(':')[0] });
</script>

<div class="mesa" style:width="{m.tam[0] * 2}px" style:height="{m.tam[1] * 2}px">
  {#if m.imagen}<img class="pantalla" src={fondoDeMesa(m.imagen)} alt="" draggable="false" />{/if}
  {#if m.flecha}<img class="flecha" src="http://icono.localhost/mc/gui/flecha.png" alt="" style:left="{m.flecha[0] * 2}px" style:top="{m.flecha[1] * 2}px" />{/if}
  {#each m.huecos as c}
    {#if c.hueco.f && !c.hueco.o?.length && (c.w !== 16 || c.h !== 16)}
      <div class="tanque" class:marco={m.marco} style:left="{c.x * 2}px" style:top="{c.y * 2}px" style:width="{c.w * 2}px" style:height="{c.h * 2}px" style:background-image="url('{icono('f/' + c.hueco.f)}')" role="img" aria-label={nombre(c.hueco.f)} use:ayuda={tanque(c.hueco)}></div>
    {:else}
      {@const tam = Math.min(c.w, c.h) * 2}
      <div class="sitio" style:left="{c.x * 2 + c.w - tam / 2 - 2}px" style:top="{c.y * 2 + c.h - tam / 2 - 2}px"><Ranura hueco={c.hueco} {tam} marco={m.marco} {alPulsar} /></div>
    {/if}
  {/each}
</div>

<style>
  .mesa { position: relative; flex: none; }
  .pantalla { position: absolute; inset: 0; width: 100%; height: 100%; }
  .flecha { position: absolute; width: 48px; height: 34px; }
  .sitio, .tanque { position: absolute; }
  .tanque { background-size: 32px; background-position: left bottom; image-rendering: pixelated; }
  .tanque.marco { outline: 2px solid var(--ranura-sombra); }
  .tanque:hover { filter: brightness(1.25); }
</style>
