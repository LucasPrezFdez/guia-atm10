<script lang="ts">
  // Estrella para guardar un mod. Con `texto` es un botón normal; sin él, solo el dibujo
  import { estaGuardado, guardarMod } from '../lib/estado.svelte';
  import { ayuda } from '../lib/acciones';
  import { suena } from '../lib/sonido';

  let { clave, texto = false }: { clave: string; texto?: boolean } = $props();
  const on = $derived(estaGuardado(clave));
  function pulsa() { suena(on ? 'clic' : 'orbe'); guardarMod(clave); }
</script>

<button class:boton={texto} class:sola={!texto} class:on aria-pressed={on} aria-label={on ? 'Quitar de Guardados' : 'Guardar'} onclick={pulsa}
  use:ayuda={() => (texto ? null : { titulo: on ? 'Guardado' : 'Guardar', lineas: [on ? 'Clic para quitarlo' : 'Lo tendrás en Guardados'] })}>
  <svg width="22" height="22" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#2b2b2b" d="M5 0h1v1h1v2h4v2h-1v1H9v1h1v4H8v-1H7V9H4v1H3v1H1V7h1V6H1V5H0V3h4V1h1z" />
    <path class="dentro" d="M5 1h1v3h4v1H9v1H8v2h1v2H8V9H7V8H4v1H3v1H2V8h1V6H2V5H1V4h4z" />
  </svg>
  {#if texto}{on ? 'Guardado' : 'Guardar'}{/if}
</button>

<style>
  .dentro { fill: #8d8d8d; }
  .on .dentro { fill: #ffc72e; }
  .sola { display: grid; place-items: center; width: 40px; height: 40px; flex: none; }
  .sola:hover .dentro { fill: #fff; }
  .sola.on:hover .dentro { fill: #ffe27a; }
  .sola:active { translate: 0 2px; }
</style>
