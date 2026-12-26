<script lang="ts">
  import { ajustarRuta, ir, nombreMod, recordar } from '../lib/estado.svelte';
  import { danoDe, JEFES, MUNDO, NOTAS_JEFES, tipoJefe, vidaDe, type Jefe } from '../lib/fichas.svelte';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import { arenaDeMinijefe, guiaDe } from '../lib/caza/caza.svelte';
  import FichaJefe from '../componentes/FichaJefe.svelte';
  import Icono from '../componentes/Icono.svelte';
  import Texto from '../componentes/Texto.svelte';

  let { id }: { id?: string } = $props();
  type Orden = 'facil' | 'vida' | 'dano' | 'nombre';
  type Memoria = { q: string; tipo: Jefe['tipo'] | ''; mod: string; orden: Orden };
  const antes = recordar((): Memoria => ({ q, tipo, mod, orden }));
  let q = $state(antes?.q ?? ''), tipo = $state<Memoria['tipo']>(antes?.tipo ?? ''), mod = $state(antes?.mod ?? ''), orden = $state<Orden>(antes?.orden ?? 'facil');
  let hoja: HTMLElement;

  const TIPOS: { id: Memoria['tipo']; t: string }[] = [{ id: '', t: 'Todos' }, { id: 'jefe', t: 'Jefes' }, { id: 'minijefe', t: 'Minijefes' }, { id: 'criatura', t: 'Criaturas' }];
  const ORDENES: { id: Orden; t: string }[] = [{ id: 'facil', t: 'Mod' }, { id: 'vida', t: 'Vida' }, { id: 'dano', t: 'Daño' }, { id: 'nombre', t: 'Nombre' }];
  const mods = [...new Set(JEFES.map((j) => j.mod))];
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const lista = $derived.by(() => {
    const b = plano(q.trim());
    const l = JEFES.filter((j) => (!tipo || j.tipo === tipo) && (!mod || j.mod === mod) && (!b || [j.nombre, ...j.alias, j.dimension, nombreMod(j.mod)].some((x) => plano(x).includes(b))));
    if (orden === 'vida') return l.toSorted((x, y) => (y.vida ?? 0) - (x.vida ?? 0));
    if (orden === 'dano') return l.toSorted((x, y) => (y.dano ?? 0) - (x.dano ?? 0));
    if (orden === 'nombre') return l.toSorted((x, y) => x.nombre.localeCompare(y.nombre));
    return l;
  });
  const j = $derived(JEFES.find((x) => x.id === id));
  // Al llegar desde un enlace, el elegido queda a la vista en la lista
  $effect(() => { if (id) document.getElementById('boss-' + id)?.scrollIntoView({ block: 'nearest' }); });
  function elige(x: string) { suena('clic'); ajustarRuta({ p: 'bosses', id: x }); hoja.scrollTop = 0; }
  function flechas(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const n = lista.findIndex((x) => x.id === id), x = lista[Math.max(0, Math.min(lista.length - 1, n + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (x) { elige(x.id); document.getElementById('boss-' + x.id)?.focus(); }
  }
</script>

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('cat-dimensiones')}></div>
  <div class="cuerpo">
    <nav aria-label="Bosses">
      <div class="mandos">
        <h1>Bosses</h1>
        <input class="campo" bind:value={q} placeholder="Nombre, mod o dimensión" aria-label="Filtrar bosses" spellcheck="false" />
        <div class="fila" role="group" aria-label="Tipo">{#each TIPOS as t (t.id)}<button class:on={tipo === t.id} aria-pressed={tipo === t.id} onclick={() => { suena('clic'); tipo = t.id; }}>{t.t}</button>{/each}</div>
        <div class="fila" role="group" aria-label="Orden"><span>Orden</span>{#each ORDENES as o (o.id)}<button class:on={orden === o.id} aria-pressed={orden === o.id} onclick={() => { suena('clic'); orden = o.id; }}>{o.t}</button>{/each}</div>
        <select class="campo" bind:value={mod} aria-label="Mod"><option value="">Todos los mods</option>{#each mods as m (m)}<option value={m}>{nombreMod(m)}</option>{/each}</select>
      </div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="lista" data-sitio onkeydown={flechas}>
        {#each lista as x, i (x.id)}
          {#if orden === 'facil' && x.mod !== lista[i - 1]?.mod}<h2>{nombreMod(x.mod)}</h2>{/if}
          <button class="jefe" id="boss-{x.id}" class:on={x.id === id} aria-current={x.id === id ? 'true' : undefined} onclick={() => elige(x.id)}>
            <Icono clave={'i/' + x.icono} tam={32} />
            <span><b>{x.nombre}</b><i>{#if vidaDe(x)}<span class="v">{vidaDe(x)} de vida</span>{/if}{#if vidaDe(x) && danoDe(x)}{' · '}{/if}{#if danoDe(x)}{danoDe(x)} de daño{/if}</i></span>
          </button>
        {:else}<p class="nada">Ningún boss con ese nombre.</p>{/each}
      </div>
    </nav>
    <div class="hoja" data-sitio bind:this={hoja}>
      {#if j}
        {#key j.id}
          <article class="panel entra">
            <header><div class="hundido"><Icono clave={'i/' + j.icono} tam={64} /></div><div><h1>{j.nombre}</h1><p>{tipoJefe(j)} de {nombreMod(j.mod)} · {j.dimension}</p></div></header>
            {#if guiaDe(j.id)}
              <button class="boton irguia" onclick={() => { suena('pagina'); ir({ p: 'caza', id: j.id }); }}><Icono clave="i/minecraft:netherite_sword" tam={24} />Cómo ir a por él, paso a paso</button>
              <FichaJefe {j} tecnica />
            {:else}
              {@const arena = arenaDeMinijefe(j.id)}
              {#if arena && guiaDe(arena)}<button class="boton irguia" onclick={() => { suena('pagina'); ir({ p: 'caza', id: arena }); }}><Icono clave="i/minecraft:netherite_sword" tam={24} />Cómo llegar a {guiaDe(arena)!.lugar}</button>{/if}
              <FichaJefe {j} />
            {/if}
          </article>
        {/key}
      {:else}
        <article class="panel"><h1>Elige un boss</h1><p>A la izquierda están todos, con su vida y el daño de su golpe normal. En los tutoriales y las misiones, sus nombres salen en rojo: pasa el ratón para ver las cifras o pulsa para abrir la ficha.</p></article>
      {/if}
      <details class="panel notas"><summary>Vale para todos los bosses, y los World Tier</summary><ul>{#each NOTAS_JEFES as n}<li><Texto t={n} objetos={false} /></li>{/each}</ul>
        <h3>{MUNDO.titulo}</h3>
        <div class="tabla"><table>
          <tbody>{#each MUNDO.filas[0] as t, c}<tr><th>{t}</th>{#each MUNDO.filas.slice(1) as f}{#if c}<td>{f[c]}</td>{:else}<th>{f[c]}</th>{/if}{/each}</tr>{/each}</tbody>
        </table></div>
      </details>
    </div>
  </div>
</div>

<style>
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: flex; }
  nav { width: 380px; flex: none; display: flex; flex-direction: column; background: rgb(0 0 0 / .62); border-right: 2px solid #000; text-shadow: var(--sombra); }
  .mandos { display: grid; gap: 6px; padding: 8px 12px; border-bottom: 2px solid #000; }
  nav h1 { font-size: 24px; line-height: 32px; color: var(--amarillo); }
  .fila { display: flex; flex-wrap: wrap; gap: 2px 14px; color: #a8a8a8; }
  .fila button:hover { color: #fff; }
  .fila .on { color: var(--amarillo); }
  select.campo { font: inherit; }
  .lista { flex: 1; overflow: auto; padding-bottom: calc(var(--hud) + 8px); }
  nav h2 { color: var(--amarillo); padding: 12px 12px 4px; font-size: 16px; }
  .jefe { display: flex; align-items: center; gap: 12px; width: 100%; padding: 5px 12px; color: #e0e0e0; }
  .jefe:hover { background: #ffffff20; }
  .jefe.on { background: #ffffff30; color: #fff; box-shadow: inset 4px 0 0 #fff; }
  .jefe:focus-visible { outline-offset: -2px; }
  .jefe > span { min-width: 0; display: grid; }
  .jefe b, .jefe i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .jefe i { color: #a8a8a8; }
  .v { color: #ff8a8a; }
  .hoja { flex: 1; min-width: 0; overflow: auto; padding: 16px 20px calc(var(--hud) + 24px); }
  .hoja > * { max-width: 920px; padding-bottom: 10px; }
  header { display: flex; gap: 16px; align-items: center; padding: 4px 0; }
  header .hundido { flex: none; }
  .hoja h1 { font-size: 24px; line-height: 32px; color: #202020; }
  header p { color: #2f3fb0; }
  .irguia { width: 100%; margin: 6px 0; white-space: normal; }
  .notas { margin-top: 12px; color: #202020; }
  .notas summary { cursor: pointer; }
  .notas h3 { color: #202020; }
  .notas ul { margin: 0; padding-left: 20px; list-style: square; }
  .notas h3:not(:first-child) { padding-top: 12px; }
  .tabla { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; color: #202020; }
  th, td { text-align: left; font-weight: 400; padding: 4px 8px; border: 2px solid #a8a8a8; }
  tr:first-child th, th:first-child { background: #b4b4b4; }
  .nada { padding: 16px 12px; color: var(--gris); }
  @media (max-width: 1160px) { nav { width: 310px; } }
</style>
