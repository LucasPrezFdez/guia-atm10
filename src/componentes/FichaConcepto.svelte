<script lang="ts">
  // Qué es y cómo se hace algo que no es un objeto: un multibloque, un ritual, una dimensión, una unidad…
  import { ir, tutorialDe } from '../lib/estado.svelte';
  import type { Concepto } from '../lib/fichas.svelte';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';
  import Ranura from './Ranura.svelte';
  import Texto from './Texto.svelte';

  let { c }: { c: Concepto } = $props();
  const tutorial = $derived(tutorialDe(c.tutorial ?? ''));
</script>

<p><Texto t={c.que} /></p>
{#if c.como.length}<ol class:uno={c.como.length === 1}>{#each c.como as x}<li><Texto t={x.replaceAll('**', '')} /></li>{/each}</ol>{/if}
{#if c.objetos.length}<div class="objs">{#each c.objetos as o (o)}<Ranura hueco={{ o: [o] }} tam={32} />{/each}</div>{/if}
{#if tutorial}<button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: tutorial.id, seccion: c.seccion }); }}><Icono clave={'t/' + tutorial.id} tam={24} />Tutorial: {tutorial.nombre}</button>{/if}

<style>
  p { color: #202020; user-select: text; }
  ol { margin: 6px 0; padding-left: 26px; color: #202020; user-select: text; }
  .uno { list-style: none; padding-left: 0; }
  li { padding: 2px 0; }
  .objs { display: flex; flex-wrap: wrap; padding: 6px 0; }
  .boton { white-space: normal; margin-top: 4px; }
</style>
