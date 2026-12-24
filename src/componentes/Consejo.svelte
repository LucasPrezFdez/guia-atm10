<script lang="ts">
  import { ir, tutorialDe } from '../lib/estado.svelte';
  import { consejosAhora } from '../lib/ruta.svelte';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';
  import Texto from './Texto.svelte';

  let paso = $state(0);
  const lista = $derived(consejosAhora());
  // Si cambia lo que pasa en la partida se vuelve al más urgente
  const primero = $derived(lista[0]?.texto);
  $effect(() => { primero; paso = 0; });
  const c = $derived(lista[paso % lista.length]);
  const urge = $derived(!!(c?.cuando?.vidaBaja || c?.cuando?.hambreBaja));
</script>

{#if c}
  <section class="consejo panel-negro" class:urge aria-label="Consejo">
    <Icono clave={urge ? 'i/minecraft:golden_apple' : 'i/minecraft:writable_book'} tam={32} />
    <p><Texto t={c.texto} negro /></p>
    {#if c.tutorial && tutorialDe(c.tutorial)}<button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: c.tutorial! }); }}>Tutorial</button>{/if}
    <button class="boton" onclick={() => { suena('clic'); paso++; }}>Otro consejo</button>
  </section>
{/if}

<style>
  .consejo { display: flex; align-items: center; gap: 12px; padding: 2px 6px; margin-top: 12px; }
  .consejo > :global(img) { flex: none; }
  p { flex: 1; min-width: 0; user-select: text; }
  .urge p { color: var(--amarillo); }
</style>
