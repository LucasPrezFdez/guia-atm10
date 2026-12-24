<script lang="ts">
  // De dónde sale un objeto además de sus recetas: menas, bichos, cofres, misiones…
  import { ajustes, globoObjeto, ir } from '../lib/estado.svelte';
  import { globoFicha, jefeDeEntidad } from '../lib/fichas.svelte';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Sitio } from '../lib/tipos';
  import Icono from './Icono.svelte';
  import Texto from './Texto.svelte';

  let { lista, maximo = 99, alPulsar }: { lista: Sitio[]; maximo?: number; alPulsar?: (clave: string) => void } = $props();
  const DIBUJO: Record<Sitio['t'], string> = {
    propio: 'writable_book', igual: 'name_tag', mundo: 'filled_map', bicho: 'iron_sword', picar: 'iron_pickaxe', cofre: 'chest', cepillar: 'brush', trueque: 'gold_ingot',
    pesca: 'fishing_rod', esquilar: 'shears', sniffer: 'sniffer_egg', regalo: 'emerald', gato: 'string', mision: 'writable_book', nota: 'barrier',
  };
  let entero = $state(false);
  const ve = $derived(entero ? lista : lista.slice(0, maximo));
  const unidos = (d: string) => d.replace(/^siempre(, | · |$)/, (_, x: string) => (x ? 'siempre' + x : 'siempre'));
</script>

<ul>
  {#each ve as s}
    {@const jefe = s.e ? jefeDeEntidad(s.e) : undefined}
    <li>
      <Icono clave={'i/' + (s.o && s.t !== 'cepillar' ? s.o : 'minecraft:' + DIBUJO[s.t])} tam={24} />
      <div>
        {#if s.o}{@const o = s.o}<button class="obj" data-obj={o} onclick={() => { if (alPulsar) alPulsar(o); else { suena('clic'); ir({ p: 'recetas', id: o, rol: 0 }); } }} use:ayuda={() => globoObjeto(o)}>{s.x}</button>
        {:else if jefe}<button class="jefe" data-ficha={'b/' + jefe.id} use:ayuda={() => globoFicha('b/' + jefe.id, ajustes.teclaNombre)}>{s.x}</button>
        {:else if s.q}<button class="obj" onclick={() => { suena('clic'); ir({ p: 'misiones', capitulo: s.c, mision: s.q }); }}>{s.x}</button>
        {:else}<Texto t={s.x} />{/if}
        {#if s.d}<i>{unidos(s.d)}</i>{/if}
        {#if s.mas}<i>y {num(s.mas)} {s.mas === 1 ? 'sitio' : 'sitios'} más</i>{/if}
      </div>
    </li>
  {/each}
</ul>
{#if lista.length > maximo}<button class="mas" onclick={() => { suena('clic'); entero = !entero; }}>{entero ? 'Ver menos' : `Ver ${num(lista.length - maximo)} más`}</button>{/if}

<style>
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  li { display: flex; gap: 10px; align-items: flex-start; color: #202020; min-width: 0; }
  li > :global(*:first-child) { flex: none; }
  div { min-width: 0; overflow-wrap: anywhere; user-select: text; }
  i { display: block; font-style: normal; color: var(--panel-suave); line-height: 20px; }
  .obj, .jefe { border-bottom: 2px solid #0b4f7760; color: #0b4f77; }
  .jefe { color: #9b1c1c; border-color: #9b1c1c60; }
  .obj:hover, .jefe:hover { background: #ffe9a3; color: #000; }
  .mas { color: #2f3fb0; text-decoration: underline; text-underline-offset: 4px; padding-top: 4px; }
</style>
