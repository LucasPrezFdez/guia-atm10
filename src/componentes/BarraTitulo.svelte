<script lang="ts">
  import { api } from '../lib/api';
  import { datos, juego, nav, volver } from '../lib/estado.svelte';
  import { ayuda } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  async function encima() { suena('clic'); juego.encima = await api.siempreEncima(!juego.encima).catch(() => juego.encima); }
</script>

<header data-tauri-drag-region>
  <button class="b" disabled={!nav.atras.length} onclick={() => { suena('clic'); volver(); }} aria-label="Volver" use:ayuda={() => ({ titulo: 'Volver', pista: 'Retroceso' })}>
    <svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h1v1H3zM2 1h2v1H2zM1 2h6v3H1zM0 3h1v1H0zM2 5h2v1H2zM3 6h1v1H3z" /></svg>
  </button>
  <span class="t" data-tauri-drag-region>Guía ATM10 <i>{datos.resumen?.version ?? ''}</i></span>
  <button class="b" class:activo={juego.encima} onclick={encima} aria-label="Siempre encima" aria-pressed={juego.encima} use:ayuda={() => ({ titulo: 'Siempre encima', lineas: [juego.encima ? 'Activado: se queda sobre el juego' : 'La ventana se queda sobre el juego'] })}>
    <svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M2 0h3v1H2zM2 1h3v2H2zM1 3h5v1H1zM3 4h1v3H3z" /></svg>
  </button>
  <button class="b" onclick={() => api.minimizar()} aria-label="Minimizar"><svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M1 5h5v1H1z" /></svg></button>
  <button class="b" onclick={() => api.maximizar()} aria-label="Maximizar"><svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M1 1h5v1H1zM1 2h1v4H1zM5 2h1v4H5zM2 5h3v1H2z" /></svg></button>
  <button class="b cerrar" onclick={() => api.ocultar()} aria-label="Cerrar a la bandeja" use:ayuda={() => ({ titulo: 'Cerrar', lineas: ['Sigue en la bandeja sin gastar memoria'] })}><svg width="14" height="14" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M1 1h1v1H1zM5 1h1v1H5zM2 2h1v1H2zM4 2h1v1H4zM3 3h1v1H3zM2 4h1v1H2zM4 4h1v1H4zM1 5h1v1H1zM5 5h1v1H5z" /></svg></button>
</header>

<style>
  header { height: 36px; display: flex; align-items: stretch; background: #0f1013; border-bottom: 2px solid #000; box-shadow: inset 0 -2px 0 #2a2c31; flex: none; position: relative; z-index: 20; }
  .t { flex: 1; align-self: stretch; display: flex; align-items: center; gap: 8px; padding-left: 10px; color: #d8d8d8; text-shadow: var(--sombra); }
  i { font-style: normal; color: #7d7d7d; }
  .b { width: 44px; display: grid; place-items: center; color: #b9b9b9; }
  .b:hover:not(:disabled) { background: #33363d; color: #fff; }
  .b:disabled { color: #4a4a4a; cursor: default; }
  .b.activo { color: var(--amarillo); }
  .cerrar:hover { background: #b02e26 !important; }
  .b:focus-visible { outline-offset: -4px; }
</style>
