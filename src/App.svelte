<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from './lib/api';
  import { ajustarRuta, avisar, cargarDatos, datos, ir, juego, nav, volver } from './lib/estado.svelte';
  import { suena } from './lib/sonido';
  import type { Partida, Preparacion } from './lib/tipos';
  import BarraTitulo from './componentes/BarraTitulo.svelte';
  import Barra from './componentes/Barra.svelte';
  import Globo from './componentes/Globo.svelte';
  import Avisos from './componentes/Avisos.svelte';
  import Buscador from './componentes/Buscador.svelte';
  import Crafteo from './componentes/Crafteo.svelte';
  import Guardados from './componentes/Guardados.svelte';
  import Inicio from './paginas/Inicio.svelte';
  import Mods from './paginas/Mods.svelte';
  import Tutorial from './paginas/Tutorial.svelte';
  import Recetas from './paginas/Recetas.svelte';
  import Misiones from './paginas/Misiones.svelte';
  import Encantamientos from './paginas/Encantamientos.svelte';
  import Hechizos from './paginas/Hechizos.svelte';
  import Equipo from './paginas/Equipo.svelte';
  import Bosses from './paginas/Bosses.svelte';
  import Caza from './paginas/Caza.svelte';
  import Glosario from './paginas/Glosario.svelte';
  import Estrella from './paginas/Estrella.svelte';
  import Ruta from './paginas/Ruta.svelte';
  import Jugador from './paginas/Jugador.svelte';
  import Ajustes from './paginas/Ajustes.svelte';
  import Preparar from './paginas/Preparar.svelte';

  let barra = $state<ReturnType<typeof Barra>>();
  let semilla = $state('');
  let preparacion = $state<Preparacion | null>(null);
  const preparando = $derived(!!preparacion && (!preparacion.lista || preparacion.enMarcha || !!preparacion.error));

  async function llegaPartida(p: Partida | null) {
    const antes = juego.partida;
    juego.partida = p;
    if (p?.jugando && !antes?.jugando) {
      avisar({ titulo: 'Partida conectada', texto: p.mundo.nombre || p.jugador.nombre, icono: 'i/minecraft:ender_eye', color: 'var(--verde)' });
      suena('nivel');
      return;
    }
    // Al entrar, el juego manda 0 misiones hasta que llegan las del servidor: esas no son nuevas
    if (!p?.jugando || !antes?.misiones?.total || !p.misiones || antes.jugador.uuid !== p.jugador.uuid) return;
    const ya = new Set(antes.misiones.hechas);
    const nuevas = p.misiones.hechas.filter((id) => !ya.has(id));
    if (!nuevas.length) return;
    suena('logro');
    for (const id of nuevas.slice(0, 2)) {
      const m = await api.mision(id).catch(() => null);
      if (m) avisar({ titulo: '¡Misión completada!', texto: m.titulo, icono: m.icono });
    }
    if (nuevas.length > 2) avisar({ titulo: '¡Más misiones!', texto: nuevas.length === 3 ? 'Y otra a la vez' : `Y otras ${nuevas.length - 2} a la vez`, icono: 'i/ftbquests:book' });
  }

  let parar: (() => void) | undefined;
  function empezar() {
    if (parar) return;
    cargarDatos();
    api.conexion().then((c) => { juego.conexion = c; }).catch(() => {});
    api.partida().then((p) => { juego.partida ??= p; }).catch(() => {});
    api.siempreEncima().then((x) => { juego.encima = x; }).catch(() => {});
    const bajas = [api.alCambiarPartida(llegaPartida), api.alCambiarEncima((x) => { juego.encima = x; }), api.alAbrir((id) => { ir({ p: 'recetas', id, rol: 0 }); suena('pagina'); })];
    // Objeto pedido desde el juego cuando la ventana aún no existía
    api.lista().then((x) => { if (x?.objeto) ir({ p: 'recetas', id: x.objeto, rol: 0 }); }).catch(() => {});
    parar = () => bajas.forEach((b) => b.then((f) => f()));
  }
  function seguir() { if (preparacion) preparacion.error = null; empezar(); }

  onMount(() => {
    const llega = (p: Preparacion) => {
      const trabajaba = preparacion?.enMarcha;
      preparacion = p;
      // Con datos nuevos se vuelve a cargar la página entera: cambian hasta la letra y los botones
      if (trabajaba && !p.enMarcha && !p.error) location.reload();
    };
    const baja = api.alPreparar(llega);
    api.preparacion().then((p) => {
      // Un fallo de antes no importa si ya hay datos con los que funcionar
      if (p.lista) p.error = null;
      llega(p);
      if (p.lista && !p.enMarcha) empezar();
    }).catch((e) => (datos.error = String(e)));
    return () => { parar?.(); baja.then((f) => f()); };
  });

  async function otraVez() { try { await api.preparar(); } catch (e) { datos.error = String(e); } }

  function tecla(e: KeyboardEvent) {
    if (!preparacion || preparando) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey && (k === 'k' || k === 'f')) { e.preventDefault(); semilla = ''; nav.guardados = false; nav.buscador = true; return; }
    if (e.key === 'Escape' && nav.buscador) { nav.buscador = false; return; }
    if (e.key === 'Escape' && nav.guardados) { nav.guardados = false; return; }
    if (e.key === 'Escape' && nav.ruta.p === 'misiones' && nav.ruta.mision) { ajustarRuta({ p: 'misiones', capitulo: nav.ruta.capitulo }); return; }
    if ((e.target as HTMLElement).matches?.('input, textarea, select') || nav.buscador || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === '0') { e.preventDefault(); suena('cofre'); nav.guardados = !nav.guardados; return; }
    if (/^[1-9]$/.test(e.key)) { barra?.tecla(+e.key); return; }
    if (nav.guardados) return;
    if (e.key === 'Backspace') { volver(); return; }
    if (/^[\p{L}/]$/u.test(e.key)) { e.preventDefault(); semilla = e.key === '/' ? '' : e.key; nav.buscador = true; }
  }
</script>

<svelte:window
  onkeydown={tecla}
  onmouseup={(e) => { if (e.button === 3) { e.preventDefault(); volver(); } }}
  oncontextmenu={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault(); }}
/>

<div class="app">
  <BarraTitulo />
  <main>
    {#if preparacion && preparando}<Preparar p={preparacion} {seguir} />
    {:else if datos.error}
      <div class="error"><div class="panel"><p>No se han podido abrir los datos de la guía.</p><p class="d">{datos.error}</p><p>Vuelve a sacarlos de tu ATM10: tarda unos minutos y no toca tus guardados.</p><button class="boton" onclick={otraVez}>Preparar otra vez</button></div></div>
    {:else if !preparacion}<!-- Se está comprobando si hay datos: un instante -->
    {:else if nav.ruta.p === 'inicio'}<Inicio />
    {:else if nav.ruta.p === 'mods'}<Mods categoria={nav.ruta.categoria} vista={nav.ruta.vista ?? 'tutoriales'} />
    {:else if nav.ruta.p === 'tutorial'}{#key nav.ruta.id}<Tutorial id={nav.ruta.id} seccion={nav.ruta.seccion} />{/key}
    {:else if nav.ruta.p === 'recetas'}<Recetas id={nav.ruta.id} rol={nav.ruta.rol ?? 0} />
    {:else if nav.ruta.p === 'misiones'}<Misiones capitulo={nav.ruta.capitulo} mision={nav.ruta.mision} />
    {:else if nav.ruta.p === 'estrella'}<Estrella />
    {:else if nav.ruta.p === 'ruta'}<Ruta etapa={nav.ruta.etapa} />
    {:else if nav.ruta.p === 'encantamientos'}<Encantamientos grupo={nav.ruta.grupo} busca={nav.ruta.busca} />
    {:else if nav.ruta.p === 'hechizos'}<Hechizos ruta={nav.ruta} />
    {:else if nav.ruta.p === 'equipo'}<Equipo ruta={nav.ruta} />
    {:else if nav.ruta.p === 'bosses' && nav.ruta.id !== 'arenas'}<Bosses id={nav.ruta.id} />
    {:else if nav.ruta.p === 'caza' || nav.ruta.p === 'bosses'}<Caza id={nav.ruta.id} />
    {:else if nav.ruta.p === 'glosario'}<Glosario />
    {:else if nav.ruta.p === 'jugador'}<Jugador />
    {:else}<Ajustes />{/if}
  </main>
  {#if preparacion && !preparando}<Guardados /><Barra bind:this={barra} />{/if}
  {#if nav.buscador}<Buscador {semilla} />{/if}
  <Avisos />
  {#if preparacion && !preparando}<Crafteo />{/if}
  <Globo />
</div>

<style>
  .app { height: 100%; display: flex; flex-direction: column; }
  main { position: relative; flex: 1; min-height: 0; }
  .error { display: grid; place-items: center; height: 100%; }
  .error .panel { padding: 12px 20px; max-width: 640px; }
  .error .boton { margin-top: 8px; }
  .d { color: #7a1f1f; overflow-wrap: anywhere; user-select: text; }
</style>
