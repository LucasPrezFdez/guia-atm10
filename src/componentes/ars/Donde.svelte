<script lang="ts">
  // En qué objetos se puede poner un hechizo
  import { dondeCabe, type Glifo } from '../../lib/ars/motor';
  import { LANZADORES } from '../../lib/ars/ars.svelte';
  import { ayuda } from '../../lib/acciones';
  import { ir } from '../../lib/estado.svelte';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';

  let { l, en = [], todo = false }: { l: Glifo[]; en?: string[]; todo?: boolean } = $props();
  const c = $derived(dondeCabe(l, LANZADORES));
  const si = $derived(c.filter((x) => x.ok).sort((a, b) => +en.includes(b.x.id) - +en.includes(a.x.id)));
  const no = $derived(todo ? c.filter((x) => !x.ok) : []);
  const abre = (id: string) => { suena('clic'); ir({ p: 'hechizos', vista: 'objetos', id }); };
</script>

<div class="donde">
  {#each si as { x } (x.id)}
    <button class:mejor={en.includes(x.id)} aria-label={x.nombre} data-obj={x.id} onclick={() => abre(x.id)} use:ayuda={() => ({ titulo: x.nombre, lineas: [...(en.includes(x.id) ? ['Recomendado para este hechizo'] : []), ...(x.laPone ? ['Se escribe sin la forma: la pone el objeto'] : []), x.usar] })}><Icono clave={'i/' + (x.icono ?? x.id)} tam={32} /></button>
  {:else}<p>Así no cabe en ningún objeto.</p>{/each}
</div>
{#if no.length}
  <p class="no">Aquí no cabe:</p>
  <div class="donde">
    {#each no as { x, porque } (x.id)}<button class="gris" aria-label={x.nombre} onclick={() => abre(x.id)} use:ayuda={() => ({ titulo: x.nombre, lineas: [porque] })}><Icono clave={'i/' + (x.icono ?? x.id)} tam={32} /></button>{/each}
  </div>
{/if}

<style>
  .donde { display: flex; flex-wrap: wrap; gap: 2px; }
  button { padding: 2px; background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  button:hover, button:focus-visible { background: #c5c5c5; }
  .mejor { background: #6fae5f; }
  .gris { filter: grayscale(1) brightness(.75); }
  .no { padding-top: 8px; color: var(--panel-suave); }
</style>
