<script lang="ts">
  import { ajustarRuta, ir, nombreMod } from '../../lib/estado.svelte';
  import { buscarGlifos, ESCUELAS, GLIFO, GLIFOS, HECHIZOS, lineas, NIVELES, TIPOS } from '../../lib/ars/ars.svelte';
  import type { Medida, Tipo } from '../../lib/ars/motor';
  import { ayuda } from '../../lib/acciones';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';

  let { id, busca = '' }: { id?: string; busca?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(busca);
  let tipo = $state<Tipo | ''>(''), escuela = $state(''), niv = $state(0);
  const g = $derived(GLIFO.get(id ?? ''));
  const lista = $derived((q.trim() ? buscarGlifos(q) : GLIFOS).filter((x) => (!tipo || x.tipo === tipo) && (!escuela || x.escuelas.includes(escuela)) && (!niv || x.nivel === niv)));
  const usos = $derived(g ? HECHIZOS.filter((h) => h.glifos.some((x) => x.id === g.id)) : []);
  const chocan = $derived(g ? GLIFOS.filter((x) => x.id !== g.id && (x.prohibidos.includes(g.id) || g.prohibidos.includes(x.id))) : []);
  const abre = (x?: string) => { suena('clic'); ajustarRuta({ p: 'hechizos', vista: 'glifos', id: x }); document.querySelector('main [data-sitio]')?.scrollTo({ top: 0 }); };
  const base = (m: Medida) => lineas({ glifo: { ...g!, medidas: [{ ...m, con: undefined, sin: undefined }] }, pos: 0, aumentos: [] })[0].valor;
  const golpe = (m: Medida) => (m.tipo === 'dano' ? [m.tipoDano, m.atraviesa && 'atraviesa la armadura', m.poder && 'suma tu Spell Power', m.zona && 'a varios a la vez'].filter(Boolean).join(' · ') : '');
</script>

{#if g}
  <div class="mandos"><h1>{g.nombre}</h1><button class="boton" onclick={() => abre()}>Todos los glifos</button><button class="boton" onclick={() => { suena('pagina'); ir({ p: 'recetas', id: g.id, rol: 0 }); }}>Cómo se fabrica</button></div>
  <div class="ficha">
    <article class="carta">
      <div class="cab"><span class="hundido"><Icono clave={'i/' + g.id} tam={96} /></span>
        <div><div class="etis"><span class="eti">{TIPOS.find((t) => t.id === g.tipo)?.uno}</span><span class="eti mana">{g.coste} de maná</span><span class="eti">nivel {NIVELES[g.nivel]}</span>{#each g.escuelas as e}<span class="eti" style:background={ESCUELAS[e].color}>{ESCUELAS[e].nombre}</span>{/each}</div>
          <p>{g.resumen}</p><p class="suave">{nombreMod(g.id)}{#if g.inicial}{' · Lo sabes desde el principio'}{/if}{#if g.porHechizo}{` · Solo ${g.porHechizo === 1 ? 'uno' : g.porHechizo} por hechizo`}{/if}</p></div></div>
      {#if g.sinReceta}<p class="aviso">No tiene receta en ATM10.</p>{/if}
      {#if g.criatura}<h3>A una criatura</h3><p>{g.criatura}</p>{/if}
      {#if g.bloque}<h3>A un bloque</h3><p>{g.bloque}</p>{/if}
      {#if g.medidas.length}
        <h3>Números sin aumentos</h3>
        <dl>{#each g.medidas as m}<div class={m.tipo}><dt>{m.que}{#if m.si}<i>{m.si}</i>{/if}{#if golpe(m)}<i>{golpe(m)}</i>{/if}</dt><dd>{base(m)}</dd></div>{/each}</dl>
      {/if}
      {#each g.avisos as a}<p class="aviso">{a}</p>{/each}
    </article>
    <article class="carta">
      {#if g.tipo !== 'aumento'}
        <h3>Aumentos que admite</h3>
        {#each g.admite as a (a)}{@const x = GLIFO.get(a)}{#if x}
          <div class="aum"><button onclick={() => abre(a)} aria-label={x.nombre} use:ayuda={() => ({ titulo: x.nombre, lineas: [x.resumen] })}><Icono clave={'i/' + a} tam={32} /></button>
            <p><b>{x.nombre}</b> <span class="suave">{g.costes[a] ?? x.coste} de maná{g.limites[a] !== undefined ? ` · máximo ${g.limites[a]}` : ''}</span><br />{g.aumentos[a]}</p></div>
        {/if}{:else}<p>Ninguno.</p>{/each}
      {:else}
        <h3>Glifos que lo admiten</h3>
        <div class="muchos">{#each GLIFOS.filter((x) => x.admite.includes(g.id)) as x (x.id)}<button onclick={() => abre(x.id)} aria-label={x.nombre} use:ayuda={() => ({ titulo: x.nombre, lineas: [x.aumentos[g.id] ?? ''] })}><Icono clave={'i/' + x.id} tam={32} /></button>{/each}</div>
      {/if}
      {#if chocan.length}<h3>No se junta con</h3><div class="muchos">{#each chocan as x (x.id)}<button onclick={() => abre(x.id)} aria-label={x.nombre} use:ayuda={() => ({ titulo: x.nombre })}><Icono clave={'i/' + x.id} tam={32} /></button>{/each}</div>{/if}
      {#if usos.length}<h3>Hechizos que lo usan</h3><div class="usos">{#each usos as h (h.id)}<button class="chip" onclick={() => { suena('pagina'); ir({ p: 'hechizos', vista: 'hechizos', tema: h.tema, id: h.id }); }}>{h.nombre}</button>{/each}</div>{/if}
    </article>
  </div>
{:else}
  <div class="mandos"><h1>Todos los glifos</h1><input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar glifos" spellcheck="false" /></div>
  <div class="filtros">
    <button class="chip" aria-pressed={!tipo} onclick={() => { suena('clic'); tipo = ''; }}>Todos</button>
    {#each TIPOS as t (t.id)}<button class="chip" aria-pressed={tipo === t.id} onclick={() => { suena('clic'); tipo = t.id; }}><Icono clave={t.icono} tam={24} />{t.nombre}</button>{/each}
    <span class="suave fin">{lista.length}</span>
  </div>
  <div class="filtros">
    {#each Object.entries(ESCUELAS) as [e, x] (e)}<button class="chip" aria-pressed={escuela === e} onclick={() => { suena('clic'); escuela = escuela === e ? '' : e; }}>{x.nombre}</button>{/each}
    {#each [1, 2, 3] as n (n)}<button class="chip" aria-pressed={niv === n} onclick={() => { suena('clic'); niv = niv === n ? 0 : n; }}>Nivel {NIVELES[n]}</button>{/each}
  </div>
  {#each TIPOS as t (t.id)}
    {@const suyos = lista.filter((x) => x.tipo === t.id)}
    {#if suyos.length}
      <h2><Icono clave={t.icono} tam={32} />{t.nombre}</h2>
      <p class="suave">{t.que}</p>
      <div class="rejilla">
        {#each suyos as x (x.id)}<button class="glifo" data-obj={x.id} onclick={() => abre(x.id)}><Icono clave={'i/' + x.id} tam={48} /><span><b>{x.nombre}</b><i>{x.coste} de maná · nivel {NIVELES[x.nivel]}</i><small>{x.resumen}</small></span></button>{/each}
      </div>
    {/if}
  {/each}
  {#if !lista.length}<p class="nada">Ningún glifo con esos filtros.</p>{/if}
{/if}

<style>
  .fin { margin-left: auto; }
  .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); gap: 6px; padding-top: 8px; }
  .glifo { display: flex; gap: 12px; align-items: flex-start; padding: 8px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; content-visibility: auto; contain-intrinsic-size: auto 112px; }
  .glifo:hover, .glifo:focus-visible { background: #e6d3f5; }
  .glifo :global(img), .glifo :global(.falta) { flex: none; }
  .glifo span { min-width: 0; display: grid; }
  .glifo b { font-weight: 400; color: #5b1a86; } .glifo i { font-style: normal; color: #1f4fa3; } small { font-size: inherit; }
  .ficha { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; padding-top: 8px; align-items: start; }
  .cab { display: flex; gap: 12px; } .cab .hundido { flex: none; align-self: flex-start; } .cab div { min-width: 0; display: grid; gap: 4px; align-content: start; } .cab .etis { display: flex; }
  dl { margin: 0; display: grid; gap: 2px; }
  dl div { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; }
  dt i { display: block; font-style: normal; color: #a48fb5; } dd { margin: 0; flex: none; max-width: 55%; text-align: right; color: var(--verde); text-shadow: var(--sombra); }
  .dano dd { color: #ff7b6b; }
  .aum { display: flex; gap: 10px; align-items: flex-start; } .aum p { flex: 1; min-width: 0; } .aum b { font-weight: 400; color: #5b1a86; }
  .aum button, .muchos button { flex: none; padding: 2px; background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  .muchos { display: flex; flex-wrap: wrap; gap: 2px; } .usos { display: flex; flex-wrap: wrap; gap: 4px; }
  @media (max-width: 900px) { .ficha { grid-template-columns: minmax(0, 1fr); } }
</style>
