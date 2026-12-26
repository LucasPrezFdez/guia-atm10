<script lang="ts">
  // Elegir la pieza de un hueco entre todas las del modpack
  import { nombreMod } from '../../lib/estado.svelte';
  import { alVer } from '../../lib/acciones';
  import { CLASES, equipoDatos, nombreDe, nombrePieza, NOMBRE_HUECO } from '../../lib/equipo/equipo.svelte';
  import type { Conjunto, Hueco, Pieza } from '../../lib/equipo/motor';
  import Icono from '../Icono.svelte';

  let { h, puesta, elige }: { h: Hueco; puesta?: { c: string; id: string }; elige: (c: Conjunto, z: Pieza) => void } = $props();
  let q = $state(''), clase = $state(''), cuantas = $state(40);
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const todas = $derived((equipoDatos()?.conjuntos ?? []).flatMap((c) => c.piezas.filter((z) => z.h === h).map((z) => ({ c, z, texto: plano([c.nombre, nombreMod(c.mod), z.id, nombrePieza(z.id)].join(' ')) }))));
  const lista = $derived(todas.filter((x) => (!clase || x.c.clase === clase) && plano(q).split(/\s+/).every((p) => x.texto.includes(p))).sort((a, b) => (b.z.arm ?? 0) - (a.z.arm ?? 0) || (b.z.dur ?? 0) - (a.z.dur ?? 0)));
  $effect(() => { q; clase; cuantas = 40; });
</script>

<div class="filtros">
  <!-- svelte-ignore a11y_autofocus -->
  <input class="campo" bind:value={q} placeholder="Busca por nombre o por mod" aria-label="Buscar {NOMBRE_HUECO[h]}" spellcheck="false" autofocus />
  {#each CLASES as c (c.id)}<button class="chip" aria-pressed={clase === c.id} onclick={() => (clase = clase === c.id ? '' : c.id)}><Icono clave={c.icono} tam={24} />{c.nombre}</button>{/each}
</div>
<div class="lista" data-lista>
  {#each lista.slice(0, cuantas) as x (x.c.id + x.z.id)}
    <button class="fila" aria-pressed={puesta?.id === x.z.id && puesta.c === x.c.id} data-obj={x.z.id} onclick={() => elige(x.c, x.z)}>
      <Icono clave={'i/' + x.z.id} tam={32} />
      <span class="tx"><b>{nombreDe(x.z, x.c)}</b><i>{x.c.nombre} · {nombreMod(x.c.mod)}</i></span>
      <span class="ar">{x.z.arm ?? '?'}</span>
    </button>
  {:else}<p class="nada">Nada con eso. Prueba con el nombre en inglés.</p>{/each}
  {#if lista.length > cuantas}<div use:alVer={async () => { cuantas += 60; return cuantas < lista.length; }}></div>{/if}
</div>

<style>
  .campo { flex: 1 1 260px; width: auto; }
  .lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 2px 8px; max-height: 420px; overflow: auto; background: #b4b4b4; padding: 6px; }
  .fila { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 4px 6px; color: #202020; }
  .fila:hover, .fila[aria-pressed='true'] { background: #fff; }
  .tx { flex: 1; min-width: 0; display: grid; }
  .tx b, .tx i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx i { color: var(--panel-suave); }
  .ar { color: #1d4f8a; }
  .nada { grid-column: 1 / -1; }
</style>
