<script lang="ts">
  import { mount, unmount, untrack } from 'svelte';
  import { api, icono } from '../lib/api';
  import { ajustes, datos, globo, globoObjeto, ir, marcarVisto, tutorialDe } from '../lib/estado.svelte';
  import { enlazaHoja, globoFicha } from '../lib/fichas.svelte';
  import { fondoDe } from '../lib/fondos';
  import { ayuda } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { TutorialCompleto } from '../lib/tipos';
  import BotonGuardar from '../componentes/BotonGuardar.svelte';
  import Lamina from '../componentes/Lamina.svelte';
  import Icono from '../componentes/Icono.svelte';
  import Ranura from '../componentes/Ranura.svelte';

  let { id, seccion }: { id: string; seccion?: string } = $props();
  let t = $state.raw<TutorialCompleto | null>(null);
  let error = $state('');
  let hoja = $state<HTMLElement>();
  let pagina: HTMLElement;
  let activa = $state('');
  // svelte-ignore state_referenced_locally
  api.tutorial(id)
    .then((x) => { t = x; if (x) marcarVisto(x.id); else error = 'Este tutorial no está en la guía.'; })
    .catch((e) => (error = String(e)));

  const hermanos = $derived(datos.tutoriales.filter((x) => x.categoria === t?.categoria));
  const i = $derived(hermanos.findIndex((x) => x.id === id));

  // Cada objeto citado lleva su dibujo delante
  $effect(() => {
    if (!t || !hoja) return;
    const h = hoja;
    untrack(() => enlazaHoja(h, id));
    const laminas = untrack(() => [...h.querySelectorAll<HTMLElement>('[data-lamina]')].map((target) => mount(Lamina, { target, props: { cual: target.dataset.lamina! } })));
    for (const a of hoja.querySelectorAll<HTMLElement>('a.obj')) {
      const im = new Image();
      im.loading = 'lazy'; im.alt = ''; im.draggable = false;
      im.onload = () => im.classList.toggle('plano', im.naturalWidth <= 16);
      im.onerror = () => im.remove();
      im.src = icono('i/' + a.dataset.obj);
      a.prepend(im);
      a.tabIndex = 0;
      a.setAttribute('role', 'button');
    }
    if (seccion) hoja.querySelector('#' + CSS.escape(seccion))?.scrollIntoView();
    // En el índice se marca el último título que ha pasado del primer tercio de la ventana
    const titulos = [...hoja.querySelectorAll('h2[id]')].reverse();
    let pedido = 0;
    const marca = () => { pedido = 0; activa = (titulos.find((h) => h.getBoundingClientRect().top < innerHeight * .34) ?? titulos.at(-1))?.id ?? ''; };
    const baja = () => { pedido ||= requestAnimationFrame(marca); };
    const p = pagina;
    marca();
    p.addEventListener('scroll', baja, { passive: true });
    return () => { p.removeEventListener('scroll', baja); cancelAnimationFrame(pedido); for (const x of laminas) unmount(x); };
  });

  const enlace = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('a.obj, a.tut, a.ficha, a.enc');
  function abre(e: Event, rol: 0 | 1 = 0) {
    const a = enlace(e);
    if (!a) return;
    e.preventDefault();
    // Las fichas las abre la ventana rápida con cualquier clic
    if (a.dataset.ficha) { if (e.type === 'keydown') a.click(); return; }
    globo.dato = null;
    if (a.dataset.enc) { suena('pagina'); ir({ p: 'encantamientos', busca: a.dataset.enc }); }
    else if (a.dataset.obj) { suena('clic'); ir({ p: 'recetas', id: a.dataset.obj, rol }); }
    else if (a.dataset.tut) { suena('pagina'); ir({ p: 'tutorial', id: a.dataset.tut, seccion: a.dataset.seccion }); }
  }
  function encima(e: MouseEvent) {
    const a = enlace(e);
    globo.x = e.clientX; globo.y = e.clientY;
    if (a?.dataset.obj) { const o = a.dataset.obj; globo.dato = () => globoObjeto(o); }
    else if (a?.dataset.enc) globo.dato = { titulo: a.dataset.enc, color: 'var(--morado)', lineas: ['Encantamiento'], pista: 'Clic: cuánto da cada nivel y dónde ponerlo' };
    else if (a?.dataset.ficha) globo.dato = globoFicha(a.dataset.ficha, ajustes.teclaNombre);
    else if (a?.dataset.tut) globo.dato = { titulo: tutorialDe(a.dataset.tut)?.nombre ?? '', lineas: ['Abrir tutorial'] };
    else if ((e.target as HTMLElement).closest('.duda')) globo.dato = { titulo: 'Sin confirmar', color: 'var(--oro)', lineas: ['No aparecía en los archivos del pack'] };
    else if (globo.dato) globo.dato = null;
  }
  const salta = (s: string) => { suena('clic'); hoja?.querySelector('#' + CSS.escape(s))?.scrollIntoView({ behavior: 'smooth' }); };
</script>

<div class="pagina" data-sitio bind:this={pagina}>
  <div class="fondo" style:background-image={fondoDe(t?.categoria)}></div>
  <div class="ancho cuerpo">
    {#if t}
      <aside>
        <div class="panel ficha">
          <div class="hundido cuadro"><Icono clave={'t/' + t.id} tam={128} /></div>
          <p class="dif"><span class="gema g-{t.dificultad}"></span>Dificultad {t.dificultad.toLowerCase()}</p>
          {#if t.version}<p class="ver">Versión {t.version.split(' (')[0]}</p>{/if}
          <BotonGuardar clave={'t/' + t.id} texto />
        </div>
        {#if t.mods.length > 1}
          <div class="panel">
            <h2 class="titulo-panel">Mods que incluye</h2>
            <div class="mods">{#each t.mods as m (m)}<span class="hundido" use:ayuda={() => ({ titulo: m })}><Icono clave={'m/' + m} tam={32} /></span>{/each}</div>
          </div>
        {/if}
        {#if t.objetos.length}
          <div class="panel">
            <h2 class="titulo-panel">Objetos</h2>
            <div class="objs">{#each t.objetos as o (o)}<Ranura hueco={{ o: [o] }} tam={32} />{/each}</div>
          </div>
        {/if}
      </aside>
      <article class="libro entra" class:clara={ajustes.letraClara}>
        <h1>{t.nombre}</h1>
        <p class="frase">{t.frase.charAt(0).toUpperCase() + t.frase.slice(1)}</p>
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_mouse_events_have_key_events -->
        <div class="texto" bind:this={hoja} onclick={(e) => abre(e)} oncontextmenu={(e) => abre(e, 1)} onkeydown={(e) => e.key === 'Enter' && abre(e)} onmousemove={encima} onmouseleave={() => (globo.dato = null)}>{@html t.html}</div>
        <footer>
          {#if hermanos[i - 1]}
            <button class="pasa" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: hermanos[i - 1].id }); }}><img src="http://icono.localhost/mc/gui/widget/page_backward.png" alt="" /><span>{hermanos[i - 1].nombre}</span></button>
          {/if}
          {#if hermanos[i + 1]}
            <button class="pasa sig" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: hermanos[i + 1].id }); }}><span>{hermanos[i + 1].nombre}</span><img src="http://icono.localhost/mc/gui/widget/page_forward.png" alt="" /></button>
          {/if}
        </footer>
      </article>
      <nav class="indice" aria-label="Secciones">
        {#each t.indice as s (s.id)}<button class:on={activa === s.id} onclick={() => salta(s.id)}>{s.texto}</button>{/each}
      </nav>
    {:else if error}<div class="panel vacio">{error}</div>{/if}
  </div>
</div>

<style>
  .cuerpo { display: grid; grid-template-columns: 244px minmax(0, 860px) 200px; gap: 12px; align-items: start; justify-content: center; }
  aside { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; position: sticky; top: 24px; max-height: calc(100vh - 220px); overflow: auto; scrollbar-width: none; }
  .ficha { display: grid; justify-items: center; gap: 4px; }
  .cuadro { padding: 8px; }
  .ficha :global(.boton) { width: 100%; padding-inline: 4px; }
  .dif { display: flex; align-items: center; gap: 10px; padding-top: 4px; }
  .ver { color: var(--panel-suave); text-align: center; overflow-wrap: anywhere; }
  .gema { width: 12px; height: 12px; background: var(--c); box-shadow: inset 2px 2px 0 #ffffff90, inset -2px -2px 0 #00000050, 0 0 0 2px #2b2b2b; }
  .g-Fácil { --c: #3fbf3f; }
  .g-Media { --c: #f2c230; }
  .g-Difícil { --c: #d8372c; }
  .objs { display: grid; grid-template-columns: repeat(auto-fill, 36px); }
  .mods { display: flex; flex-wrap: wrap; gap: 2px; }
  .vacio { grid-column: 2; padding: 20px; }

  .libro { color: var(--tinta); border: solid; border-width: 18px 26px 24px 24px; border-image: url('http://icono.localhost/mc/gui/pagina.png') 9 13 12 12 / 18px 26px 24px 24px round; background: var(--papel); background-clip: padding-box; image-rendering: pixelated; padding: 12px 16px 12px 20px; user-select: text; cursor: auto; }
  h1 { font-size: 32px; line-height: 40px; font-weight: 700; overflow-wrap: anywhere; }
  .frase { color: var(--tinta-suave); padding: 6px 0 4px; }
  .indice { position: sticky; top: 24px; display: grid; gap: 2px; text-shadow: var(--sombra); }
  .indice button { padding: 4px 10px; color: #b5b5b5; border-left: 4px solid #00000080; }
  .indice button:hover { color: #fff; }
  .indice .on { color: var(--amarillo); border-color: var(--amarillo); }
  footer { display: flex; justify-content: space-between; gap: 16px; padding-top: 28px; user-select: none; }
  .pasa { display: flex; align-items: center; gap: 10px; color: var(--tinta-suave); min-width: 0; }
  .pasa:hover { color: var(--tinta); }
  .pasa img { width: 46px; height: 26px; filter: sepia(1) brightness(.62) contrast(1.4); }
  .sig { margin-left: auto; text-align: right; }

  .texto :global(h2) { font-size: 24px; line-height: 32px; font-weight: 700; margin: 28px 0 8px; padding-bottom: 4px; border-bottom: 2px solid var(--papel-linea); scroll-margin-top: 20px; }
  .texto :global(h3) { font-weight: 700; margin: 20px 0 6px; color: #6b3f12; }
  .texto :global(p) { margin: 8px 0; }
  .texto :global(.lamina) { display: block; }
  .texto :global(ul), .texto :global(ol) { margin: 8px 0; padding-left: 26px; }
  .texto :global(li) { margin: 4px 0; }
  .texto :global(li::marker) { color: #a3702f; }
  .texto :global(strong) { font-weight: 400; color: #7a3d00; }
  .texto { overflow-wrap: anywhere; }
  .texto :global(table) { border-collapse: collapse; width: 100%; margin: 12px 0; }
  .texto :global(th) { text-align: left; font-weight: 400; background: #e9dab4; color: #5b3a12; }
  .texto :global(th), .texto :global(td) { padding: 6px 10px; border: 2px solid var(--papel-linea); vertical-align: top; }
  .texto :global(tr:nth-child(even) td) { background: #f7edd2; }
  .texto :global(a.obj) { color: #0b5f8a; cursor: pointer; text-decoration: none; border-bottom: 2px solid #0b5f8a40; }
  .texto :global(a.obj:hover) { color: #000; background: #ffe9a3; border-color: #000; }
  .texto :global(a.enc) { color: #7a1fa8; cursor: pointer; border-bottom: 2px solid #7a1fa850; }
  .texto :global(a.enc:hover) { color: #000; background: #ffe9a3; }
  .texto :global(a.ficha) { color: #5a2470; cursor: pointer; border-bottom: 2px dotted #5a2470; }
  .texto :global(a.ficha.jefe) { color: #9b1c1c; border-bottom: 2px solid #9b1c1c70; }
  .texto :global(a.ficha:hover) { color: #000; background: #ffe9a3; border-color: #000; }
  .texto :global(a.obj img) { display: inline-block; width: 24px; height: 24px; vertical-align: -6px; margin-right: 4px; image-rendering: auto; }
  .texto :global(a.obj img.plano) { width: 16px; height: 16px; vertical-align: -2px; image-rendering: pixelated; }
  .texto :global(a.tut) { color: #7b2d8b; cursor: pointer; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
  .texto :global(code) { font-family: inherit; background: #eadfc2; padding: 0 5px; overflow-wrap: anywhere; }
  .texto :global(pre) { background: #2d2418; color: #f4e7c6; padding: 10px 14px; overflow: auto; }
  .texto :global(pre code) { background: none; padding: 0; }
  .texto :global(kbd) { font-family: inherit; display: inline-block; min-width: 26px; text-align: center; padding: 0 7px; color: #fff; background: #6f6f6f; box-shadow: inset 2px 2px 0 #a8a8a8, inset -2px -2px 0 #454545, 0 0 0 2px #000; margin: 0 3px; text-shadow: var(--sombra); line-height: 22px; }
  .texto :global(blockquote) { margin: 12px 0; padding: 4px 14px; border-left: 4px solid #c99b4a; background: #f7edd2; }
  .texto :global(.duda) { color: #9c4a00; background: #ffe6b0; cursor: help; }
  .clara .texto, .clara .frase { font-family: 'Segoe UI', system-ui, sans-serif; line-height: 1.6; }
  @media (max-width: 1340px) { .cuerpo { grid-template-columns: 244px minmax(0, 1fr); } .indice { display: none; } }
  /* En ventanas estrechas, las tablas anchas se desplazan dentro del libro */
  @media (max-width: 1200px) { .texto :global(table) { display: block; overflow-x: auto; } }
</style>
