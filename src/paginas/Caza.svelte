<script lang="ts">
  // Los bosses en el orden en que conviene matarlos, y la guía del elegido
  import { ajustarRuta, alternarBoss } from '../lib/estado.svelte';
  import { cazado, guiaDe, ORDEN, tocaAhora, tramoDe, TRAMOS } from '../lib/caza/caza.svelte';
  import { JEFES } from '../lib/fichas.svelte';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import Guia from '../componentes/caza/Guia.svelte';
  import Icono from '../componentes/Icono.svelte';

  let { id }: { id?: string } = $props();
  const porId = new Map(JEFES.map((j) => [j.id, j]));
  const toca = $derived(tocaAhora());
  // Sin elegir ninguno se abre el que toca, y ahí se queda aunque se marque
  const primero = tocaAhora() ?? ORDEN[ORDEN.length - 1];
  const actual = $derived(id && guiaDe(id) ? id : primero);
  const j = $derived(porId.get(actual)!), g = $derived(guiaDe(actual)!);
  const tramo = $derived(tramoDe(actual)), esPrimero = $derived(tramo?.bosses[0].id === actual);
  const hechos = $derived(ORDEN.filter(cazado).length);
  let hoja = $state<HTMLElement>();
  $effect(() => { document.getElementById('caza-' + actual)?.scrollIntoView({ block: 'nearest' }); });
  function abre(x: string) { ajustarRuta({ p: 'caza', id: x }); hoja?.scrollTo(0, 0); }
  function marca(x: string) { suena(cazado(x) ? 'clic' : 'orbe'); ajustarRuta({ p: 'caza', id: actual }); alternarBoss(x); }
  function flechas(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const x = ORDEN[Math.max(0, Math.min(ORDEN.length - 1, ORDEN.indexOf(actual) + (e.key === 'ArrowDown' ? 1 : -1)))];
    suena('clic'); abre(x); document.getElementById('caza-' + x)?.focus();
  }
</script>

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('cat-dimensiones')}></div>
  <div class="cuerpo">
    <nav aria-label="Bosses por orden">
      <div class="arriba"><h1>Caza de bosses</h1><div class="cuenta"><span>Hechos</span><span>{hechos} de {ORDEN.length}</span></div><div class="barrita"><i style:width="{(hechos / ORDEN.length) * 100}%"></i></div></div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="lista" data-sitio onkeydown={flechas}>
        {#each TRAMOS as t (t.id)}
          <h2><span>{t.nombre}</span><i>{t.bosses.filter((b) => cazado(b.id)).length}/{t.bosses.length}</i></h2>
          {#each t.bosses as b (b.id)}
            {@const x = porId.get(b.id)!}{@const ya = cazado(b.id)}
            <div class="fila" class:hecha={ya} class:on={b.id === actual} class:toca={b.id === toca}>
              <button class="casilla hundido" role="checkbox" aria-checked={ya} aria-label="{x.nombre}: hecho" onclick={() => marca(b.id)}>{#if ya}<svg viewBox="0 0 8 8" width="20" height="20" shape-rendering="crispEdges"><path d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1v2H6v1H5v1H4v1H2V6H1V5H0z" /></svg>{/if}</button>
              <button class="jefe" id="caza-{b.id}" aria-current={b.id === actual ? 'true' : undefined} onclick={() => { suena('clic'); abre(b.id); }}>
                <Icono clave={'i/' + x.icono} tam={32} /><span><b>{x.nombre}</b><i>{ORDEN.indexOf(b.id) + 1} · {b.id === toca ? 'Te toca este' : x.dimension.includes(',') ? 'Varias dimensiones' : x.dimension === 'Cualquiera' ? 'Donde quieras' : x.dimension}</i></span>
              </button>
            </div>
          {/each}
        {/each}
      </div>
    </nav>
    <div class="hoja" data-sitio bind:this={hoja}>
      {#key actual}
        {#if tramo && esPrimero}<p class="tramo"><b>Empieza «{tramo.nombre}».</b> {tramo.resumen}</p>{/if}
        <Guia {j} {g} {hoja} {abre} />
      {/key}
    </div>
  </div>
</div>

<style>
  b, i { font-weight: 400; font-style: normal; }
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: flex; }
  nav { width: 320px; flex: none; display: flex; flex-direction: column; background: rgb(0 0 0 / .62); border-right: 2px solid #000; text-shadow: var(--sombra); }
  .arriba { padding: 8px 12px 12px; border-bottom: 2px solid #000; }
  h1 { font-size: 24px; line-height: 32px; color: var(--amarillo); }
  .cuenta { display: flex; justify-content: space-between; color: #c9c9c9; }
  .barrita { height: 8px; margin-top: 4px; background: #1d2a12; box-shadow: 0 0 0 2px #000; }
  .barrita i { display: block; height: 100%; background: linear-gradient(#b6f26c 50%, #6fb32c 0); }
  .lista { flex: 1; overflow: auto; padding-bottom: calc(var(--hud) + 8px); scroll-padding: 40px 0 var(--hud); }
  h2 { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; padding: 6px 12px; font-size: 16px; line-height: 24px; background: #1b1b1b; color: var(--amarillo); border-bottom: 2px solid #000; }
  h2 span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  h2 i { color: #a8a8a8; padding-left: 8px; }
  .fila { display: flex; align-items: center; padding-left: 12px; min-height: 52px; }
  .fila:hover { background: #ffffff20; }
  .fila.on { background: #ffffff30; box-shadow: inset 4px 0 0 #fff; }
  .casilla { width: 28px; height: 28px; flex: none; display: grid; place-items: center; }
  .casilla path { fill: #7dff5c; }
  .jefe { flex: 1; min-width: 0; min-height: 52px; display: flex; align-items: center; gap: 10px; padding: 2px 8px 2px 10px; }
  .jefe:focus-visible { outline-offset: -2px; }
  .jefe > span { min-width: 0; display: grid; line-height: 22px; }
  .jefe b { overflow-wrap: anywhere; }
  .jefe i { color: #a8a8a8; }
  .hecha b { color: var(--verde); }
  .toca .jefe i { color: var(--amarillo); }
  .hoja { flex: 1; min-width: 0; overflow: auto; padding: 0 20px calc(var(--hud) + 24px); container: hoja / inline-size; scroll-padding-top: 8px; }
  .hoja > :global(*) { max-width: 1000px; }
  .tramo { margin-top: 10px; padding: 8px 12px; background: rgb(0 0 0 / .6); box-shadow: inset 4px 0 0 var(--amarillo); text-shadow: var(--sombra); }
  .tramo b { color: var(--amarillo); }
  @media (max-width: 1160px) { nav { width: 280px; } }
</style>
