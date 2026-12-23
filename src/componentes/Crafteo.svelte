<script lang="ts">
  // Con el ratón sobre un objeto, la tecla elegida en Ajustes enseña cómo se hace en la pantalla de su máquina.
  // Mantenida, se ve mientras dure; con un toque se queda abierta. Vale cualquier elemento con `data-obj`.
  import { onMount, untrack } from 'svelte';
  import { api } from '../lib/api';
  import { ajustes, crafteo, globo, ir, nav, nombre } from '../lib/estado.svelte';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import { codigoDe, esModificador } from '../lib/teclas';
  import { interes } from '../lib/colocar';
  import type { Receta } from '../lib/tipos';
  import Icono from './Icono.svelte';
  import Mesa from './Mesa.svelte';

  const TANDA = 100, TOQUE = 280;
  /** Objetos por los que se ha ido pasando; el último es el que se ve */
  let camino = $state<string[]>([]);
  let recetas = $state.raw<Receta[]>([]);
  let total = $state(0);
  let n = $state(0);
  let cargando = $state(false);
  let fallo = $state(false);
  let fijo = $state(false);
  let sitio = $state({ x: 0, y: 0 });
  let an = $state(0), al = $state(0), vw = $state(0), vh = $state(0);
  let caja = $state<HTMLElement>();
  let raton = { x: -1, y: -1, t: 0 }, escrito = 0, pulsada = 0, turno = 0;

  const id = $derived(camino.at(-1));
  const r = $derived(recetas[n]);
  const x = $derived(sitio.x + 28 + an <= vw - 8 ? sitio.x + 28 : sitio.x - 28 - an >= 8 ? sitio.x - 28 - an : Math.max(8, (vw - an) / 2));
  const y = $derived(Math.max(42, Math.min(sitio.y - al / 2, vh - al - 8)));

  async function carga(de: string) {
    const mio = ++turno;
    recetas = []; total = 0; n = 0; cargando = true; fallo = false;
    const d = await api.recetas(de, 0, 0, TANDA).catch(() => null);
    if (mio !== turno) return;
    fallo = !d;
    recetas = (d?.filas ?? []).toSorted((a, b) => interes(de, b) - interes(de, a)); total = d?.total ?? 0; cargando = false;
  }
  function abre(de: string) {
    if (!camino.length) sitio = { x: raton.x, y: raton.y };
    camino = [...camino, de]; crafteo.abierto = true; crafteo.dentro = false; globo.dato = null;
    suena('clic'); carga(de);
  }
  function cierra() {
    if (!camino.length) return;
    turno++; camino = []; recetas = []; fijo = false; crafteo.abierto = crafteo.dentro = false; globo.dato = null;
  }
  function atras() { suena('clic'); globo.dato = null; camino = camino.slice(0, -1); if (id) carga(id); else cierra(); }
  async function pasa(d: number) {
    if (total < 2) return;
    const k = (n + d + total) % total;
    globo.dato = null;
    if (k < recetas.length) { n = k; return; }
    // Hacia atrás desde la primera se salta al final, que puede no estar cargado
    const mio = turno, mas = await api.recetas(id!, 0, recetas.length, k - recetas.length + TANDA).catch(() => null);
    if (mio !== turno || !mas) return;
    recetas = [...recetas, ...mas.filas]; n = Math.min(k, recetas.length - 1);
  }
  function verRecetas() { const de = id!; suena('pagina'); cierra(); ir({ p: 'recetas', id: de, rol: 0 }); }

  function bajoElRaton() {
    const e = raton.x >= 0 ? document.elementFromPoint(raton.x, raton.y)?.closest<HTMLElement>('[data-obj]') : null;
    return e?.dataset.obj ?? document.activeElement?.closest<HTMLElement>('[data-obj]:focus-visible')?.dataset.obj;
  }
  function baja(e: KeyboardEvent) {
    const frena = () => { e.preventDefault(); e.stopPropagation(); };
    if (codigoDe(e) !== ajustes.tecla) {
      escrito = performance.now();
      if (!camino.length) return;
      if (e.key === 'Escape') { frena(); cierra(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { frena(); pasa(e.key === 'ArrowRight' ? 1 : -1); }
      else if (!fijo) cierra(); // la tecla era parte de una combinación
      return;
    }
    if (e.repeat) { if (pulsada) frena(); return; }
    const mod = esModificador(ajustes.tecla);
    // Al escribir, Shift es para las mayúsculas: solo cuenta si lo último ha sido mover el ratón
    if ((e.target as HTMLElement).matches?.('input, textarea') && (!mod || raton.t < escrito)) return;
    if ((e.ctrlKey && ajustes.tecla !== 'Control') || (e.altKey && ajustes.tecla !== 'Alt') || (e.shiftKey && ajustes.tecla !== 'Shift') || e.metaKey) return;
    const de = bajoElRaton();
    if (!de && !camino.length) return;
    frena();
    if (!de || de === id) { suena('clic'); cierra(); return; }
    pulsada = performance.now();
    abre(de);
  }
  function sube(e: KeyboardEvent) {
    if (!pulsada || codigoDe(e) !== ajustes.tecla) return;
    e.preventDefault();
    const rato = performance.now() - pulsada;
    pulsada = 0;
    if (rato < TOQUE) fijo = true; else if (!fijo) cierra();
  }
  onMount(() => {
    const rueda = (e: WheelEvent) => {
      if (!camino.length || (fijo && !caja?.contains(e.target as Node))) return;
      e.preventDefault(); pasa(e.deltaY > 0 ? 1 : -1);
    };
    addEventListener('wheel', rueda, { passive: false, capture: true });
    return () => removeEventListener('wheel', rueda, { capture: true });
  });
  // Al cambiar de página ya no pinta nada
  $effect(() => { nav.ruta; nav.buscador; nav.guardados; untrack(cierra); });
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh}
  onkeydowncapture={baja} onkeyupcapture={sube}
  onmousemovecapture={(e) => { if (e.clientX !== raton.x || e.clientY !== raton.y) raton = { x: e.clientX, y: e.clientY, t: performance.now() }; }}
  onpointerdowncapture={(e) => { if (camino.length && !caja?.contains(e.target as Node)) cierra(); }}
  onblur={() => { pulsada = 0; if (!fijo) cierra(); }} />

{#if id}
  <div class="crafteo panel" bind:this={caja} bind:offsetWidth={an} bind:offsetHeight={al} style:left="{x}px" style:top="{y}px" role="dialog" aria-label="Crafteo de {nombre(id)}" tabindex="-1"
    onmouseenter={() => (crafteo.dentro = true)} onmouseleave={() => (crafteo.dentro = false)}>
    <header>
      {#if camino.length > 1}<button class="boton mini" aria-label="Volver al objeto anterior" onclick={atras}>&lt;</button>{/if}
      <b>{nombre(id) || '…'}</b>
      {#if r?.estado}<span class="sello" use:ayuda={() => ({ titulo: r.estado === 'cambiada' ? 'Receta cambiada por ATM10' : 'Receta añadida por ATM10', lineas: ['No vale la de la wiki del mod'] })}>ATM10</span>{/if}
    </header>
    {#if r}
      <div class="donde">
        {#if r.maquina}<button data-obj={r.maquina} onclick={() => abre(r.maquina!)} aria-label={nombre(r.maquina)} use:ayuda={() => ({ titulo: nombre(r.maquina!) || '…', lineas: ['Se hace aquí'], pista: 'Clic: cómo se hace' })}><Icono clave={'i/' + r.maquina} tam={32} /></button>{/if}
        <span>{r.titulo}</span>
        {#if total > 1}
          <button class="boton mini" aria-label="Receta anterior" onclick={() => { suena('clic'); pasa(-1); }}>&lt;</button>
          <span class="cual">{num(n + 1)} de {num(total)}</span>
          <button class="boton mini" aria-label="Receta siguiente" onclick={() => { suena('clic'); pasa(1); }}>&gt;</button>
        {/if}
      </div>
      <div class="hoja">{#key r.id}<Mesa {r} alPulsar={abre} />{/key}</div>
      {#if r.notas.length || (r.tipo === 'minecraft:crafting_shapeless' && r.entradas.filter(Boolean).length > 1)}
        <div class="notas">{#if r.tipo === 'minecraft:crafting_shapeless'}<span>En cualquier orden</span>{/if}{#each r.notas as t}<span>{t}</span>{/each}</div>
      {/if}
    {:else if !cargando}
      <p class="nada">{fallo ? 'No he podido leer las recetas. Ciérralo y prueba otra vez.' : 'No se fabrica. Suele salir de un cofre, de un bicho, de picar un bloque o de una misión.'}</p>
    {/if}
    <footer>
      <span>{fijo ? 'Clic en un ingrediente: cómo se hace' : total > 1 ? 'Rueda: otra receta' : `Toca ${ajustes.teclaNombre} para dejarlo abierto`}</span>
      {#if fijo}<button onclick={verRecetas}>Abrir en Recetas</button>{/if}
    </footer>
  </div>
{/if}

<style>
  .crafteo { position: fixed; z-index: 90; min-width: 300px; max-width: calc(100vw - 16px); max-height: calc(100vh - 50px); overflow: auto; outline: 0; filter: drop-shadow(0 6px 0 rgb(0 0 0 / .35)); }
  header, .donde { display: flex; align-items: center; gap: 10px; }
  header b { flex: 1; min-width: 0; font-weight: 400; color: #202020; max-width: 420px; overflow-wrap: anywhere; }
  .donde { min-height: 40px; color: var(--panel-suave); }
  .donde > span:first-of-type { flex: 1; min-width: 0; }
  .donde > button[data-obj]:hover { filter: brightness(1.2); }
  .cual { white-space: nowrap; }
  .mini { min-height: 32px; padding: 0 6px 2px; }
  .sello { font-size: 8px; line-height: 16px; padding: 0 6px; background: #3f3f3f; color: var(--amarillo); }
  .hoja { display: grid; justify-content: center; padding: 6px 0 4px; }
  .notas { display: flex; flex-wrap: wrap; gap: 0 16px; max-width: 420px; color: #3a3a3a; padding-top: 4px; }
  .nada { max-width: 340px; padding: 8px 0; color: var(--panel-suave); }
  footer { display: flex; justify-content: space-between; gap: 20px; padding-top: 4px; color: var(--panel-suave); }
  footer button { color: #2f3fb0; text-decoration: underline; text-underline-offset: 4px; }
  footer button:hover { color: #000; }
</style>
