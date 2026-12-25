<script lang="ts">
  // Los glifos de un hechizo en orden; los repetidos seguidos se juntan con su número
  import type { Glifo } from '../../lib/ars/motor';
  import { ayuda } from '../../lib/acciones';
  import { TIPOS } from '../../lib/ars/ars.svelte';
  import Icono from '../Icono.svelte';

  let { l, tam = 32 }: { l: Glifo[]; tam?: number } = $props();
  const grupos = $derived.by(() => {
    const r: { g: Glifo; n: number }[] = [];
    for (const g of l) if (r.at(-1)?.g.id === g.id) r.at(-1)!.n++; else r.push({ g, n: 1 });
    return r;
  });
</script>

<div class="fila">
  {#each grupos as { g, n }}
    <span class="hueco {g.tipo}" data-obj={g.id} use:ayuda={() => ({ titulo: g.nombre + (n > 1 ? ' ×' + n : ''), lineas: [TIPOS.find((t) => t.id === g.tipo)!.uno, g.resumen] })}>
      <Icono clave={'i/' + g.id} {tam} alt={g.nombre} />{#if n > 1}<b>{n}</b>{/if}
    </span>
  {/each}
</div>

<style>
  .fila { display: flex; flex-wrap: wrap; gap: 4px; }
  .hueco { position: relative; padding: 2px; background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  .forma { background: #6d7fb0; } .aumento { background: #a89a63; } .propagador { background: #6ba39c; } .filtro { background: #9a7ba8; } .contingencia { background: #b07a5a; }
  b { position: absolute; right: 0; bottom: -4px; font-weight: 400; color: #fff; text-shadow: var(--sombra); }
</style>
