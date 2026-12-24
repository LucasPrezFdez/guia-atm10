<script lang="ts">
  import { ajustarRuta, alternarObjetivo, enPartida, ir, marcarObjetivos, tutorialDe } from '../lib/estado.svelte';
  import { completa, cuantos, cumplido, ETAPAS, etapaActual, porMision, rutaAcabada, type Objetivo } from '../lib/ruta.svelte';
  import { ayuda } from '../lib/acciones';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import Consejo from '../componentes/Consejo.svelte';
  import Icono from '../componentes/Icono.svelte';
  import Texto from '../componentes/Texto.svelte';

  let { etapa }: { etapa?: string } = $props();
  const elegida = $derived(ETAPAS.findIndex((e) => e.id === etapa));
  const i = $derived(elegida < 0 ? etapaActual() : elegida);
  const e = $derived(ETAPAS[i]);
  let pagina: HTMLElement;
  const abre = (n: number) => { suena('clic'); ajustarRuta({ p: 'ruta', etapa: ETAPAS[n].id }); pagina.scrollTop = 0; };
  function marca(o: Objetivo) {
    if (porMision(o)) return;
    suena(cumplido(o) ? 'clic' : 'orbe');
    alternarObjetivo(o.id);
  }
  const faltan = $derived(e.objetivos.filter((o) => !cumplido(o)));
</script>

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('cat-progresion')}></div>
  <div class="cuerpo">
    <nav aria-label="Etapas">
      <h1>Ruta a la ATM Star</h1>
      {#each ETAPAS as x, n (x.id)}
        <button class="etapa" class:on={n === i} class:hecha={completa(x)} aria-current={n === i ? 'step' : undefined} onclick={() => abre(n)}>
          <Icono clave={'i/' + x.icono} tam={32} />
          <span class="n"><span>{n + 1}. {x.nombre}</span><span class="barrita"><i style:width="{(cuantos(x) / x.objetivos.length) * 100}%"></i></span></span>
          <span class="q">{#if n === etapaActual() && !rutaAcabada()}<b>Ahora</b>{:else}{cuantos(x)}/{x.objetivos.length}{/if}</span>
        </button>
      {/each}
    </nav>
    <div class="hoja" data-sitio bind:this={pagina}>
      <header class="sombra"><Icono clave={'i/' + e.icono} tam={64} /><div><h2>{e.nombre}</h2><p><Texto t={e.resumen} negro /></p></div></header>
      <section class="panel">
        <div class="cab"><h3>Objetivos: {cuantos(e)} de {e.objetivos.length}</h3>
          {#if faltan.length}<button class="boton" onclick={() => { suena('orbe'); marcarObjetivos(faltan.map((o) => o.id)); }}>Ya he pasado esta etapa</button>{/if}
        </div>
        <p class="suave">{enPartida() ? 'Se marcan solos con tus misiones.' : 'Con la partida conectada se marcan solos.'} Si ya tienes algo y no sale marcado, pulsa su casilla.</p>
        {#each e.objetivos as o (o.id)}
          {@const ya = cumplido(o)}
          <div class="objetivo" class:ya>
            <button class="casilla hundido" role="checkbox" aria-checked={ya} aria-disabled={porMision(o)} aria-label={o.texto} onclick={() => marca(o)}
              use:ayuda={() => ({ titulo: porMision(o) ? 'Hecho: lo dice tu misión' : cumplido(o) ? 'Marcado a mano' : 'Sin hacer', pista: porMision(o) ? undefined : cumplido(o) ? 'Clic: desmarcar' : 'Clic: marcar como hecho' })}>{#if ya}<svg viewBox="0 0 8 8" width="24" height="24" shape-rendering="crispEdges"><path d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1v2H6v1H5v1H4v1H2V6H1V5H0z" /></svg>{/if}</button>
            {#if o.objeto}<button class="dibujo" data-obj={o.objeto} aria-label="Ver recetas" onclick={() => { suena('clic'); ir({ p: 'recetas', id: o.objeto, rol: 0 }); }}><Icono clave={'i/' + o.objeto} tam={32} /></button>{:else}<span class="dibujo"></span>{/if}
            <div class="tx"><b><Texto t={o.texto} /></b><span><Texto t={o.porque} /></span></div>
            {#if o.tutorial && tutorialDe(o.tutorial)}<button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: o.tutorial! }); }}>Tutorial</button>{/if}
          </div>
        {/each}
      </section>
      <div class="dos">
        <section class="panel"><h3>Consejos</h3><ul>{#each e.consejos as c}<li><Texto t={c} /></li>{/each}</ul></section>
        <section class="panel"><h3 class="mal">Evita esto</h3><ul>{#each e.evita as c}<li><Texto t={c} /></li>{/each}</ul>
          <h3 class="sigue">Cuándo seguir</h3><p><Texto t={e.lista} /></p>
          {#if ETAPAS[i + 1]}<button class="boton" onclick={() => abre(i + 1)}>Ver la siguiente: {ETAPAS[i + 1].nombre}</button>
          {:else}<button class="boton" onclick={() => { suena('clic'); ir({ p: 'estrella' }); }}>Abrir el árbol de la ATM Star</button>{/if}
        </section>
      </div>
      <Consejo />
    </div>
  </div>
</div>

<style>
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: flex; }
  nav { width: 340px; flex: none; overflow: auto; background: rgb(0 0 0 / .62); border-right: 2px solid #000; padding: 8px 0 calc(var(--hud) + 56px); text-shadow: var(--sombra); }
  h1 { font-size: 24px; line-height: 32px; color: var(--amarillo); padding: 8px 12px; }
  .etapa { display: flex; align-items: center; gap: 10px; width: 100%; padding: 6px 12px; color: #d0d0d0; }
  .etapa:hover { background: #ffffff20; }
  .etapa.on { background: #ffffff30; color: #fff; box-shadow: inset 4px 0 0 #fff; }
  .etapa.hecha .n > span:first-child { color: var(--verde); }
  .n { flex: 1; min-width: 0; display: grid; gap: 3px; }
  .barrita { height: 6px; background: #1d2a12; box-shadow: 0 0 0 1px #000; }
  .barrita i { display: block; height: 100%; background: linear-gradient(#b6f26c 50%, #6fb32c 0); }
  .q { color: #a8a8a8; } .q b { font-weight: 400; color: var(--amarillo); }
  .hoja { flex: 1; min-width: 0; overflow: auto; padding: 16px 20px calc(var(--hud) + 64px); }
  .hoja > * { max-width: 1040px; }
  header { display: flex; gap: 16px; align-items: center; padding-bottom: 12px; }
  header > :global(img) { flex: none; }
  h2 { font-size: 32px; line-height: 40px; }
  h3 { color: #202020; }
  .cab { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
  .suave { color: var(--panel-suave); padding-bottom: 6px; }
  .objetivo { display: flex; align-items: center; gap: 12px; padding: 8px 4px; border-top: 2px solid #a0a0a0; }
  .casilla { width: 32px; height: 32px; flex: none; display: grid; place-items: center; }
  .casilla:hover:not([aria-disabled='true']) { background: #a5a5a5; }
  .casilla[aria-disabled='true'] { cursor: default; }
  .casilla path { fill: #7dff5c; }
  .dibujo { width: 32px; height: 32px; flex: none; }
  .tx { flex: 1; min-width: 0; display: grid; user-select: text; }
  .tx b { font-weight: 400; color: #202020; }
  .tx span { color: var(--panel-suave); }
  .ya .tx b { color: #1d5c1d; }
  .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-top: 12px; align-items: start; }
  ul { margin: 0; padding: 4px 0 4px 20px; list-style: square; user-select: text; }
  li { padding: 3px 0; }
  .mal { color: #8a1c1c; }
  .sigue { padding-top: 10px; }
  .dos .boton { margin-top: 10px; white-space: normal; }
  @media (max-width: 1160px) { nav { width: 280px; } .dos { grid-template-columns: 1fr; } }
</style>
