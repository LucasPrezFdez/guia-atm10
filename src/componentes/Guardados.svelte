<script lang="ts">
  // Los mods guardados: el botón de abajo a la izquierda y el panel que abre (también con la tecla 0)
  import { untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import { ajustes, estaGuardado, fichaDe, guardarAjustes, guardarMod, ir, marcas, nav, ponerEnBarra, type Ficha } from '../lib/estado.svelte';
  import { ayuda, modal, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import BotonGuardar from './BotonGuardar.svelte';
  import Icono from './Icono.svelte';

  const ORDENES = [['recientes', 'Recientes'], ['nombre', 'A-Z'], ['tema', 'Por tema']] as const;
  const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  let q = $state('');
  let campo = $state<HTMLInputElement>();
  // Lo que se quita no se mueve de su sitio hasta cerrar el panel: si ha sido sin querer, se vuelve a pulsar la estrella
  let alAbrir = $state.raw<string[]>([]);
  const todos = $derived([...marcas.guardados.filter((x) => !alAbrir.includes(x)), ...alAbrir]);

  $effect.pre(() => { if (nav.guardados) alAbrir = untrack(() => [...marcas.guardados]); else { q = ''; alAbrir = []; } });
  $effect(() => { if (nav.guardados) campo?.focus(); });

  const alfabeto = (a: Ficha, b: Ficha) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
  const fichas = $derived.by(() => {
    const t = plano(q.trim());
    const l = todos.map(fichaDe).filter((f) => !t || plano(`${f.nombre} ${f.tema}`).includes(t));
    if (ajustes.ordenGuardados === 'nombre') return l.sort(alfabeto);
    if (ajustes.ordenGuardados === 'tema') return l.sort((a, b) => a.orden - b.orden || alfabeto(a, b));
    return l;
  });

  function alterna() { suena('cofre'); nav.guardados = !nav.guardados; }
  function cierra() { nav.guardados = false; }
  function abre(f?: Ficha) { if (f?.ruta) { suena('pagina'); ir(f.ruta); cierra(); } }
  function ordena(o: (typeof ORDENES)[number][0]) { suena('clic'); ajustes.ordenGuardados = o; guardarAjustes(); }
  function tecla(e: KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); abre(fichas.find((f) => f.ruta)); }
  }
  // Escribir con el panel abierto busca en él, esté donde esté el foco
  function escribe(e: KeyboardEvent) {
    if (nav.guardados && e.target !== campo && !e.ctrlKey && !e.altKey && /^\p{L}$/u.test(e.key)) campo?.focus();
  }
</script>

<svelte:window onkeydowncapture={escribe} />

<button class="abrir" class:activo={nav.guardados} aria-label="Guardados" aria-expanded={nav.guardados} onclick={alterna}
  use:ayuda={() => ({ titulo: 'Guardados', lineas: ['Los mods que has marcado con la estrella'], pista: 'Tecla 0' })}>
  <Icono clave="i/minecraft:ender_chest" tam={48} />
  <span class="n">{num(marcas.guardados.length)}</span>
  <span class="tx">Guardados</span>
</button>

{#if nav.guardados}
  <button class="fuera" aria-label="Cerrar Guardados" tabindex="-1" onclick={cierra}></button>
  <div class="panel cajon" role="dialog" aria-label="Guardados" aria-modal="true" use:modal transition:fly={{ x: -60, duration: 140 }}>
    <header>
      <h2>Guardados</h2>
      <span class="total">{num(marcas.guardados.length)}</span>
      <button class="x" aria-label="Cerrar" onclick={() => { suena('clic'); cierra(); }}><svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M1 1h1v1H1zM5 1h1v1H5zM2 2h1v1H2zM4 2h1v1H4zM3 3h1v1H3zM2 4h1v1H2zM4 4h1v1H4zM1 5h1v1H1zM5 5h1v1H5z" /></svg></button>
    </header>
    {#if todos.length}
      <input class="campo" bind:this={campo} bind:value={q} onkeydown={tecla} placeholder="Buscar en Guardados" aria-label="Buscar en Guardados" spellcheck="false" />
      <div class="orden">
        {#each ORDENES as [o, nombre] (o)}<button class:on={ajustes.ordenGuardados === o} aria-pressed={ajustes.ordenGuardados === o} onclick={() => ordena(o)}>{nombre}</button>{/each}
        <span>Barra</span>
      </div>
      <ul>
        {#each fichas as f, i (f.clave)}
          {#if ajustes.ordenGuardados === 'tema' && f.tema !== fichas[i - 1]?.tema}<li class="tema">{f.tema}</li>{/if}
          <li class="fila" class:quitado={!estaGuardado(f.clave)}>
            <button class="ir" disabled={!f.ruta} onclick={() => abre(f)}>
              <span class="hundido"><Icono clave={f.clave} tam={40} /></span>
              <span class="nom"><b>{f.nombre}</b><i>{f.detalle}</i></span>
            </button>
            {#if f.ruta}
              {#each [0, 1] as h (h)}
                {@const aqui = marcas.barra[h] === f.clave}
                <button class="hueco" class:on={aqui} aria-pressed={aqui} aria-label="Barra, tecla {h + 7}" onclick={() => { suena('clic'); ponerEnBarra(h, aqui ? '' : f.clave); }}
                  use:ayuda={() => ({ titulo: aqui ? `Está en la tecla ${h + 7}` : `Poner en la tecla ${h + 7}`, lineas: [aqui ? 'Clic para quitarlo de la barra' : 'Lo que haya ahora ahí seguirá guardado'] })}>{h + 7}</button>
              {/each}
            {/if}
            <BotonGuardar clave={f.clave} />
          </li>
        {:else}<li class="nada">Ningún guardado se llama así.</li>{/each}
      </ul>
    {:else}
      <div class="vacio">
        <Icono clave="i/minecraft:ender_chest" tam={64} />
        <p>Aún no has guardado ningún mod. Pulsa la estrella de los que te interesen y los tendrás aquí, sin límite.</p>
        <button class="boton" onclick={() => { suena('clic'); ir({ p: 'mods' }); cierra(); }}>Ver los mods</button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .abrir { position: fixed; left: 20px; bottom: 9px; z-index: 10; display: flex; align-items: center; gap: 12px; padding: 4px 8px 4px 4px; color: var(--gris); text-shadow: var(--sombra); }
  .abrir:hover, .abrir.activo { color: #fff; }
  .abrir:hover :global(img) { translate: 0 -3px; }
  .abrir .n { position: absolute; left: 4px; width: 50px; bottom: 0; text-align: right; color: #fff; line-height: 16px; }
  .fuera { position: fixed; inset: 36px 0 0; z-index: 29; background: rgb(0 0 0 / .45); cursor: default; }
  .cajon { position: fixed; left: 8px; top: 44px; bottom: 8px; width: min(480px, calc(100vw - 16px)); z-index: 30; display: flex; flex-direction: column; gap: 8px; padding: 2px 6px 4px; }
  header { display: flex; align-items: center; gap: 12px; }
  h2 { font-size: 24px; line-height: 32px; color: #202020; }
  .total { flex: 1; color: var(--panel-suave); }
  .x { width: 36px; height: 36px; display: grid; place-items: center; color: #3f3f3f; }
  .x:hover { background: #b02e26; color: #fff; }
  .orden { display: flex; align-items: center; gap: 4px; }
  .orden button { padding: 2px 10px; }
  .orden button:hover { background: #ffffff70; }
  .orden .on { background: #8b8b8b !important; color: #fff; text-shadow: var(--sombra); }
  .orden span { margin-left: auto; width: 68px; margin-right: 58px; text-align: center; color: var(--panel-suave); }
  ul { flex: 1; min-height: 0; margin: 0; padding: 0; list-style: none; overflow-y: auto; scrollbar-gutter: stable; }
  .tema { padding: 8px 4px 2px; color: var(--panel-suave); }
  .fila { display: flex; align-items: center; gap: 4px; content-visibility: auto; contain-intrinsic-size: auto 56px; }
  .fila:hover { background: #ffffff70; }
  .ir { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 4px; }
  .ir:hover:not(:disabled) b { color: #2f3fb0; }
  .ir:disabled { cursor: default; }
  .ir .hundido { flex: none; }
  .ir:focus-visible, .hueco:focus-visible { outline-color: #000; outline-offset: -2px; }
  .nom { min-width: 0; display: grid; }
  .nom b, .nom i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nom b { color: #202020; }
  .nom i { color: var(--panel-suave); }
  .hueco { width: 32px; height: 32px; flex: none; text-align: center; color: #555; background: #b4b4b4; box-shadow: inset 2px 2px 0 #8b8b8b, inset -2px -2px 0 #dedede; }
  .hueco:hover { background: #d8d8d8; color: #000; }
  .hueco.on { background: #4f8f2f; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #7cc44f, inset -2px -2px 0 #2f5f18; }
  .quitado .ir, .quitado .hueco { opacity: .45; }
  .nada, .vacio p { color: var(--panel-suave); text-align: center; }
  .nada { padding: 32px 8px; }
  .vacio { flex: 1; display: grid; justify-items: center; align-content: center; gap: 16px; padding: 0 32px; }
  @media (max-width: 1180px) { .abrir .tx { display: none; } }
</style>
