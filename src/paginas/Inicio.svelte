<script lang="ts">
  import { untrack } from 'svelte';
  import { api } from '../lib/api';
  import { datos, enPartida, hechas, ir, juego, marcas, tutorialDe } from '../lib/estado.svelte';
  import { fondo, fondoDe } from '../lib/fondos';
  import { num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Mision } from '../lib/tipos';
  import Icono from '../componentes/Icono.svelte';
  import Conectar from '../componentes/Conectar.svelte';
  import Texto from '../componentes/Texto.svelte';
  import { cazado, ORDEN, tocaAhora } from '../lib/caza/caza.svelte';
  import { CONCEPTOS, JEFES } from '../lib/fichas.svelte';
  import { GLIFOS, HECHIZOS } from '../lib/ars/ars.svelte';
  import Consejo from '../componentes/Consejo.svelte';
  import { cuantos, cumplido, ETAPAS, etapaActual, rutaAcabada } from '../lib/ruta.svelte';

  const FRASES = ['¡495 mods explicados!', '¡Ahora con tildes!', '¡Pica la uraninita con Silk Touch!', '¡El reactor de Powah no explota!', '¡Mira también JEI!', '¡Sin abrir la wiki!', '¡Hecho de bloques!', '¡Sube de World Tier!', '¡Un cofre no basta!', '¡Automatízalo todo!'];
  const frase = FRASES[Math.floor(Math.random() * FRASES.length)];

  let siguientes = $state<Mision[]>([]);
  const n = $derived(hechas().size);
  // Solo se vuelve a preguntar cuando cambian las misiones, no con cada novedad de la partida
  const sabe = $derived(enPartida() && !!datos.resumen && !!juego.partida?.misiones?.total);
  let estado = $state<'espera' | 'listo' | 'fallo'>('espera');
  let turno = 0;
  $effect(() => {
    n;
    const mio = ++turno;
    if (!sabe) { estado = 'espera'; return; }
    api.siguientes(untrack(() => [...hechas()]), 6).then((m) => { if (mio === turno) { siguientes = m; estado = 'listo'; } }).catch(() => { if (mio === turno) estado = 'fallo'; });
  });
  const toca = $derived(tocaAhora());
  const etapa = $derived(ETAPAS[etapaActual()]);
  const objetivo = $derived(etapa.objetivos.find((o) => !cumplido(o)));
  const capitulo = (id: string) => datos.capitulos.find((c) => c.id === id)?.titulo ?? '';
  const vistos = $derived(marcas.vistos.map(tutorialDe).filter((t) => !!t));
  // Lo primero que conviene leer; el resto de la categoría es para el final del juego
  const progresion = $derived(['progresion-de-atm10-que-hago-ahora', 'que-armas-y-armaduras-hacerse-progresion-de-equipo', 'dimensiones-por-orden-de-dificultad'].map(tutorialDe).filter((t) => !!t));
  const entra = (id: string) => { suena('pagina'); ir({ p: 'tutorial', id }); };
</script>

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={fondo('inicio')}></div>
  <div class="ancho">
    <header>
      <h1>Guía ATM10</h1>
      <span class="frase">{frase}</span>
    </header>

    <section class="ruta panel">
      <span class="hundido"><Icono clave={'i/' + (objetivo?.objeto ?? etapa.icono)} tam={64} /></span>
      <div class="que">
        <p class="et">Etapa {etapaActual() + 1} de {ETAPAS.length}: {etapa.nombre} · {cuantos(etapa)} de {etapa.objetivos.length}</p>
        {#if objetivo}<h2><Texto t={objetivo.texto} /></h2><p><Texto t={objetivo.porque} /></p>
        {:else if rutaAcabada()}<h2>¡Ruta terminada!</h2><p>{etapa.lista}</p>{/if}
      </div>
      <div class="bot">
        {#if objetivo?.tutorial && tutorialDe(objetivo.tutorial)}<button class="boton" onclick={() => entra(objetivo.tutorial!)}>Cómo se hace</button>{/if}
        <button class="boton" onclick={() => { suena('pagina'); ir({ p: 'ruta' }); }}>Ver la ruta</button>
      </div>
    </section>
    <Consejo />

    <div class="dos">
      {#if enPartida()}
        <section class="panel">
          <h2 class="titulo-panel">Misiones que puedes hacer ya</h2>
          <div class="pasos">
            {#each siguientes as m (m.id)}
              <button class="paso" onclick={() => { suena('clic'); ir({ p: 'misiones', capitulo: m.capitulo, mision: m.id }); }}>
                <span class="marco"><Icono clave={m.icono} tam={32} /></span>
                <span class="tx"><b>{m.titulo}</b><i>{capitulo(m.capitulo)}</i></span>
              </button>
            {:else}<p class="suave">{estado === 'fallo' ? 'No he podido leer las misiones. Vuelve a entrar en Inicio para reintentarlo.' : estado === 'listo' ? '¡No te queda ninguna misión por hacer!' : 'Esperando a que el servidor mande tus misiones…'}</p>{/each}
          </div>
        </section>
      {:else}
        <Conectar />
      {/if}
      <section class="panel">
        <h2 class="titulo-panel">{vistos.length ? 'Últimos que has leído' : 'Empieza por aquí'}</h2>
        <div class="pasos una">
          {#each (vistos.length ? vistos : progresion).slice(0, 3) as t (t!.id)}
            <button class="paso" onclick={() => entra(t!.id)}>
              <span class="hundido"><Icono clave={'t/' + t!.id} tam={32} /></span>
              <span class="tx"><b>{t!.nombre}</b><i>{t!.frase}</i></span>
            </button>
          {/each}
        </div>
      </section>
    </div>

    <button class="tema libro" style:--f={fondo('cat-herramientas')} onclick={() => { suena('pagina'); ir({ p: 'equipo' }); }}>
      <Icono clave="i/minecraft:armor_stand" tam={64} />
      <span><b>Armaduras y equipo</b><i>Monta tu armadura pieza a pieza y mira al momento qué da y qué hace. Con todas las del modpack</i></span>
      <span class="muestra">{#each ['allthemodium:unobtainium_helmet', 'allthearcanistgear:unobtainium_robes', 'mekanism:mekasuit_bodyarmor', 'minecraft:netherite_leggings', 'iceandfire:dragonsteel_fire_boots'] as o (o)}<Icono clave={'i/' + o} tam={48} />{/each}</span>
    </button>
    <button class="tema libro" style:--f={fondo('cat-dimensiones')} onclick={() => { suena('pagina'); ir({ p: 'caza', id: toca }); }}>
      <Icono clave="i/minecraft:netherite_sword" tam={64} />
      <span><b>Caza de bosses</b><i>En orden, uno por uno: qué llevar, cómo llegar y cómo matarlo.{#if toca} Te toca: {JEFES.find((j) => j.id === toca)?.nombre}{/if}</i></span>
      <span class="muestra">{#each ORDEN.filter((x) => !cazado(x)).slice(0, 5) as x (x)}<Icono clave={'i/' + JEFES.find((j) => j.id === x)!.icono} tam={48} />{/each}</span>
    </button>
    <button class="tema libro" style:--f={fondo('cat-dimensiones')} onclick={() => { suena('pagina'); ir({ p: 'bosses' }); }}>
      <Icono clave="i/minecraft:wither_skeleton_skull" tam={64} />
      <span><b>Bosses</b><i>{JEFES.length} fichas con su vida, su daño, sus ataques y qué sueltan</i></span>
      <span class="muestra">{#each JEFES.filter((j) => j.tipo === 'jefe').slice(0, 5) as j (j.id)}<Icono clave={'i/' + j.icono} tam={48} />{/each}</span>
    </button>
    <button class="tema libro" style:--f={fondo('cat-magia')} onclick={() => { suena('pagina'); ir({ p: 'hechizos' }); }}>
      <Icono clave="i/ars_nouveau:archmage_spell_book" tam={64} />
      <span><b>Hechizos de Ars Nouveau</b><i>{HECHIZOS.length} hechizos y {GLIFOS.length} glifos: qué hacen, su maná, su daño y dónde equiparlos</i></span>
      <span class="muestra">{#each ['spell_bow', 'wand', 'enchanters_sword', 'enchanters_mirror', 'spell_turret'] as o (o)}<Icono clave={'i/ars_nouveau:' + o} tam={48} />{/each}</span>
    </button>
    <button class="tema libro" style:--f={fondo('cat-rituales')} onclick={() => { suena('pagina'); ir({ p: 'encantamientos' }); }}>
      <Icono clave="i/minecraft:enchanting_table" tam={64} />
      <span><b>Encantamientos</b><i>Elige espada, pico, casco… y mira qué puedes ponerle y cuánto da cada nivel</i></span>
      <span class="muestra">{#each ['diamond_sword', 'bow', 'diamond_pickaxe', 'diamond_chestplate', 'shield'] as o (o)}<Icono clave={'i/minecraft:' + o} tam={48} />{/each}</span>
    </button>

    <button class="tema libro" style:--f={fondo('madera')} onclick={() => { suena('pagina'); ir({ p: 'glosario' }); }}>
      <Icono clave="i/minecraft:knowledge_book" tam={64} />
      <span><b>¿Cómo se hace?</b><i>{CONCEPTOS.length} cosas que no tienen receta: máquinas que se montan, rituales, dimensiones, estructuras y unidades</i></span>
      <span class="muestra">{#each CONCEPTOS.filter((_, i) => i % Math.ceil(CONCEPTOS.length / 5) === 0) as c (c.id)}<Icono clave={'i/' + c.icono} tam={48} />{/each}</span>
    </button>

    <h2 class="sombra cab">Elige un tema</h2>
    <div class="temas">
      {#each datos.categorias as c, i (c.id)}
        <button class="tema entra" style:--f={fondoDe(c.id)} style:animation-delay="{i * 18}ms" onclick={() => { suena('cofre'); ir({ p: 'mods', categoria: c.id }); }}>
          <Icono clave={c.icono} tam={64} />
          <span><b>{c.nombre}</b><i>{c.total} {c.total === 1 ? 'tutorial' : 'tutoriales'}</i></span>
        </button>
      {/each}
    </div>
    {#if datos.resumen}
      <p class="pie">{num(datos.resumen.mods)} mods · {num(datos.resumen.tutoriales)} tutoriales · {num(datos.resumen.objetos)} objetos · {num(datos.resumen.recetas)} recetas · {num(datos.resumen.misiones)} misiones</p>
    {/if}
  </div>
</div>

<style>
  header { position: relative; display: grid; place-items: center; padding: 24px 0 44px; }
  h1 { font-size: 88px; line-height: 88px; font-weight: 700; color: #cfcfcf; letter-spacing: -2px; text-transform: uppercase;
    text-shadow: 0 -2px 0 #f4f4f4, 0 4px 0 #8c8c8c, 0 8px 0 #6b6b6b, 0 12px 0 #4a4a4a, 0 16px 0 #2e2e2e, 4px 18px 0 #000, -4px 18px 0 #000, 0 22px 18px rgb(0 0 0 / .6); }
  .frase { position: absolute; left: calc(50% + 330px); top: 92px; translate: -50% 0; color: var(--amarillo); text-shadow: 2px 2px 0 #3f3f00; rotate: -14deg; animation: late .9s ease-in-out 12 alternate; white-space: nowrap; }
  @keyframes late { to { scale: 1.07; } }
  .ruta { display: flex; align-items: center; gap: 16px; }
  .ruta .hundido { flex: none; }
  .que { flex: 1; min-width: 0; }
  .que h2 { font-size: 24px; line-height: 32px; color: #202020; }
  .et { color: #1d5c1d; }
  .bot { display: grid; gap: 4px; flex: none; }
  .dos { margin-top: 12px; display: grid; grid-template-columns: 3fr 2fr; gap: 12px; align-items: stretch; }
  .pasos { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 8px; padding: 4px 0; }
  .una { grid-template-columns: 1fr; }
  .paso { display: flex; align-items: center; gap: 12px; padding: 4px; min-width: 0; }
  .paso:hover { background: #ffffff70; }
  .tx { min-width: 0; display: grid; }
  .tx b, .tx i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx i { color: var(--panel-suave); }
  .marco { width: 52px; height: 52px; flex: none; display: grid; place-items: center; background: url('http://icono.localhost/mc/gui/advancements/task_frame_unobtained.png') 0 0 / 52px; image-rendering: pixelated; }
  .paso:hover .marco { background-image: url('http://icono.localhost/mc/gui/advancements/task_frame_obtained.png'); }
  .hundido { flex: none; }
  .suave { color: var(--panel-suave); }
  .cab { padding: 24px 0 8px; font-size: 24px; line-height: 32px; }
  .temas { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; }
  .tema { position: relative; display: flex; align-items: center; gap: 16px; padding: 12px 16px; min-height: 96px; text-shadow: var(--sombra); outline: 2px solid #000; outline-offset: -2px;
    background: linear-gradient(90deg, rgb(0 0 0 / .8), rgb(0 0 0 / .42)), var(--f) 0 0 / 64px; image-rendering: pixelated; box-shadow: inset 4px 4px 0 #ffffff38, inset -4px -4px 0 #00000070; }
  .tema:hover, .tema:focus-visible { background: linear-gradient(90deg, rgb(0 0 0 / .62), rgb(0 0 0 / .12)), var(--f) 0 0 / 64px; outline-color: #fff; }
  .tema:hover :global(img) { scale: 1.08; }
  .tema span { display: grid; min-width: 0; }
  .tema b { font-weight: 400; }
  .tema i { font-style: normal; color: #c9c9c9; }
  .tema:hover b { color: #ffffa0; }
  .libro { width: 100%; margin-top: 12px; box-shadow: inset 4px 4px 0 #c77dff90, inset -4px -4px 0 #3c0a5cc0; }
  .libro b { font-size: 24px; line-height: 32px; color: #e3b3ff; }
  .tema .muestra { display: flex; gap: 12px; margin-left: auto; flex: none; }
  .pie { padding-top: 20px; color: #8f8f8f; text-align: center; }
  @media (max-width: 1060px) { .tema .muestra { display: none; } .pasos { grid-template-columns: 1fr; } .paso:nth-child(n + 4) { display: none; } h1 { font-size: 72px; } }
</style>
