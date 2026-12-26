<script lang="ts">
  // Todo lo que se le puede meter a una armadura: hilos, módulos, augments, orbes y gemas
  import { equipoDatos, NOMBRE_HUECO } from '../../lib/equipo/equipo.svelte';
  import { HUECOS } from '../../lib/equipo/motor';
  import { lineaAtributo, lineaAtributos, tipoDe } from '../../lib/equipo/textos';
  import { nombreMod } from '../../lib/estado.svelte';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';
  import Texto from '../Texto.svelte';

  let { tipo }: { tipo?: string } = $props();
  const datos = $derived(equipoDatos()!);
  const tipos = $derived([...new Set(['hilos', 'gemas', ...datos.mejoras.map((m) => m.tipo)])]);
  let elegido = $state(''), q = $state('');
  const actual = $derived(elegido || tipo || tipos[0]);
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const casa = (s: string) => plano(q).split(/\s+/).every((p) => plano(s).includes(p));
  const mejoras = $derived(datos.mejoras.filter((m) => m.tipo === actual && casa(m.nombre + ' ' + m.t)).sort((a, b) => a.nombre.localeCompare(b.nombre)));
  const gemas = $derived(actual === 'gemas' ? datos.gemas.filter((g) => casa(g.nombre + JSON.stringify(g.por))).sort((a, b) => a.nombre.localeCompare(b.nombre)) : []);
  const mejor = (x: Record<string, { atr?: import('../../lib/equipo/motor').Atributo[]; t?: string }>) => { const e = Object.values(x).at(-1)!; return [lineaAtributos(datos.atributos, e.atr), e.t].filter(Boolean).join('. '); };
  const donde = (h: string[]) => (!h.length || h.length === 4 ? 'Las 4 piezas' : h.map((x) => NOMBRE_HUECO[x as keyof typeof NOMBRE_HUECO]).join(', '));
</script>

<div class="mandos"><h1>Qué se le puede poner</h1><input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar mejoras" spellcheck="false" /></div>
<div class="filtros">{#each tipos as t (t)}<button class="chip" aria-pressed={actual === t} onclick={() => { suena('clic'); elegido = t; }}><Icono clave={t === 'gemas' ? 'i/apotheosis:gem' : tipoDe(t).icono} tam={24} />{t === 'gemas' ? 'Gemas' : tipoDe(t).nombre}</button>{/each}</div>
<div class="cartas">
  {#each mejoras as m (m.id)}
    <article class="carta">
      <h3>{m.nombre}</h3>
      <p class="suave">{donde(m.h)} · {nombreMod(m.id)}{#if (m.minimo ?? 1) > 1} · pide nivel {m.minimo}{/if}</p>
      <p><Texto t={m.t} /></p>
      {#if m.porNivel.length}<div class="etis">{#each m.porNivel as l, i}<span class="eti">{#if m.porNivel.length > 1}{i + 1}: {/if}{l.map((a) => lineaAtributo(datos.atributos, a)).join(', ')}</span>{/each}</div>{/if}
      {#each m.pas.filter((p) => p.t !== m.t) as p}<p>{#if (p.desde ?? 1) > 1}Desde nivel {p.desde}: {/if}<Texto t={p.t} /></p>{/each}
      {#if m.unica}<p class="suave">Repetirlo no suma: cuenta el de más nivel.</p>{/if}
      {#if m.como}<p><Texto t={m.como} /></p>{/if}
    </article>
  {/each}
  {#each gemas as g (g.id)}
    <article class="carta">
      <h3>{g.nombre}</h3>
      {#if g.unica}<p class="suave">Única: solo una por pieza.</p>{/if}
      <dl>{#each HUECOS.filter((h) => g.por[h]) as h (h)}<div><dt>{NOMBRE_HUECO[h]}</dt><dd>{mejor(g.por[h]!)}</dd></div>{/each}</dl>
    </article>
  {/each}
  {#if !mejoras.length && !gemas.length}<p class="nada">Nada por aquí. Prueba con otra palabra.</p>{/if}
</div>
{#if actual === 'gemas'}<p class="suave">Números en su mejor pureza. En «Configurar» puedes ver las demás.</p>{/if}

<style>
  .filtros { padding-bottom: 12px; }
  dl { margin: 0; display: grid; gap: 2px; } dl div { display: grid; grid-template-columns: 112px 1fr; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; } dd { margin: 0; color: var(--verde); text-shadow: var(--sombra); }
</style>
