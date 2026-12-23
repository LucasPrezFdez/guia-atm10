<script lang="ts">
  import { datos, enPartida, hechas, ir, juego, pistaObjeto } from '../lib/estado.svelte';
  import { fondo } from '../lib/fondos';
  import { ayuda, dimension, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { EnInventario } from '../lib/tipos';
  import Icono from '../componentes/Icono.svelte';
  import Conectar from '../componentes/Conectar.svelte';

  const p = $derived(juego.partida);
  const porHueco = $derived(new Map((p?.inventario ?? []).map((o) => [o.h, o])));
  // Posición de cada hueco en el inventario original, en píxeles de Minecraft
  const HUECOS = [
    ...[103, 102, 101, 100].map((h, i) => ({ h, x: 8, y: 8 + i * 18 })),
    { h: 150, x: 77, y: 62 },
    ...Array.from({ length: 27 }, (_, i) => ({ h: 9 + i, x: 8 + (i % 9) * 18, y: 84 + Math.floor(i / 9) * 18 })),
    ...Array.from({ length: 9 }, (_, i) => ({ h: i, x: 8 + i * 18, y: 142 })),
  ];
  // Tutoriales de los mods de los que llevas algo, del que más al que menos
  const utiles = $derived.by(() => {
    const n = new Map<string, number>();
    for (const o of p?.inventario ?? []) { const m = o.id.split(':')[0]; if (m !== 'minecraft') n.set(m, (n.get(m) ?? 0) + 1); }
    const l = [...n].sort((a, b) => b[1] - a[1]).map(([m]) => datos.tutoriales.find((t) => t.mods.includes(m))).filter((t) => !!t);
    return [...new Set(l)].slice(0, 8);
  });
  const abre = (o: EnInventario, rol: 0 | 1) => { suena('clic'); ir({ p: 'recetas', id: o.id, rol }); };
</script>

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={fondo('tierra')}></div>
  <div class="ancho">
    {#if !enPartida()}<div class="aviso"><Conectar /></div>{/if}
    <div class="cuerpo">
      <div class="inv" class:apagado={!enPartida()}>
        <div class="negro sombra">
          {#if enPartida()}
            <span class="nom">{p!.jugador.nombre}</span>
            <span class="niv">{p!.nivel}</span>
            <span class="arm" use:ayuda={() => ({ titulo: 'Armadura', lineas: [`${p!.armadura} puntos`] })}><img src="http://icono.localhost/mc/gui/hud/armor_full.png" alt="Armadura" width="27" height="27" />{p!.armadura}</span>
          {/if}
        </div>
        {#if enPartida()}
          {#each HUECOS as s (s.h)}
            {@const o = porHueco.get(s.h)}
            {#if o}
              <button class="h" class:mano={p!.ranura === s.h} style:left="{s.x * 3}px" style:top="{s.y * 3}px" aria-label={o.nombre} data-obj={o.id} onclick={() => abre(o, 0)} oncontextmenu={(e) => { e.preventDefault(); abre(o, 1); }}
                use:ayuda={() => ({ titulo: o.nombre, mod: o.id.split(':')[0], pista: pistaObjeto() })}>
                <Icono clave={'i/' + o.id} tam={48} />{#if o.n > 1}<span class="n">{o.n}</span>{/if}
              </button>
            {/if}
          {/each}
        {/if}
      </div>
      {#if enPartida()}
        <div class="lado">
          <section class="panel">
            <dl>
              <dt>{p!.mundo.tipo === 'servidor' ? 'Servidor' : 'Mundo'}</dt><dd>{p!.mundo.nombre}</dd>
              <dt>Dimensión</dt><dd>{dimension(p!.dimension)}</dd>
              <dt>Posición</dt><dd>{p!.pos.map((x) => Math.round(x)).join(', ')}</dd>
              <dt>Misiones</dt><dd>{num(hechas().size)} completadas</dd>
            </dl>
          </section>
          {#if utiles.length}
            <section class="panel">
              <h2 class="titulo-panel">Tutoriales de lo que llevas</h2>
              {#each utiles as t (t!.id)}
                <button class="tut" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: t!.id }); }}><span class="hundido"><Icono clave={'t/' + t!.id} tam={32} /></span><span><b>{t!.nombre}</b><i>{t!.frase}</i></span></button>
              {/each}
            </section>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .aviso { max-width: 900px; margin: 0 auto 16px; }
  .cuerpo { display: flex; gap: 16px; justify-content: center; align-items: start; flex-wrap: wrap; }
  .inv { position: relative; width: 528px; height: 498px; background: url('http://icono.localhost/mc/gui/inventario.png') 0 0 / 528px 498px; image-rendering: pixelated; flex: none; }
  .apagado { filter: brightness(.55); }
  .negro { position: absolute; left: 78px; top: 24px; width: 147px; height: 210px; display: grid; justify-items: center; align-content: space-evenly; text-align: center; }
  .nom { max-width: 140px; overflow-wrap: anywhere; }
  .niv { font-size: 48px; line-height: 48px; color: #80ff20; text-shadow: 3px 3px 0 #203f08; }
  .arm { display: flex; align-items: center; gap: 8px; }
  .h { position: absolute; width: 48px; height: 48px; }
  .h:hover::after, .h:focus-visible::after { content: ''; position: absolute; inset: 0; background: rgb(255 255 255 / .45); }
  .mano { box-shadow: 0 0 0 3px #ffff55; }
  .n { position: absolute; right: -3px; bottom: -6px; font-size: 24px; line-height: 24px; color: #fff; text-shadow: 3px 3px 0 #3f3f3f; z-index: 1; }
  .lado { flex: 1; min-width: 320px; max-width: 520px; display: grid; gap: 8px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 20px; margin: 0; }
  dt { color: var(--panel-suave); }
  dd { margin: 0; color: #202020; overflow-wrap: anywhere; }
  .tut { display: flex; gap: 12px; align-items: center; width: 100%; padding: 3px; }
  .tut:hover { background: #ffffff70; }
  .tut .hundido { flex: none; }
  .tut span:last-child { min-width: 0; display: grid; }
  .tut b, .tut i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tut i { color: var(--panel-suave); }
</style>
