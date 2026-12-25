<script lang="ts">
  import { ajustarRuta, type Ruta } from '../lib/estado.svelte';
  import { ayuda } from '../lib/acciones';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import Icono from '../componentes/Icono.svelte';
  import Catalogo from '../componentes/ars/Catalogo.svelte';
  import Creador from '../componentes/ars/Creador.svelte';
  import Glifos from '../componentes/ars/Glifos.svelte';
  import Objetos from '../componentes/ars/Objetos.svelte';
  import Mana from '../componentes/ars/Mana.svelte';

  let { ruta }: { ruta: Extract<Ruta, { p: 'hechizos' }> } = $props();
  const VISTAS = [
    { id: 'hechizos', nombre: 'Hechizos', icono: 'i/ars_nouveau:spell_parchment' },
    { id: 'crear', nombre: 'Crea el tuyo', icono: 'i/ars_nouveau:scribes_table' },
    { id: 'glifos', nombre: 'Todos los glifos', icono: 'i/ars_nouveau:blank_glyph' },
    { id: 'objetos', nombre: 'Dónde equiparlos', icono: 'i/ars_nouveau:archmage_spell_book' },
    { id: 'mana', nombre: 'Maná y daño', icono: 'i/ars_nouveau:source_gem' },
  ] as const;
  const vista = $derived(ruta.vista ?? 'hechizos');
</script>

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={fondo('cat-magia')}></div>
  <div class="ancho">
    <div class="pestanas" role="tablist">
      {#each VISTAS as v (v.id)}
        <button role="tab" class="pest" aria-selected={vista === v.id} aria-label={v.nombre} onclick={() => { suena('clic'); ajustarRuta({ p: 'hechizos', vista: v.id }); }} use:ayuda={() => ({ titulo: v.nombre })}><Icono clave={v.icono} tam={32} /></button>
      {/each}
    </div>
    <section class="panel caja">
      {#if vista === 'crear'}<Creador ids={ruta.glifos ?? []} />
      {:else if vista === 'glifos'}<Glifos id={ruta.id} busca={ruta.busca} />
      {:else if vista === 'objetos'}<Objetos id={ruta.id} />
      {:else if vista === 'mana'}<Mana />
      {:else}<Catalogo tema={ruta.tema} id={ruta.id} busca={ruta.busca} />{/if}
      <p class="nota">Sacado del código y la configuración de ATM10 8.7, no de una partida: si tu servidor ha cambiado los glifos, sus números mandan. 2 de daño son un corazón.</p>
    </section>
  </div>
</div>

<style>
  .pestanas { display: flex; gap: 2px; padding-left: 8px; margin-bottom: -8px; position: relative; flex-wrap: wrap; }
  .pest { width: 52px; height: 64px; padding: 14px 0 0 10px; background: url('http://icono.localhost/mc/gui/container/creative_inventory/tab_top_unselected_2.png') 0 0 / 52px 64px; image-rendering: pixelated; }
  .pest[aria-selected='true'] { background-image: url('http://icono.localhost/mc/gui/container/creative_inventory/tab_top_selected_2.png'); z-index: 1; }
  .pest:focus-visible { outline-offset: -8px; outline-color: #000; }
  .caja { padding: 4px 8px 8px; min-height: 420px; }
  .nota { padding: 16px 4px 4px; color: var(--panel-suave); }
  /* Lo comparten las cinco vistas */
  .caja :global(.mandos) { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .caja :global(.mandos h1) { flex: 1; font-size: 24px; line-height: 32px; min-width: 240px; }
  .caja :global(.mandos .campo) { width: 260px; }
  .caja :global(h2) { display: flex; align-items: center; gap: 12px; padding: 16px 0 8px; font-size: 24px; line-height: 32px; }
  .caja :global(.suave) { color: var(--panel-suave); }
  .caja :global(.cartas) { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(400px, 100%), 1fr)); gap: 8px; }
  .caja :global(.carta) { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .caja :global(.carta.sel) { outline: 4px solid #8a35c4; outline-offset: -2px; }
  .caja :global(.carta h3) { color: #5b1a86; overflow-wrap: anywhere; }
  .caja :global(.carta p) { overflow-wrap: anywhere; }
  .caja :global(.aviso) { color: #8a2a1a; }
  .caja :global(.etis) { display: flex; flex-wrap: wrap; gap: 4px; }
  .caja :global(.eti) { padding: 0 8px; background: #2a1a38; color: #e6d9f0; text-shadow: var(--sombra); white-space: nowrap; }
  .caja :global(.eti.mana) { background: #1f4fa3; color: #cfe2ff; }
  .caja :global(.filtros) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 8px 0; }
  .caja :global(.chip) { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .caja :global(.chip:hover) { background: #e6d3f5; }
  .caja :global(.chip[aria-pressed='true']) { background: #8a35c4; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #00000060, inset -2px -2px 0 #ffffff40; }
  .caja :global(.nada) { padding: 40px; text-align: center; color: var(--panel-suave); }
  .caja :global(select) { font: inherit; height: 40px; max-width: 100%; padding: 0 8px; color: #fff; background: #000; border: 2px solid #a0a0a0; }
</style>
