<script lang="ts">
  import { untrack } from 'svelte';
  import { ajustarRuta } from '../../lib/estado.svelte';
  import { buscarGlifos, cifra, coste, costeConEquipo, deIds, fallos, GLIFO, GLIFOS, LANZADORES, nivel, NIVELES, numerosDelMago, TIPOS } from '../../lib/ars/ars.svelte';
  import { consejos, costeEn, dondeCabe, type Glifo } from '../../lib/ars/motor';
  import { ayuda } from '../../lib/acciones';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';
  import Efectos from './Efectos.svelte';
  import Donde from './Donde.svelte';
  import Mago from './Mago.svelte';

  let { ids }: { ids: string[] } = $props();
  const MAX = 20;
  const l = $derived(deIds(ids));
  // El glifo nuevo entra detrás del elegido; si no hay ninguno, al final
  let sel = $state(-1), q = $state('');
  const pon = (x: Glifo[]) => ajustarRuta({ p: 'hechizos', vista: 'crear', glifos: x.map((g) => g.id) });
  const donde = $derived(sel >= 0 && sel < l.length ? sel + 1 : l.length);
  const mete = (g: Glifo) => { if (l.length >= MAX) return; suena('clic'); const d = donde; pon(l.toSpliced(d, 0, g)); if (sel >= 0) sel = d; };
  const quita = () => { suena('clic'); const i = donde - 1; pon(l.toSpliced(i, 1)); if (sel >= 0) sel = Math.min(i, l.length - 1); };
  const mueve = (d: number) => { const j = sel + d; if (sel < 0 || j < 0 || j >= l.length) return; suena('clic'); const x = [...l]; [x[sel], x[j]] = [x[j], x[sel]]; pon(x); sel = j; };

  const malos = $derived(fallos(l));
  const mal = $derived(new Set(malos.map((f) => f.pos)));
  // Los que ahí darían error nuevo se ven apagados, como en el libro
  const base = $derived(malos.length);
  const vale = $derived(new Set(GLIFOS.filter((g) => fallos(l.toSpliced(donde, 0, g)).length <= base).map((g) => g.id)));
  const casan = $derived(new Set((q.trim() ? buscarGlifos(q, true) : GLIFOS).map((g) => g.id)));
  const yo = $derived(numerosDelMago());
  const pago = $derived(costeConEquipo(l));
  const objetos = $derived(malos.length ? [] : dondeCabe(l, LANZADORES).filter((c) => c.ok).map((c) => ({ x: c.x, c: costeEn(c.x, l, GLIFO) })));
  $effect(() => { ids; untrack(() => { if (sel >= ids.length) sel = -1; }); });
</script>

<div class="mandos">
  <h1>Crea tu hechizo</h1>
  <input class="campo" bind:value={q} placeholder="Buscar un glifo" aria-label="Buscar un glifo" spellcheck="false" />
</div>
<p class="suave">Pulsa glifos para añadirlos. Los apagados no valen en ese sitio. Pulsa uno del hechizo para cambiarlo de sitio, quitarlo o meter otro detrás.</p>
<div class="hechizo">
  {#each { length: Math.max(10, Math.min(MAX, l.length + 1)) }, i}
    {@const g = l[i]}
    {#if g}<button class="hueco {g.tipo}" class:mal={mal.has(i)} aria-pressed={sel === i} aria-label={g.nombre} onclick={() => { suena('clic'); sel = sel === i ? -1 : i; }} use:ayuda={() => ({ titulo: g.nombre, lineas: [g.resumen] })}><Icono clave={'i/' + g.id} tam={48} /></button>
    {:else}<span class="hueco vacio"></span>{/if}
  {/each}
</div>
<div class="acciones">
  <button class="boton" disabled={sel < 1} onclick={() => mueve(-1)}>Mover a la izquierda</button>
  <button class="boton" disabled={sel < 0 || sel >= l.length - 1} onclick={() => mueve(1)}>Mover a la derecha</button>
  <button class="boton" disabled={!l.length} onclick={quita}>{sel >= 0 ? 'Quitar este' : 'Quitar el último'}</button>
  <button class="boton" disabled={!l.length} onclick={() => { suena('clic'); sel = -1; pon([]); }}>Vaciar</button>
</div>
{#each new Set(malos.map((f) => f.texto)) as t}<p class="aviso">{t}</p>{/each}

<div class="dos">
  <div>
    {#each TIPOS as t (t.id)}
      {@const suyos = GLIFOS.filter((g) => g.tipo === t.id && casan.has(g.id))}
      {#if suyos.length}
        <h3>{t.nombre}</h3>
        <div class="paleta">
          {#each suyos as g (g.id)}<button class:no={!vale.has(g.id)} aria-label={g.nombre} data-obj={g.id} onclick={() => mete(g)} use:ayuda={() => ({ titulo: g.nombre, lineas: [`${g.coste} de maná · nivel ${NIVELES[g.nivel]}`, g.resumen] })}><Icono clave={'i/' + g.id} tam={32} /></button>{/each}
        </div>
      {/if}
    {/each}
    <Mago />
  </div>
  <div class="carta">
    {#if l.length}
      <div class="etis"><span class="eti mana">{coste(l)} de maná</span>{#if pago !== coste(l)}<span class="eti mana">{pago} con tu equipo</span>{/if}<span class="eti">nivel {NIVELES[nivel(l)]}</span><span class="eti">{l.length} glifos</span></div>
      {#if pago > yo.mana}<p class="aviso">Tienes {yo.mana} de maná: no te llega para lanzarlo.</p>
      {:else if pago}<p>Con {yo.mana} de maná lo lanzas {Math.floor(yo.mana / pago)} {Math.floor(yo.mana / pago) === 1 ? 'vez' : 'veces seguidas'} y recuperas cada una en {cifra(Math.round((pago / yo.regen) * 10) / 10)} s.</p>
      {:else}<p>Con tu equipo sale gratis.</p>{/if}
      {#if !malos.length}{#each consejos(l) as t}<p class="aviso">{t}</p>{/each}{/if}
      <Efectos {l} conMago largo />
      <h3>Dónde cabe</h3>
      {#if malos.length}<p class="suave">Arregla primero lo que está en rojo.</p>
      {:else}
        <Donde {l} todo />
        {#if objetos.some((o) => o.c.n !== coste(l) || o.c.en !== 'maná')}
          <h3>Lo que gasta en cada uno, sin tu equipo</h3>
          <dl>{#each objetos.filter((o) => o.c.n !== coste(l) || o.c.en !== 'maná') as o (o.x.id)}<div><dt>{o.x.nombre}</dt><dd>{o.c.n ? `${o.c.n} de ${o.c.en}` : 'gratis'}</dd></div>{/each}</dl>
        {/if}
      {/if}
    {:else}<p class="suave">Empieza por una forma: Projectile para lanzarlo lejos, Touch para lo que tengas delante o Self para ti. Aquí verás el maná, lo que hace y dónde cabe.</p>{/if}
  </div>
</div>

<style>
  .hechizo { display: flex; flex-wrap: wrap; gap: 4px; padding: 12px 0 8px; }
  .hueco { width: 56px; height: 56px; display: grid; place-items: center; background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  .forma { background: #6d7fb0; } .aumento { background: #a89a63; } .propagador { background: #6ba39c; } .filtro { background: #9a7ba8; } .contingencia { background: #b07a5a; }
  .hueco.mal { background: #c23a2a; }
  .hueco[aria-pressed='true'] { outline: 4px solid #000; outline-offset: -2px; box-shadow: inset 0 0 0 4px #fff; }
  .acciones { display: flex; flex-wrap: wrap; gap: 4px; padding-bottom: 8px; }
  .dos { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; }
  h3 { padding: 8px 0 4px; color: #202020; }
  .paleta { display: flex; flex-wrap: wrap; gap: 2px; }
  .paleta button { padding: 2px; background: var(--ranura); box-shadow: inset 2px 2px 0 var(--ranura-sombra), inset -2px -2px 0 var(--ranura-luz); }
  .paleta button:hover, .paleta button:focus-visible { background: #e6d3f5; }
  .no { filter: grayscale(1) brightness(.6); }
  dl { margin: 0; display: grid; gap: 2px; }
  dl div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; }
  dd { margin: 0; color: #9cc4ff; text-shadow: var(--sombra); white-space: nowrap; }
  @media (max-width: 900px) { .dos { grid-template-columns: minmax(0, 1fr); } }
</style>
