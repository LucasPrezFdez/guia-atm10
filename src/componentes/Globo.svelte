<script lang="ts">
  import { crafteo, globo, nombreMod } from '../lib/estado.svelte';
  let an = $state(0), al = $state(0), vw = $state(0), vh = $state(0);
  const x = $derived(globo.x + 18 + an > vw ? Math.max(4, globo.x - an - 14) : globo.x + 18);
  const y = $derived(Math.max(4, Math.min(globo.y - 22, vh - al - 4)));
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />
{#if globo.dato && (!crafteo.abierto || crafteo.dentro)}
  <div class="globo" bind:offsetWidth={an} bind:offsetHeight={al} style:translate="{x}px {y}px">
    <div style:color={globo.dato.color}>{globo.dato.titulo}</div>
    {#each globo.dato.lineas ?? [] as l}<div class="linea">{l}</div>{/each}
    {#if globo.dato.mod}<div class="mod">{nombreMod(globo.dato.mod)}</div>{/if}
    {#if globo.dato.pista}<div class="pista">{globo.dato.pista}</div>{/if}
  </div>
{/if}

<style>
  .globo { position: fixed; left: 0; top: 0; z-index: 100; max-width: 460px; padding: 6px 10px 8px; pointer-events: none; background: #100010f2; color: #fff; text-shadow: var(--sombra);
    border: 2px solid; border-image: linear-gradient(#5000ff80, #28007f80) 1; outline: 2px solid #100010f2; }
  .linea { color: var(--gris); }
  .mod { color: #7c7cff; text-shadow: 2px 2px 0 #15153f; }
  .pista { color: #6f6f6f; padding-top: 4px; }
</style>
