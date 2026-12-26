<script lang="ts">
  // La guía de un boss, igual para todos: qué llevar, cómo encontrarlo, cómo llegar, cómo invocarlo, la pelea y qué ganas
  import { setContext, untrack } from 'svelte';
  import { alternarBoss, ir, nombre } from '../../lib/estado.svelte';
  import { BRUJULA, cazado, METODOS, puestoDe, siguienteDe, type Cosa, type Guia, type Paso } from '../../lib/caza/caza.svelte';
  import { JEFES, type Jefe } from '../../lib/fichas.svelte';
  import { suena } from '../../lib/sonido';
  import FichaJefe from '../FichaJefe.svelte';
  import Icono from '../Icono.svelte';
  import Ranura from '../Ranura.svelte';
  import Texto from '../Texto.svelte';
  import Plano from './Plano.svelte';

  let { j, g, hoja, abre }: { j: Jefe; g: Guia; hoja?: HTMLElement; abre: (id: string) => void } = $props();
  setContext('ficha-propia', untrack(() => 'b/' + j.id));
  setContext('nombre-propio', untrack(() => j.nombre.replace(/ \(.*/, '')));
  const siguiente = $derived(siguienteDe(j.id)), nombreSig = $derived(JEFES.find((x) => x.id === siguiente)?.nombre), hecho = $derived(cazado(j.id));
  const NECESARIO = { 'atm-star': 'Hace falta para la ATM Star', progreso: 'Conviene para avanzar', opcional: 'Opcional' };
  const puesto = $derived(puestoDe(j.id));
  const deLado = $derived(!!g.plano && g.plano.ancho / (g.plano.yMax - g.plano.yMin) <= 1.45);
  const deCataclysm = $derived(j.mod === 'cataclysm' && !!g.brujula);
  const nombreDe = (c: Cosa) => (c.n && c.n > 1 ? `${c.n} ` : '') + (c.nombre ?? nombre(c.o));

  const partes = $derived([['equipo', 'Equipo'], ['encontrar', 'Buscar'], ...(g.llega.length ? [['llegar', 'Llegar']] : []), ...(g.invoca.length ? [['invocar', 'Empezar']] : []), ['pelea', 'Pelea'], ...(j.ataques.length ? [['ataques', 'Ataques']] : []), ['premio', 'Premio']]);
  let activa = $state('equipo'), botin = $state(false);
  // Se ilumina el último bloque que ya ha pasado por arriba. «Encontrar» está al lado de «Equipo»: nunca le toca
  function mira() {
    if (!hoja) return;
    const tope = hoja.getBoundingClientRect().top + 60;
    activa = partes.filter(([id]) => id !== 'encontrar' && (document.getElementById('g-' + id)?.getBoundingClientRect().top ?? 1e9) <= tope).at(-1)?.[0] ?? 'equipo';
  }
  $effect(() => { const h = hoja; if (!h) return; h.addEventListener('scroll', mira, { passive: true }); return () => h.removeEventListener('scroll', mira); });
  const salta = (id: string) => { suena('clic'); document.getElementById('g-' + id)?.scrollIntoView(); };
  function acaba() {
    if (!hecho) alternarBoss(j.id);
    suena(hecho ? 'pagina' : 'orbe');
    if (siguiente) abre(siguiente);
  }
</script>

{#snippet cosas(l: Cosa[])}<div class="objs">{#each l as c}<div><Ranura hueco={{ o: [c.o] }} tam={32} /><span><b>{nombreDe(c)}</b><i>{c.para}</i></span></div>{/each}</div>{/snippet}
{#snippet pasos(l: Paso[], numeros = false)}
  <ol>{#each l as p, n}<li class:con={!!p.o}>{#if numeros}<span class="n">{n + 1}</span>{:else}<span class="p"></span>{/if}<div><b>{p.t}</b><Texto t={p.d} /></div>{#if p.o}<Ranura hueco={{ o: [p.o] }} tam={32} />{/if}</li>{/each}</ol>
{/snippet}

<header class="cabeza">
  <div class="hundido"><Icono clave={'i/' + j.icono} tam={64} /></div>
  <div><h1>{j.nombre}</h1><p class="meta">{[g.lugar, j.dimension, puesto && NECESARIO[puesto.necesario]].filter(Boolean).join(' · ')}</p><p><Texto t={g.objetivo} negro /></p></div>
</header>
<div class="indice" role="navigation" aria-label="Partes de la guía">{#each partes as [id, t] (id)}<button class:on={activa === id} onclick={() => salta(id)}>{t}</button>{/each}</div>

<div class="guia">
  <section class="panel listo"><p><b>¿Puedes ir ya?</b> <Texto t={g.listo} /></p>{#if puesto}<p><b>¿Por qué ahora?</b> <Texto t={puesto.porque} /></p>{/if}</section>
  <section class="panel" id="g-datos"><h2>Sus estadísticas</h2><FichaJefe {j} parte="cifras" /><p class="nota">2 puntos son un corazón. El daño es sin tu armadura, en dificultad normal.</p></section>
  <section class="panel equipo" id="g-equipo"><h2>Qué llevar</h2>{@render cosas(g.lleva)}</section>
  <section class="panel busca" id="g-encontrar"><h2>Cómo encontrarlo</h2>{@render pasos(g.encuentra)}
    {#if g.brujula}<div class="via"><Ranura hueco={{ o: [BRUJULA] }} tam={32} /><span><i>¿Tienes la Explorer's Compass? Busca</i><b>{g.brujula}</b></span></div>{/if}
  </section>
  {#if g.llega.length}
    <section class="panel" id="g-llegar"><h2>Cómo llegar hasta él</h2>
      <div class:dos={deLado} class:apaisado={g.plano && !deLado}>
        {#if g.plano}<div><Plano p={g.plano} jefe={j.icono} /></div>{/if}
        {@render pasos(g.llega, true)}
      </div>
      {#if g.vuelas}<p class="vuelas"><b>Si ya vuelas</b><Texto t={g.vuelas} /></p>{/if}
    </section>
  {/if}
  {#if g.invoca.length}<section class="panel" id="g-invocar"><h2>Cómo empezar la pelea</h2>{@render pasos(g.invoca)}</section>{/if}
  <section class="panel" id="g-pelea"><h2>La pelea</h2>
    <div class="momento cab"><span>Si pasa esto</span><span>Haz esto</span></div>
    {#each g.pelea as m}<div class="momento"><span><Texto t={m.si} objetos={false} /></span><span><Texto t={m.haz} /></span></div>{/each}
  </section>
  {#if j.ataques.length}<section class="panel" id="g-ataques"><h2>Todos sus ataques</h2><FichaJefe {j} parte="ataques" /></section>{/if}
  <section class="muerte"><Icono clave="i/minecraft:skeleton_skull" tam={48} /><div><b>El error que mata</b><Texto t={g.error} negro /></div></section>
  <section class="panel" id="g-premio"><h2>Qué ganas</h2><div class:una={g.ganas.length === 1}>{@render cosas(g.ganas)}</div>{#if g.repetir}<p class="repetir"><b>¿Otra vez?</b> <Texto t={g.repetir} /></p>{/if}</section>
  <button class="boton final" onclick={acaba}>
    {#if !hecho}<svg viewBox="0 0 8 8" width="24" height="24" shape-rendering="crispEdges" fill="#7dff5c"><path d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1v2H6v1H5v1H4v1H2V6H1V5H0z" /></svg>{/if}
    {hecho ? (siguiente ? '' : 'Ya lo has matado. Era el último') : siguiente ? 'Lo he matado. ' : 'Lo he matado. Era el último'}{siguiente ? `Siguiente: ${nombreSig}` : ''}
  </button>
  {#if deCataclysm}
    <details class="panel"><summary>Cómo funcionan los ojos y las brújulas</summary>
      {#each METODOS as m (m.nombre)}<div class="metodo"><Ranura hueco={{ o: [m.icono] }} tam={32} /><div><b>{m.nombre}</b><p><Texto t={m.para} /></p><ul>{#each [...m.pasos, ...m.datos] as x}<li><Texto t={x} /></li>{/each}</ul></div></div>{/each}
    </details>
  {/if}
  <details class="panel" bind:open={botin}><summary>Todo lo que suelta y su tutorial</summary>{#if botin}<FichaJefe {j} parte="botin" />{/if}</details>
</div>

<style>
  b, i { font-weight: 400; font-style: normal; }
  .cabeza { display: flex; align-items: center; gap: 14px; padding: 10px 0 8px; text-shadow: var(--sombra); }
  .cabeza .hundido { flex: none; width: 68px; height: 68px; }
  h1 { font-size: 32px; line-height: 36px; }
  .meta { color: #ffd86b; }
  .indice { position: sticky; top: 0; z-index: 5; display: flex; gap: 2px; margin-bottom: 8px; background: #000; box-shadow: 0 0 0 2px #000; }
  .indice button { flex: 1; height: 36px; text-align: center; background: #2b2b2b; color: #d0d0d0; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #4a4a4a, inset -2px -2px 0 #151515; }
  .indice button:hover { background: #3a3a3a; color: #fff; }
  .indice .on { color: var(--amarillo); background: #1a1a1a; box-shadow: inset 0 -4px 0 var(--amarillo); }
  .guia { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 8px; user-select: text; }
  .guia > * { grid-column: 1 / -1; scroll-margin-top: 44px; }
  .guia .equipo { grid-column: span 5; }
  .guia .busca { grid-column: span 7; }
  .guia .panel { color: #202020; }
  .listo b, .repetir b, .vuelas b { color: #2f3fb0; }
  .nota { color: var(--panel-suave); }
  h2 { font-size: 24px; line-height: 32px; color: #202020; padding-bottom: 4px; }
  .objs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
  .equipo .objs, .una .objs { grid-template-columns: 1fr; }
  .objs > div, .via { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .objs span, .via span { min-width: 0; display: grid; line-height: 20px; overflow-wrap: anywhere; }
  .objs i { color: var(--panel-suave); }
  .via { padding: 6px 8px; margin-top: 6px; background: #2b2b2b; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #101010, inset -2px -2px 0 #5a5a5a; }
  .via i { color: #b0b0b0; } .via b { color: var(--amarillo); }
  .dos { display: grid; grid-template-columns: 480px minmax(0, 1fr); gap: 14px; align-items: start; }
  .apaisado { display: grid; gap: 10px; }
  .vuelas, .repetir { margin-top: 8px; padding: 6px 10px; background: #d6d6d6; box-shadow: inset 4px 0 0 #2f3fb0; }
  .vuelas b { display: block; }
  ol { margin: 0; padding: 0; list-style: none; }
  ol li { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 10px; padding: 8px 0; border-top: 2px solid #a8a8a8; }
  ol li.con { grid-template-columns: 28px minmax(0, 1fr) auto; }
  ol li:first-child { border-top: 0; padding-top: 0; }
  ol b { display: block; color: #1d5c1d; }
  .n { display: grid; place-items: center; width: 28px; height: 28px; background: #ffe14d; color: #202020; box-shadow: 0 0 0 2px #202020 inset; }
  .p { width: 12px; height: 12px; margin: 6px 8px; background: #1d5c1d; }
  .momento { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); border-top: 2px solid #a8a8a8; }
  .momento > * { padding: 8px 10px; }
  .momento > :first-child { color: #7a1717; padding-left: 0; }
  .momento > :last-child { color: #17501a; }
  .momento.cab { border: 0; }
  .momento.cab > * { padding-top: 0; padding-bottom: 4px; color: var(--panel-suave); }
  .muerte { display: flex; gap: 14px; align-items: center; padding: 12px 16px; background: #5c1010; box-shadow: inset 4px 4px 0 #a83232, inset -4px -4px 0 #2e0606, 0 0 0 2px #000; text-shadow: var(--sombra); }
  .muerte b { display: block; color: #ff9a9a; }
  .final { min-height: 56px; white-space: normal; }
  summary { cursor: pointer; list-style: none; display: flex; gap: 10px; align-items: center; }
  summary::before { content: '+'; width: 24px; height: 24px; display: grid; place-items: center; background: #2b2b2b; color: var(--amarillo); }
  details[open] > summary::before { content: '-'; }
  .metodo { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 12px; padding: 8px 0; border-top: 2px solid #a8a8a8; margin-top: 8px; }
  .metodo b { color: #1d5c1d; }
  ul { margin: 0; padding-left: 20px; list-style: square; }
  @container hoja (max-width: 820px) {
    .guia .equipo, .guia .busca { grid-column: 1 / -1; }
    .equipo .objs { grid-template-columns: 1fr 1fr; }
    .dos { grid-template-columns: minmax(0, 1fr); }
  }
</style>
