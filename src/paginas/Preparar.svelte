<script lang="ts">
  // Se ve la primera vez, cuando aún no hay letra ni texturas del juego: todo lo de aquí se dibuja con CSS
  import { onMount } from 'svelte';
  import logo from '../assets/icono.png';
  import { api } from '../lib/api';
  import type { Preparacion } from '../lib/tipos';

  let { p, seguir }: { p: Preparacion; seguir: () => void } = $props();
  let fallo = $state('');
  const error = $derived(fallo || p.error);

  async function empezar() {
    fallo = '';
    try { await api.preparar(); } catch (e) { fallo = String(e); }
  }
  async function elegir() {
    fallo = '';
    try {
      await api.elegirInstancia();
      const x = await api.preparacion();
      if (x.instancia && !x.enMarcha) await empezar();
    } catch (e) { fallo = String(e); }
  }
  onMount(() => { if (!p.lista && !p.enMarcha && !p.error && p.instancia) empezar(); });
</script>

<div class="todo">
  <section>
    <img src={logo} alt="" width="96" height="96" draggable="false" />
    {#if error}
      <h1>No se ha podido preparar la guía</h1>
      <p class="error" role="alert">{error}</p>
      <div class="fila">
        {#if p.instancia}<button onclick={empezar}>Reintentar</button>{/if}
        <button onclick={elegir}>Elegir otra carpeta</button>
        {#if p.lista}<button onclick={seguir}>Seguir con los datos de antes</button>{/if}
      </div>
    {:else if p.enMarcha}
      <h1>Preparando tu guía</h1>
      <p>Estoy sacando las recetas, las misiones y las imágenes de tu ATM10. Solo se hace una vez y no cambia nada del juego.</p>
      <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(p.parte * 100)}><div style:width="{p.parte * 100}%"></div></div>
      <p class="paso"><span>{p.texto}…</span><span>{Math.round(p.parte * 100)} %</span></p>
      <p class="nota">Tarda unos minutos, y algo más si tienes Minecraft abierto. Puedes esconder esta ventana: sigue sola.</p>
    {:else if p.instancia}
      <h1>Preparando tu guía</h1>
      <p>Un momento…</p>
    {:else}
      <h1>¿Dónde está tu ATM10?</h1>
      <p>No lo encuentro solo. Elige la carpeta del modpack: en CurseForge, pulsa los tres puntos de All the Mods 10 y «Abrir carpeta».</p>
      <div class="fila"><button onclick={elegir}>Elegir carpeta</button></div>
    {/if}
  </section>
</div>

<style>
  .todo { height: 100%; display: grid; place-items: center; padding: 24px; background: #17191d repeating-conic-gradient(#1b1e23 0 25%, #17191d 0 50%) 0 0 / 64px 64px; }
  section { width: min(600px, 100%); padding: 28px 32px 32px; display: grid; justify-items: center; gap: 12px; text-align: center; color: #3f3f3f; background: #c6c6c6; border: 4px solid #000; box-shadow: inset 4px 4px 0 #fff, inset -4px -4px 0 #555; }
  h1 { font-size: 24px; line-height: 32px; color: #202020; }
  p { color: #4a4a4a; max-width: 52ch; }
  .barra { width: 100%; height: 24px; margin-top: 8px; padding: 2px; background: #000; border: 2px solid #373737; }
  .barra div { height: 100%; background: #5fb832; box-shadow: inset 0 4px 0 #8ee05a, inset 0 -4px 0 #3f8a1c; transition: width .4s; }
  .paso { width: 100%; max-width: none; display: flex; justify-content: space-between; color: #202020; }
  .nota { color: #5d5d5d; }
  .error { color: #8a1c1c; overflow-wrap: anywhere; user-select: text; }
  .fila { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding-top: 8px; }
  button { min-height: 40px; padding: 4px 18px; color: #fff; background: #6f6f6f; border: 2px solid #000; box-shadow: inset 2px 2px 0 #a8a8a8, inset -2px -4px 0 #4a4a4a; text-shadow: 2px 2px 0 #3f3f3f; }
  button:hover { background: #7a86c4; color: #ffffa0; }
</style>
