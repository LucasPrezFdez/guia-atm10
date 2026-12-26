<script lang="ts">
  // La armadura que se está haciendo cada uno, paso a paso. Es el tutorial hecho lista de tareas
  import plan from '../../lib/equipo/plan.json';
  import { enPartida, ir, tengo, tutorialDe } from '../../lib/estado.svelte';
  import { alternarPaso, guardarEquipos, mio, type Fase, type Paso } from '../../lib/equipo/equipo.svelte';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';
  import Texto from '../Texto.svelte';

  const GUIA = 'armadura-de-diamante-a-unobtainium-paso-a-paso';
  const RUTAS = [
    { id: 'normal', nombre: 'Normal', icono: 'i/allthemodium:unobtainium_chestplate', que: 'Aguanta más: 90 % menos de daño mágico, inmune al vacío y sin empujones.' },
    { id: 'arcanist', nombre: 'Arcanist', icono: 'i/allthearcanistgear:unobtainium_robes', que: 'Para usar hechizos: +1.800 de maná, +48 de Spell Power y 12 hilos.' },
  ] as const;
  const fases = $derived((plan as unknown as Fase[]).filter((f) => !f.ruta || f.ruta === mio.ruta));
  const pasos = $derived(fases.flatMap((f) => f.pasos));
  const hechos = $derived(pasos.filter((p) => mio.pasos.includes(p.id)).length);
  const sigue = $derived(pasos.find((p) => !mio.pasos.includes(p.id)));
  const marca = (p: Paso) => { suena(mio.pasos.includes(p.id) ? 'clic' : 'orbe'); alternarPaso(p.id); };
  const abre = (seccion?: string) => { suena('pagina'); ir({ p: 'tutorial', id: GUIA, seccion }); };
</script>

<div class="mandos"><h1>Mi armadura</h1>{#if tutorialDe(GUIA)}<button class="boton" onclick={() => abre()}><Icono clave="i/minecraft:knowledge_book" tam={24} />Tutorial completo</button>{/if}</div>
<div class="rutas" role="radiogroup" aria-label="Qué armadura te haces">
  {#each RUTAS as r (r.id)}
    <button role="radio" aria-checked={mio.ruta === r.id} onclick={() => { suena('clic'); mio.ruta = r.id; guardarEquipos(); }}><Icono clave={r.icono} tam={64} /><span><b>{r.nombre}</b><i>{r.que}</i></span></button>
  {/each}
</div>
<p class="suave">No se puede pasar de una a otra: elige antes de gastar la armadura de diamante. Los materiales son los mismos.</p>
<div class="avance"><i style:width="{(hechos / pasos.length) * 100}%"></i><span>{hechos} de {pasos.length} pasos</span></div>
{#each fases as f (f.id)}
  <h2><Icono clave={'i/' + f.icono} tam={32} /><span>{f.nombre}</span>{#if tutorialDe(GUIA)}<button class="boton" onclick={() => abre(f.seccion)}>Cómo se hace</button>{/if}</h2>
  {#each f.pasos as p (p.id)}
    {@const ya = mio.pasos.includes(p.id)}
    <div class="paso" class:ya class:sigue={p === sigue}>
      <button class="casilla hundido" role="checkbox" aria-checked={ya} aria-label={p.texto} onclick={() => marca(p)}>{#if ya}<svg viewBox="0 0 8 8" width="24" height="24" shape-rendering="crispEdges"><path d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1v2H6v1H5v1H4v1H2V6H1V5H0z" /></svg>{/if}</button>
      {#if p.objeto}<button data-obj={p.objeto} aria-label="Ver recetas" onclick={() => { suena('clic'); ir({ p: 'recetas', id: p.objeto, rol: 0 }); }}><Icono clave={'i/' + p.objeto} tam={32} /></button>{/if}
      <div class="tx"><b><Texto t={p.texto} /></b><span><Texto t={p.detalle} /></span></div>
      {#if enPartida()}{#each p.lleva ?? [] as [id, n] (id)}<span class="llevas" class:basta={tengo(id) >= n}>Llevas {tengo(id)} de {n}</span>{/each}{/if}
    </div>
  {/each}
{/each}

<style>
  .rutas { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); gap: 8px; padding: 8px 0; }
  .rutas button { display: flex; align-items: center; gap: 14px; padding: 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .rutas button[aria-checked='true'] { outline: 4px solid #2f8f2f; outline-offset: -2px; }
  .rutas span { display: grid; } .rutas b { font-weight: 400; font-size: 24px; line-height: 32px; } .rutas i { font-style: normal; color: var(--panel-suave); }
  .avance { position: relative; height: 28px; margin-top: 8px; background: #1d2a12; box-shadow: 0 0 0 2px #000; text-align: center; color: #fff; text-shadow: var(--sombra); }
  .avance i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(#6fb32c 50%, #4f8a1c 0); } .avance span { position: relative; }
  h2 span { flex: 1; }
  .paso { display: flex; align-items: center; gap: 12px; padding: 8px 4px; border-top: 2px solid #a0a0a0; }
  .paso.sigue { background: #e8f3da; }
  .casilla { width: 32px; height: 32px; flex: none; display: grid; place-items: center; }
  .casilla path { fill: #7dff5c; }
  .tx { flex: 1; min-width: 0; display: grid; user-select: text; }
  .tx b { font-weight: 400; color: #202020; } .tx span { color: var(--panel-suave); }
  .ya .tx b { color: #1d5c1d; }
  .llevas { flex: none; color: #8a2a1a; } .basta { color: #1d5c1d; }
</style>
