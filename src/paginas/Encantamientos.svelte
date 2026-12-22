<script lang="ts">
  import { ajustarRuta, ir, nombreMod, tutorialDe } from '../lib/estado.svelte';
  import { buscarEncantamientos, GRUPOS, romano, type Encantamiento, type Grupo } from '../lib/encantamientos';
  import { ayuda } from '../lib/acciones';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import Icono from '../componentes/Icono.svelte';

  let { grupo, busca = '' }: { grupo?: Grupo; busca?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(busca);
  $effect(() => { q = busca; });
  let top = $state(false);
  // Nivel elegido en cada tarjeta; si no se ha tocado, el máximo
  let niveles = $state<Record<string, number>>({});

  const lista = $derived(buscarEncantamientos(q).filter((x) => (!grupo || x.grupo === grupo) && (!top || x.top)));
  const secciones = $derived(GRUPOS.map((g) => ({ ...g, l: lista.filter((x) => x.grupo === g.id) })).filter((g) => g.l.length));
  const nivel = (x: Encantamiento) => niveles[x.id] ?? x.max;
  const elige = (g?: Grupo) => { suena('clic'); ajustarRuta({ p: 'encantamientos', grupo: g, busca: q }); };
  const pon = (x: Encantamiento, n: number) => { suena('clic'); niveles[x.id] = n; };
  const GUIA = 'apothic-enchanting';
</script>

<div class="pagina">
  <div class="fondo" style:background-image={fondo('cat-rituales')}></div>
  <div class="ancho">
    <div class="pestanas" role="tablist">
      <button role="tab" class="pest" aria-selected={!grupo} aria-label="Todos" onclick={() => elige()} use:ayuda={() => ({ titulo: 'Todos' })}><Icono clave="i/minecraft:enchanted_book" tam={32} /></button>
      {#each GRUPOS as g (g.id)}
        <button role="tab" class="pest" aria-selected={grupo === g.id} aria-label={g.nombre} onclick={() => elige(g.id)} use:ayuda={() => ({ titulo: g.nombre })}><Icono clave={g.icono} tam={32} /></button>
      {/each}
    </div>
    <section class="panel caja">
      <div class="mandos">
        <h1>{GRUPOS.find((g) => g.id === grupo)?.nombre ?? 'Encantamientos'}</h1>
        <button class="boton" class:activo={top} aria-pressed={top} onclick={() => { suena('clic'); top = !top; }}><Icono clave="i/minecraft:nether_star" tam={24} />Los mejores</button>
        {#if tutorialDe(GUIA)}<button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: GUIA }); }}><Icono clave="i/minecraft:enchanting_table" tam={24} />Cómo encantar</button>{/if}
        <input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar encantamientos" spellcheck="false" />
      </div>
      <div class="pista"><p>Pulsa un nivel para ver cuánto da. En <b>morado</b>, los que pasan del máximo original del encantamiento.</p><span>{lista.length}</span></div>

      {#each secciones as s (s.id)}
        {#if !grupo}<h2><Icono clave={s.icono} tam={32} />{s.nombre}</h2>{/if}
        <div class="cartas">
          {#each s.l as x (x.id)}
            {@const n = nivel(x)}
            <article class="carta" class:malo={x.grupo === 'maldicion'}>
              <div class="cabeza">
                <span class="hundido brillo"><Icono clave={x.icono} tam={48} /></span>
                <div class="tx">
                  <h3>{x.nombre}{#if x.max > 1}{' '}{romano(n)}{/if}</h3>
                  <i>{x.donde} · {nombreMod(x.id)}</i>
                </div>
                {#if x.top}<span class="top" use:ayuda={() => ({ titulo: 'De los mejores' })}><Icono clave="i/minecraft:nether_star" tam={24} /></span>{/if}
              </div>
              <p>{x.texto}</p>
              {#if x.medidas.length}
                <dl>
                  {#each x.medidas as [que, valor] (que)}<div><dt>{que}</dt><dd>{valor(n)}</dd></div>{/each}
                </dl>
              {/if}
              {#if x.choca}<p class="choca">No se junta con {x.choca}.</p>{/if}
              {#if x.max > 1}
                <div class="niveles" role="group" aria-label="Nivel de {x.nombre}">
                  {#each { length: x.max }, i}
                    <button class:lleno={i < n} class:extra={i >= x.normal} aria-pressed={n === i + 1} aria-label="Nivel {i + 1}" onclick={() => pon(x, i + 1)}>{x.max <= 8 ? romano(i + 1) : i + 1}</button>
                  {/each}
                </div>
              {:else}<div class="unico">Nivel único</div>{/if}
            </article>
          {/each}
        </div>
      {:else}<p class="nada">Nada por aquí. Quita algún filtro o prueba con el nombre en inglés.</p>{/each}
      <p class="nota">Niveles máximos y números de ATM10 8.7. Los objetos encontrados o de otros mods pueden pasar del máximo.</p>
    </section>
  </div>
</div>

<style>
  .pestanas { display: flex; gap: 2px; padding-left: 8px; margin-bottom: -8px; position: relative; flex-wrap: wrap; }
  .pest { width: 52px; height: 64px; padding: 14px 0 0 10px; background: url('http://icono.localhost/mc/gui/container/creative_inventory/tab_top_unselected_2.png') 0 0 / 52px 64px; image-rendering: pixelated; }
  .pest[aria-selected='true'] { background-image: url('http://icono.localhost/mc/gui/container/creative_inventory/tab_top_selected_2.png'); z-index: 1; }
  .pest:focus-visible { outline-offset: -8px; outline-color: #000; }
  .caja { padding: 4px 8px 8px; min-height: 420px; }
  .mandos { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  h1 { flex: 1; font-size: 24px; line-height: 32px; min-width: 260px; }
  .campo { width: 260px; }
  .pista { display: flex; gap: 12px; padding: 8px 0; color: var(--panel-suave); }
  .pista b { font-weight: 400; color: #7a1fa8; }
  .pista span { margin-left: auto; }
  h2 { display: flex; align-items: center; gap: 12px; padding: 16px 0 8px; font-size: 24px; line-height: 32px; }
  .cartas { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 8px; }
  .carta { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 10px; background: #dcdcdc; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; content-visibility: auto; contain-intrinsic-size: auto 220px; }
  .malo { background: #dfc6c6; }
  .cabeza { display: flex; align-items: center; gap: 12px; }
  .cabeza .hundido, .top { flex: none; }
  .brillo { position: relative; overflow: hidden; }
  .brillo::after { content: ''; position: absolute; inset: 2px; background: linear-gradient(115deg, transparent 30%, rgb(190 90 255 / .5) 45%, transparent 60%); }
  .malo .brillo::after { background: linear-gradient(115deg, transparent 30%, rgb(255 50 50 / .5) 45%, transparent 60%); }
  .tx { flex: 1; min-width: 0; }
  h3 { color: #5b1a86; line-height: 24px; overflow-wrap: anywhere; }
  .malo h3 { color: #a01818; }
  .tx i { font-style: normal; color: var(--panel-suave); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .carta p { color: #202020; }
  dl { margin: 0; display: grid; gap: 2px; }
  dl div { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; }
  dd { margin: 0; color: var(--verde); text-shadow: var(--sombra); white-space: nowrap; }
  .malo dl div { background: #3a1c1c; color: #e6cccc; }
  .carta .choca { color: #8a2a1a; }
  .niveles { display: flex; gap: 2px; margin-top: auto; flex-wrap: wrap; }
  .niveles button { flex: 1 1 24px; min-width: 24px; height: 28px; text-align: center; color: #fff; text-shadow: var(--sombra); background: #6e6e6e; box-shadow: inset 2px 2px 0 #ffffff40, inset -2px -2px 0 #00000060; }
  .niveles .lleno { background: #3f9f2f; }
  .niveles .lleno.extra { background: #8a35c4; }
  .niveles button[aria-pressed='true'] { outline: 2px solid #000; box-shadow: inset 0 0 0 2px #fff; }
  .niveles button:hover { filter: brightness(1.25); }
  .unico { margin-top: auto; color: var(--panel-suave); }
  .nada { padding: 40px; text-align: center; color: var(--panel-suave); }
  .nota { padding: 16px 4px 4px; color: var(--panel-suave); }
</style>
