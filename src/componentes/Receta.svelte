<script lang="ts">
  import type { Receta } from '../lib/tipos';
  import Ranura from './Ranura.svelte';
  import Icono from './Icono.svelte';
  import { ayuda } from '../lib/acciones';
  import { ir, nombre } from '../lib/estado.svelte';
  let { r, alPulsar }: { r: Receta; alPulsar?: (id: string) => void } = $props();
  const rejilla = $derived(r.ancho > 0);
  const grande = $derived(r.ancho > 5 || r.entradas.length > 24);
</script>

<article class="receta panel">
  <header>
    {#if r.maquina}
      <button class="maquina" data-obj={r.maquina} onclick={() => ir({ p: 'recetas', id: r.maquina!, rol: 0 })} use:ayuda={() => ({ titulo: nombre(r.maquina!) || '…', lineas: ['Se hace aquí'] })}><Icono clave={'i/' + r.maquina} tam={32} /></button>
    {/if}
    <span class="nombre">{r.titulo}</span>
    {#if r.estado}<span class="sello" use:ayuda={() => ({ titulo: r.estado === 'cambiada' ? 'Receta cambiada por ATM10' : 'Receta añadida por ATM10', lineas: ['No vale la de la wiki del mod'] })}>ATM10</span>{/if}
  </header>
  <div class="cuerpo">
    {#if rejilla}
      <div class="rejilla" style:grid-template-columns="repeat({r.ancho}, auto)">
        {#each r.entradas as h}<Ranura hueco={h} tam={32} {alPulsar} />{/each}
      </div>
    {:else}
      <div class="lista" class:grande>
        {#each r.entradas.filter(Boolean) as h}<Ranura hueco={h} tam={32} {alPulsar} />{/each}
      </div>
    {/if}
    <img class="flecha" src="http://icono.localhost/mc/gui/flecha.png" alt="" />
    <div class="salida">
      {#each r.salidas.filter(Boolean) as h, i}<Ranura hueco={h} tam={i === 0 ? 48 : 32} {alPulsar} />{/each}
    </div>
  </div>
  {#if r.notas.length}<footer>{#each r.notas as n}<span>{n}</span>{/each}</footer>{/if}
</article>

<style>
  .receta { padding: 4px 8px 8px; content-visibility: auto; contain-intrinsic-size: auto 190px; }
  header { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .nombre { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .sello { font-size: 8px; line-height: 16px; padding: 0 6px; background: #3f3f3f; color: var(--amarillo); }
  .cuerpo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 4px 0; }
  .rejilla { display: grid; }
  .lista { display: flex; flex-wrap: wrap; max-width: 180px; }
  .lista.grande { max-width: 324px; }
  .flecha { width: 48px; height: 34px; }
  .salida { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; max-width: 240px; }
  footer { display: flex; flex-wrap: wrap; gap: 2px 16px; color: var(--panel-suave); padding-top: 6px; }
  .maquina:hover { filter: brightness(1.2); }
</style>
