<script lang="ts">
  import { ajustarRuta, ir } from '../../lib/estado.svelte';
  import { buscarHechizos, coste, HECHIZOS, LANZADORES, nivel, NIVELES, TEMAS, type Hechizo, type Tema } from '../../lib/ars/ars.svelte';
  import { dondeCabe } from '../../lib/ars/motor';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';
  import Texto from '../Texto.svelte';
  import Fila from './Fila.svelte';
  import Efectos from './Efectos.svelte';
  import Donde from './Donde.svelte';

  let { tema, id, busca = '' }: { tema?: string; id?: string; busca?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(busca);
  $effect(() => { q = busca; });
  let max = $state(3), en = $state(''), orden = $state<'mejores' | 'mana'>('mejores');
  const guardan = LANZADORES.filter((x) => x.guarda);
  const elegido = $derived(LANZADORES.find((x) => x.id === en));
  const actual = $derived(TEMAS.find((t) => t.id === tema));
  const cuantos = (t: Tema) => HECHIZOS.filter((h) => h.tema === t).length;
  const eligiendo = $derived(!tema && !q.trim() && !en);
  const lista = $derived((q.trim() ? buscarHechizos(q) : HECHIZOS)
    .filter((h) => (!tema || h.tema === tema) && nivel(h.glifos) <= max && (!elegido || dondeCabe(h.glifos, [elegido])[0].ok))
    .sort((a, b) => (orden === 'mana' ? coste(a.glifos) - coste(b.glifos) : (en ? +b.en.includes(en) - +a.en.includes(en) : 0) || +!!b.top - +!!a.top || coste(a.glifos) - coste(b.glifos))));
  const elige = (t?: string) => { suena('clic'); q = ''; ajustarRuta({ p: 'hechizos', vista: 'hechizos', tema: t }); };
  const crea = (h: Hechizo) => { suena('pagina'); ir({ p: 'hechizos', vista: 'crear', glifos: h.glifos.map((g) => g.id) }); };
  // Si se llega desde el buscador, a la tarjeta de ese hechizo
  let caja = $state<HTMLElement>();
  $effect(() => { if (id) { lista; requestAnimationFrame(() => caja?.querySelector(`[data-h="${id}"]`)?.scrollIntoView({ block: 'center' })); } });
</script>

<div class="mandos">
  <h1>{actual?.nombre ?? 'Hechizos de Ars Nouveau'}</h1>
  {#if !eligiendo}<button class="boton" onclick={() => { en = ''; elige(); }}>Ver los temas</button>{/if}
  <select bind:value={en} aria-label="Que quepa en"><option value="">Que quepa en…</option>{#each guardan as x (x.id)}<option value={x.id}>{x.nombre}</option>{/each}</select>
  <input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar hechizos" spellcheck="false" />
</div>
{#if eligiendo}
  <h2>¿Para qué lo quieres?</h2>
  <div class="temas">
    {#each TEMAS as t (t.id)}<button class="tema" onclick={() => elige(t.id)}><Icono clave={t.icono} tam={64} /><b>{t.nombre}</b><i>{cuantos(t.id)} hechizos</i></button>{/each}
  </div>
{:else}
  <div class="filtros" bind:this={caja}>
    <span class="suave">Tu libro llega a</span>
    {#each [1, 2, 3] as n (n)}<button class="chip" aria-pressed={max === n} onclick={() => { suena('clic'); max = n; }}>nivel {NIVELES[n]}</button>{/each}
    <span class="suave sep">Primero</span>
    <button class="chip" aria-pressed={orden === 'mejores'} onclick={() => { suena('clic'); orden = 'mejores'; }}>los mejores</button>
    <button class="chip" aria-pressed={orden === 'mana'} onclick={() => { suena('clic'); orden = 'mana'; }}>los baratos</button>
    <span class="suave fin">{lista.length}</span>
  </div>
  {#if elegido}<p class="suave"><Texto t={`${elegido.nombre}: ${elegido.usar}`} />{#if elegido.laPone}{' '}Escribe el hechizo sin la forma: la pone el objeto.{/if}</p>{/if}
  <div class="cartas" bind:this={caja}>
    {#each lista as h (h.id)}
      <article class="carta larga" class:sel={h.id === id} data-h={h.id}>
        <div class="cabeza"><h3>{h.nombre}</h3>{#if h.top}<Icono clave="i/minecraft:nether_star" tam={24} alt="De los mejores" />{/if}</div>
        <Fila l={h.glifos} />
        <div class="etis"><span class="eti mana">{coste(h.glifos)} de maná</span><span class="eti">nivel {NIVELES[nivel(h.glifos)]}</span><span class="eti">{h.glifos.length} glifos</span>{#if !tema}<span class="eti">{TEMAS.find((t) => t.id === h.tema)?.nombre}</span>{/if}</div>
        <p>{h.que}</p>
        <p class="suave">{h.uso}</p>
        <Efectos l={h.glifos} />
        {#each h.avisos as a}<p class="aviso">{a}</p>{/each}
        <div class="pie"><p class="suave">Cabe en</p><Donde l={h.glifos} en={h.en} /></div>
        <button class="boton" onclick={() => crea(h)}>Abrir en el creador</button>
      </article>
    {/each}
  </div>
  {#if !lista.length}<p class="nada">Ningún hechizo con esos filtros. Prueba con otra palabra o sube el nivel del libro.</p>{/if}
{/if}

<style>
  .temas { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px; }
  .tema { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 16px 8px 12px; text-align: center; background: #dcdcdc; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .tema:hover, .tema:focus-visible { background: #e6d3f5; }
  .tema b { font-weight: 400; color: #202020; margin-top: 4px; }
  .tema i { font-style: normal; color: var(--panel-suave); }
  .larga { content-visibility: auto; contain-intrinsic-size: auto 520px; }
  .cabeza { display: flex; justify-content: space-between; gap: 8px; }
  .pie { margin-top: auto; }
  .sep { margin-left: 16px; } .fin { margin-left: auto; }
</style>
