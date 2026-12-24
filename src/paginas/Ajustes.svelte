<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import { ajustes, avisar, datos, guardarAjustes, juego } from '../lib/estado.svelte';
  import { fondo } from '../lib/fondos';
  import { suena } from '../lib/sonido';
  import { codigoDe, nombreDe, RESERVADAS } from '../lib/teclas';

  let ocupado = $state(false);
  // Cada fallo sale en su apartado, junto a lo que se ha pulsado
  let fallo = $state({ donde: '', texto: '' });
  const falla = (donde: string) => (e: unknown) => { fallo = { donde, texto: String(e) }; };
  const limpia = () => { fallo = { donde: '', texto: '' }; };
  let inicia = $state(false);
  let atajo = $state('');
  let versionInstalada = $state<string | null>(null);
  let escuchando = $state(false);
  let eligiendo = $state(false);
  let noVale = $state('');
  onMount(() => { api.preparacion().then((x) => (versionInstalada = x.version)).catch(() => {}); api.autoarranque().then((x) => (inicia = x)).catch(() => {}); api.atajo().then((x) => (atajo = x)).catch(() => {}); });
  const c = $derived(juego.conexion);

  async function haz(f: () => Promise<any>, aviso?: string) {
    ocupado = true; limpia(); suena('clic');
    try { juego.conexion = await f(); if (aviso) { avisar({ titulo: 'Hecho', texto: aviso, icono: 'i/minecraft:ender_eye' }); suena('orbe'); } }
    catch (e) { falla('conexion')(e); }
    ocupado = false;
  }
  function alterna(k: 'sonido' | 'letraClara') {
    ajustes[k] = !ajustes[k]; guardarAjustes(); suena('clic');
  }
  async function preparar() { suena('clic'); limpia(); await api.preparar().catch(falla('datos')); }
  async function cambiaEncima() { suena('clic'); limpia(); await api.siempreEncima(!juego.encima).then((x) => { juego.encima = x; }).catch(falla('ventana')); }
  async function cambiaInicio() { suena('clic'); limpia(); await api.autoarranque(!inicia).then((x) => { inicia = x; }).catch(falla('ventana')); }
  function eligeTecla(e: KeyboardEvent) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { eligiendo = false; noVale = ''; return; }
    if (e.repeat || !e.code) return;
    if (RESERVADAS.has(codigoDe(e)) || RESERVADAS.has(e.key)) { noVale = 'Esa tecla ya se usa para moverse por la app. Prueba con otra.'; return; }
    ajustes.tecla = codigoDe(e); ajustes.teclaNombre = nombreDe(e); guardarAjustes();
    eligiendo = false; noVale = ''; suena('orbe');
  }
  async function capta(e: KeyboardEvent) {
    if (eligiendo) { eligeTecla(e); return; }
    if (!escuchando) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { escuchando = false; return; }
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key) || !(e.ctrlKey || e.altKey)) return;
    const t = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code.replace(/^(Key|Digit)/, '')].filter(Boolean).join('+');
    escuchando = false; limpia();
    await api.atajo(t).then((x) => { atajo = x; suena('orbe'); }).catch(falla('ventana'));
  }
</script>

<svelte:window onkeydowncapture={capta} />

{#snippet opcion(titulo: string, texto: string, on: boolean, f: () => void)}
  <button class="op" role="switch" aria-checked={on} onclick={f}>
    <img src="http://icono.localhost/mc/gui/widget/checkbox{on ? '_selected' : ''}.png" alt="" width="40" height="40" />
    <span><b>{titulo}</b><i>{texto}</i></span>
  </button>
{/snippet}

{#snippet aviso(donde: string)}{#if fallo.donde === donde}<p class="error" role="alert">{fallo.texto}</p>{/if}{/snippet}

{#snippet carpeta()}
  <button class="boton" disabled={ocupado} onclick={() => haz(() => api.elegirInstancia())}>{c?.instancia ? 'Usar otra carpeta' : 'Elegir carpeta'}</button>
  {#if c?.carpetaElegida}<button class="boton" disabled={ocupado} onclick={() => haz(() => api.elegirInstancia(''))}>Buscarla sola</button>{/if}
{/snippet}

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={fondo('tierra')}></div>
  <div class="ancho">
    <h1 class="sombra">Ajustes</h1>
    <div class="col">
      <section class="panel">
        <h2>Conexión con Minecraft</h2>
        {#if c?.instancia}
          <p class="ruta">{c.instancia}</p>
          <p>{c.instalado ? 'Conectada. La guía recibe tu inventario y tus misiones mientras juegas. En el juego, F6 sobre un objeto lo abre aquí.' : 'Sin conectar. Se añade un archivo a la carpeta kubejs de tu ATM10; no cambia nada del juego.'}</p>
          <div class="fila">
            {#if c.instalado}
              <button class="boton" disabled={ocupado} onclick={() => haz(api.quitarPuente, 'Archivo quitado')}>Desconectar</button>
              {#if !c.alDia}<button class="boton" disabled={ocupado} onclick={() => haz(api.instalarPuente, 'Conexión actualizada')}>Actualizar</button>{/if}
            {:else}
              <button class="boton" disabled={ocupado} onclick={() => haz(api.instalarPuente, 'Entra en tu mundo o servidor')}>Conectar con Minecraft</button>
            {/if}
            {@render carpeta()}
          </div>
        {:else}
          <p>No encuentro ATM10 en este PC. Elige tú la carpeta: en CurseForge se ve con los tres puntos del pack y «Abrir carpeta».</p>
          <div class="fila">{@render carpeta()}</div>
        {/if}
        {@render aviso('conexion')}
      </section>

      <section class="panel">
        <h2>Datos de la guía</h2>
        {#if versionInstalada && datos.resumen && versionInstalada !== datos.resumen.version}
          <p>La guía tiene los datos de ATM10 {datos.resumen.version} y tú ya tienes la {versionInstalada}. Prepárala otra vez para ponerla al día.</p>
        {:else}
          <p>Sacados de tu ATM10{datos.resumen ? ` ${datos.resumen.version}` : ''}. Cuando actualices el modpack, prepárala otra vez.</p>
        {/if}
        <div class="fila"><button class="boton" disabled={ocupado || !c?.instancia} onclick={preparar}>Preparar otra vez</button></div>
        {@render aviso('datos')}
      </section>

      <section class="panel">
        <h2>Ver el crafteo</h2>
        <div class="op fija">
          <span><b>Tecla para ver cómo se hace un objeto</b><i>Con el ratón encima. También enseña la ficha de un boss. Mantenla para echar un vistazo o dale un toque para dejarlo abierto</i></span>
          <button class="boton" class:activo={eligiendo} onclick={() => { suena('clic'); eligiendo = !eligiendo; noVale = ''; }} onblur={() => { eligiendo = false; noVale = ''; }}>{eligiendo ? 'Pulsa la tecla…' : ajustes.teclaNombre}</button>
        </div>
        {#if noVale}<p class="error" role="alert">{noVale}</p>{/if}
      </section>

      <section class="panel">
        <h2>Aspecto y sonido</h2>
        {@render opcion('Sonidos del juego', 'Clics, páginas y logros', ajustes.sonido, () => alterna('sonido'))}
        {@render opcion('Letra clara en los tutoriales', 'Cambia la letra de bloques por una normal al leer', ajustes.letraClara, () => alterna('letraClara'))}
      </section>

      <section class="panel">
        <h2>Ventana</h2>
        {@render opcion('Siempre encima', 'Se queda sobre el juego mientras juegas', juego.encima, cambiaEncima)}
        {@render opcion('Abrir con Windows', 'Arranca escondida en la bandeja', inicia, cambiaInicio)}
        <div class="op fija">
          <span><b>Atajo para abrir y esconder</b><i>Funciona también dentro del juego</i></span>
          <button class="boton" class:activo={escuchando} onclick={() => { suena('clic'); escuchando = !escuchando; }}>{escuchando ? 'Pulsa las teclas…' : atajo || 'Sin atajo'}</button>
        </div>
        {@render aviso('ventana')}
        <button class="boton salir" onclick={() => api.salir()}>Cerrar del todo</button>
      </section>
      {#if datos.resumen}<p class="pie">Imágenes, letra y sonidos sacados de tu propia instalación de Minecraft.</p>{/if}
    </div>
  </div>
</div>

<style>
  h1 { font-size: 32px; line-height: 40px; text-align: center; padding-bottom: 12px; }
  .col { width: min(760px, 100%); margin: 0 auto; display: grid; gap: 8px; }
  section { padding: 4px 12px 12px; }
  h2 { font-size: 16px; line-height: 24px; color: #202020; padding-bottom: 4px; }
  p { color: var(--panel-suave); padding: 4px 0; }
  .ruta { color: #2f3fb0; overflow-wrap: anywhere; user-select: text; }
  .fila { display: flex; gap: 8px; padding-top: 8px; align-items: center; }
  .op { display: flex; align-items: center; gap: 16px; width: 100%; padding: 6px 4px; }
  button.op:hover { background: #ffffff70; }
  .op span { display: grid; flex: 1; min-width: 0; }
  .op b, .op i { font-weight: 400; font-style: normal; }
  .op b { color: #202020; }
  .op i { color: var(--panel-suave); }
  .salir { margin-top: 8px; }
  .error { color: #8a1c1c; overflow-wrap: anywhere; }
  .pie { color: #9a9a9a; text-align: center; }
</style>
