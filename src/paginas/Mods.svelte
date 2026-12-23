<script lang="ts">
  import { api } from '../lib/api';
  import { ajustarRuta, claveDeMod, datos, ir, recordar, tutorialDe } from '../lib/estado.svelte';
  import { fondo, fondoDe } from '../lib/fondos';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import BotonGuardar from '../componentes/BotonGuardar.svelte';
  import Icono from '../componentes/Icono.svelte';

  let { categoria, vista }: { categoria?: string; vista: 'tutoriales' | 'todos' } = $props();
  type Memoria = { q: string; dif: string };
  const antes: Memoria | undefined = recordar((): Memoria => ({ q, dif }));
  let q = $state(antes?.q ?? '');
  let dif = $state(antes?.dif ?? '');

  const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const t = $derived(plano(q.trim()));
  const lista = $derived(datos.tutoriales.filter((x) => (!categoria || x.categoria === categoria) && (!dif || x.dificultad === dif) && (!t || plano(x.nombre + ' ' + x.frase + ' ' + x.mods.join(' ')).includes(t))));
  const listaMods = $derived(datos.mods.filter((m) => (!categoria || tutorialDe(m.tutorial ?? '')?.categoria === categoria) && (!t || plano(m.nombre + ' ' + m.id).includes(t))));
  const actual = $derived(datos.categorias.find((c) => c.id === categoria));
  const elige = (id?: string) => { suena('clic'); ajustarRuta({ p: 'mods', categoria: id, vista }); };
  const cambia = (v: 'tutoriales' | 'todos') => { suena('clic'); ajustarRuta({ p: 'mods', categoria, vista: v }); };
  const abre = (id: string) => { suena('pagina'); ir({ p: 'tutorial', id }); };
</script>

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={categoria ? fondoDe(categoria) : fondo('madera')}></div>
  <div class="ancho">
    <div class="pestanas" role="tablist">
      <button role="tab" class="pest" aria-selected={!categoria} aria-label="Todo" onclick={() => elige()} use:ayuda={() => ({ titulo: 'Todo' })}><Icono clave="i/minecraft:compass" tam={32} /></button>
      {#each datos.categorias as c (c.id)}
        <button role="tab" class="pest" aria-selected={categoria === c.id} aria-label={c.nombre} onclick={() => elige(c.id)} use:ayuda={() => ({ titulo: c.nombre, lineas: [`${c.total} tutoriales`] })}><Icono clave={c.icono} tam={32} /></button>
      {/each}
    </div>
    <section class="panel caja">
      <div class="mandos">
        <h1>{actual?.nombre ?? 'Todos los mods'}</h1>
        <div class="grupo">
          <button class="boton" class:activo={vista === 'tutoriales'} onclick={() => cambia('tutoriales')}>Tutoriales</button>
          <button class="boton" class:activo={vista === 'todos'} onclick={() => cambia('todos')}>Mod a mod</button>
        </div>
        <input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar" spellcheck="false" />
      </div>
      {#if vista === 'tutoriales'}
        <div class="difs">
          {#each ['Fácil', 'Media', 'Difícil'] as d (d)}
            <button class="dif" class:on={dif === d} aria-pressed={dif === d} onclick={() => { suena('clic'); dif = dif === d ? '' : d; }}><span class="gema g-{d}"></span>{d}</button>
          {/each}
          <span class="cuenta">{lista.length}</span>
        </div>
        <div class="cartas">
          {#each lista as x (x.id)}
            <div class="carta">
              <button class="abre" onclick={() => abre(x.id)}>
                <span class="hundido"><Icono clave={'t/' + x.id} tam={64} /></span>
                <span class="tx"><b>{x.nombre}</b><i>{x.frase}</i></span>
                <span class="gema g-{x.dificultad}" use:ayuda={() => ({ titulo: `Dificultad: ${x.dificultad.toLowerCase()}` })}></span>
              </button>
              <BotonGuardar clave={'t/' + x.id} />
            </div>
          {/each}
        </div>
      {:else}
        <div class="difs"><span class="cuenta">{num(listaMods.length)}</span></div>
        <div class="mini">
          {#each listaMods as m (m.id)}
            <div class="carta">
              <button class="abre" disabled={!m.tutorial} onclick={() => m.tutorial && abre(m.tutorial)} use:ayuda={() => ({ titulo: m.nombre, lineas: [m.version, m.objetos ? `${num(m.objetos)} objetos` : 'Sin objetos propios'], mod: m.id })}>
                <span class="hundido"><Icono clave={'m/' + m.id} tam={48} /></span>
                <span class="tx"><b>{m.nombre}</b><i>{tutorialDe(m.tutorial ?? '')?.nombre ?? ''}</i></span>
              </button>
              {#if m.tutorial}<BotonGuardar clave={claveDeMod(m)} />{/if}
            </div>
          {/each}
        </div>
      {/if}
      {#if (vista === 'tutoriales' ? lista : listaMods).length === 0 && datos.resumen}<p class="nada">Nada por aquí. Quita algún filtro.</p>{/if}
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
  .grupo { display: flex; }
  .campo { width: 220px; }
  .difs { display: flex; gap: 4px; align-items: center; padding: 8px 0; min-height: 44px; }
  .dif { display: flex; align-items: center; gap: 8px; padding: 2px 10px; }
  .dif:hover { background: #ffffff70; }
  .on { background: #8b8b8b !important; color: #fff; text-shadow: var(--sombra); }
  .cuenta { margin-left: auto; color: var(--panel-suave); }
  .gema { width: 12px; height: 12px; flex: none; background: var(--c); box-shadow: inset 2px 2px 0 #ffffff90, inset -2px -2px 0 #00000050, 0 0 0 2px #2b2b2b; }
  .g-Fácil { --c: #3fbf3f; }
  .g-Media { --c: #f2c230; }
  .g-Difícil { --c: #d8372c; }
  .cartas { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 4px; }
  .mini { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 4px; }
  .carta { display: flex; align-items: center; min-width: 0; padding-right: 4px; content-visibility: auto; contain-intrinsic-size: auto 80px; }
  .abre { flex: 1; display: flex; align-items: center; gap: 12px; padding: 6px; min-width: 0; }
  .carta:has(.abre:enabled):hover, .carta:has(.abre:focus-visible) { background: #fff; outline: 2px solid #3f3f3f; outline-offset: -2px; }
  .abre:focus-visible { outline: 0; }
  .carta .hundido { flex: none; }
  .tx { flex: 1; min-width: 0; display: grid; }
  .tx b { font-weight: 400; color: #202020; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx i { font-style: normal; color: var(--panel-suave); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 20px; }
  .mini .tx i { -webkit-line-clamp: 1; line-clamp: 1; }
  .nada { padding: 40px; text-align: center; color: var(--panel-suave); }
</style>
