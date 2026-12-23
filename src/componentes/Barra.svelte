<script lang="ts">
  import { fichaDe, ir, nav, marcas, juego, enPartida, hechas, datos, type Ruta } from '../lib/estado.svelte';
  import { ayuda, dimension, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import { fly } from 'svelte/transition';
  import Icono from './Icono.svelte';

  type Boton = { nombre: string; icono: string; ruta: Ruta; texto?: string } | null;
  const guardado = (i: number): Boton => { const f = marcas.barra[i] ? fichaDe(marcas.barra[i]) : null; return f?.ruta ? { nombre: f.nombre, icono: f.clave, ruta: f.ruta, texto: 'Se cambia en Guardados' } : null; };
  const huecos: Boton[] = $derived([
    { nombre: 'Inicio', icono: 'i/minecraft:grass_block', ruta: { p: 'inicio' } },
    { nombre: 'Mods', icono: 'i/minecraft:bookshelf', ruta: { p: 'mods' }, texto: 'Un tutorial de cada mod' },
    { nombre: 'Recetas', icono: 'i/minecraft:crafting_table', ruta: { p: 'recetas' }, texto: 'Cómo se hace cualquier objeto' },
    { nombre: 'Misiones', icono: 'i/ftbquests:book', ruta: { p: 'misiones' }, texto: 'El mapa completo' },
    { nombre: 'ATM Star', icono: 'i/allthetweaks:atm_star', ruta: { p: 'estrella' }, texto: 'Todo lo que necesita, pieza a pieza' },
    { nombre: 'Jugador', icono: 'i/minecraft:chest', ruta: { p: 'jugador' }, texto: 'Tu inventario en directo' },
    guardado(0), guardado(1),
    { nombre: 'Ajustes', icono: 'i/minecraft:comparator', ruta: { p: 'ajustes' } },
  ]);
  const activo = $derived.by(() => {
    const r = nav.ruta;
    if (r.p === 'tutorial') { const i = [6, 7].find((h) => { const x = huecos[h]?.ruta; return x?.p === 'tutorial' && x.id === r.id; }); return i ?? 1; }
    return huecos.findIndex((h) => h?.ruta.p === r.p);
  });
  function pulsa(i: number) { const h = huecos[i]; if (!h) { suena('cofre'); nav.guardados = true; return; } suena('clic'); ir(h.ruta); }
  export function tecla(n: number) { pulsa(n - 1); }

  const p = $derived(juego.partida);
  const vivo = $derived(enPartida());
  const corazones = $derived(Array.from({ length: 10 }, (_, i) => { const v = ((p?.vida ?? 0) / (p?.vidaMax || 20)) * 20 - i * 2; return v >= 1.5 ? 'full' : v > 0.2 ? 'half' : ''; }));
  const comida = $derived(Array.from({ length: 10 }, (_, i) => { const v = (p?.hambre ?? 0) - i * 2; return v >= 2 ? 'full' : v >= 1 ? 'half' : ''; }));
  // El juego manda 0 mientras aún no ha recibido las misiones del servidor
  const sabe = $derived(!!p?.misiones?.total);
  const total = $derived(p?.misiones?.total || datos.resumen?.misiones || 0);
  const parte = $derived(total ? hechas().size / total : 0);
</script>

<div class="velo" class:alto={vivo}></div>
<nav class="hud" aria-label="Secciones">
  {#if vivo}
    <div class="vida" transition:fly={{ y: 20, duration: 200 }}>
      <div class="fila" use:ayuda={() => ({ titulo: 'Vida', lineas: [`${num(Math.round(p!.vida))} de ${num(p!.vidaMax)}`] })}>
        {#each corazones as c}<span class="pic" style:background-image="{c ? `url(http://icono.localhost/mc/gui/hud/heart/${c}.png), ` : ''}url(http://icono.localhost/mc/gui/hud/heart/container.png)"></span>{/each}
      </div>
      <div class="fila der" use:ayuda={() => ({ titulo: 'Hambre', lineas: [`${p!.hambre} de 20`] })}>
        {#each comida as c}<span class="pic" style:background-image="{c ? `url(http://icono.localhost/mc/gui/hud/food_${c}.png), ` : ''}url(http://icono.localhost/mc/gui/hud/food_empty.png)"></span>{/each}
      </div>
    </div>
    <button class="xp" onclick={() => ir({ p: 'misiones' })} aria-label="Misiones completadas" use:ayuda={() => ({ titulo: 'Misiones', color: 'var(--verde)', lineas: sabe ? [`${num(hechas().size)} de ${num(total)} completadas`] : ['Esperando a que lleguen del servidor'] })} transition:fly={{ y: 20, duration: 200 }}>
      <span class="relleno" style:width="{Math.max(parte * 100, hechas().size ? 1 : 0)}%"></span>
      {#if sabe}<b>{num(hechas().size)} {hechas().size === 1 ? 'misión' : 'misiones'}</b>{/if}
    </button>
  {/if}
  <div class="tiras">
    <button class="mano" aria-label="Buscar" onclick={() => { suena('clic'); nav.buscador = true; }} use:ayuda={() => ({ titulo: 'Buscar', pista: 'Ctrl + K, o ponte a escribir' })}><Icono clave="i/minecraft:spyglass" tam={48} /></button>
    <div class="barra">
      {#each huecos as h, i}
        <button class="hueco" class:activo={activo === i} aria-label={h?.nombre ?? 'Hueco libre'} aria-current={activo === i ? 'page' : undefined} onclick={() => pulsa(i)}
          use:ayuda={() => h ? { titulo: h.nombre, lineas: h.texto ? [h.texto] : [], pista: `Tecla ${i + 1}` } : { titulo: 'Hueco libre', lineas: ['Elige en Guardados qué mod va aquí'] }}>
          {#if h}<Icono clave={h.icono} tam={48} />{/if}
        </button>
      {/each}
    </div>
  </div>
</nav>
<button class="estado" class:vivo onclick={() => ir({ p: vivo ? 'jugador' : 'ajustes' })}>
  <span class="luz"></span>
  {#if vivo}<span><b>{p!.jugador.nombre}</b><br /><i>{p!.mundo.nombre || dimension(p!.dimension)}</i></span>{:else}<span>Sin partida</span>{/if}
</button>

<style>
  .velo { position: fixed; inset: auto 14px 0 0; height: 132px; background: linear-gradient(transparent, rgb(0 0 0 / .86) 62%); pointer-events: none; z-index: 9; }
  .alto { height: 196px; background: linear-gradient(transparent, rgb(0 0 0 / .9) 46%); }
  .hud { position: fixed; left: 50%; bottom: 6px; translate: calc(-50% - 43px) 0; z-index: 10; display: grid; justify-items: end; }
  .vida { width: 546px; display: flex; justify-content: space-between; margin-bottom: 17px; }
  .fila { display: flex; }
  .der { flex-direction: row-reverse; }
  .pic { width: 27px; height: 27px; margin-right: -3px; background-size: 27px; image-rendering: pixelated; }
  .der .pic { margin: 0 0 0 -3px; }
  .xp { position: relative; width: 546px; height: 15px; margin-bottom: 6px; background: url('http://icono.localhost/mc/gui/hud/experience_bar_background.png') 0 0 / 546px 15px; image-rendering: pixelated; }
  .relleno { position: absolute; inset: 0 auto 0 0; background: url('http://icono.localhost/mc/gui/hud/experience_bar_progress.png') 0 0 / 546px 15px; transition: width .4s steps(8); }
  .xp b { position: absolute; left: 50%; top: -9px; translate: -50% 0; font-weight: 400; font-size: 16px; line-height: 16px; white-space: nowrap; color: #80ff20; text-shadow: 3px 0 #000, -3px 0 #000, 0 3px #000, 0 -3px #000; }
  .tiras { display: flex; align-items: end; }
  .mano { width: 87px; height: 72px; margin-bottom: -3px; padding: 12px 0 0 9px; background: url('http://icono.localhost/mc/gui/hud/hotbar_offhand_left.png') 0 0 / 87px 72px; image-rendering: pixelated; }
  .barra { width: 546px; height: 66px; display: flex; padding: 3px; background: url('http://icono.localhost/mc/gui/hud/hotbar.png') 0 0 / 546px 66px; image-rendering: pixelated; }
  .hueco { position: relative; width: 60px; height: 60px; display: grid; place-items: center; }
  .hueco.activo::before { content: ''; position: absolute; left: -6px; top: -6px; width: 72px; height: 69px; background: url('http://icono.localhost/mc/gui/hud/hotbar_selection.png') 0 0 / 72px 69px; pointer-events: none; }
  .hueco:hover :global(img), .mano:hover :global(img) { translate: 0 -3px; }
  .hueco:active :global(img), .mano:active :global(img) { translate: 0 0; }
  .estado { position: fixed; right: 26px; bottom: 14px; z-index: 10; display: flex; align-items: center; gap: 10px; color: #8d8d8d; text-shadow: var(--sombra); max-width: calc(50vw - 340px); text-align: left; }
  .estado span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .estado b { font-weight: 400; color: #fff; } .estado i { font-style: normal; color: var(--gris); }
  .luz { width: 10px; height: 10px; flex: none; background: #555; box-shadow: 0 0 0 2px #000; }
  .vivo .luz { background: var(--verde); }
  .estado:hover { color: #fff; }
  /* Con poca altura, la vida y el hambre sobran: están en Jugador y taparían un tercio de la página */
  @media (max-height: 720px) { .vida { display: none; } .alto { height: 150px; } }
  @media (max-width: 1080px) { .estado span:last-child { display: none; } }
</style>
