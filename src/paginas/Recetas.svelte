<script lang="ts">
  import { api } from '../lib/api';
  import { ajustarRuta, enPartida, globoObjeto, ir, juego, legible, nombreMod, recordar, tengo, tutorialDe } from '../lib/estado.svelte';
  import { fondo } from '../lib/fondos';
  import { alVer, ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Objeto, ObjetoDetalle, Receta as TReceta, Sitio } from '../lib/tipos';
  import Icono from '../componentes/Icono.svelte';
  import Origen from '../componentes/Origen.svelte';
  import Receta from '../componentes/Receta.svelte';

  let { id, rol }: { id?: string; rol: 0 | 1 } = $props();

  // ---------- Objeto elegido y sus recetas ----------
  const TANDA = 16;
  let obj = $state.raw<ObjetoDetalle | null>(null);
  let recetas = $state.raw<TReceta[]>([]);
  let sitios = $state.raw<Sitio[]>([]);
  let total = $state(0);
  let cargando = $state(false);
  let fallo = $state(false), desconocido = $state(false), intento = $state(0);
  let panel = $state<HTMLElement>();
  let turno = 0;
  $effect(() => {
    const x = id, r = rol, mio = ++turno;
    intento;
    recetas = []; sitios = []; total = 0; cargando = true; fallo = desconocido = false;
    if (!x) { obj = null; cargando = false; return; }
    api.objeto(x).then((o) => { if (mio === turno) { obj = o; desconocido = !o; } }).catch(() => { if (mio === turno) { obj = null; fallo = true; } });
    if (r === 0) api.origen(x).then((o) => { if (mio === turno) sitios = o?.lista ?? []; }).catch(() => {});
    api.recetas(x, r, 0, TANDA).then((d) => { if (mio !== turno) return; recetas = d.filas; total = d.total; cargando = false; panel?.scrollTo(0, 0); }).catch(() => { if (mio === turno) { cargando = false; fallo = true; } });
  });
  async function mas() {
    if (!id || recetas.length >= total) return false;
    if (cargando) return true;
    cargando = true;
    const mio = turno;
    const d = await api.recetas(id, rol, recetas.length, TANDA).catch(() => null);
    if (mio !== turno) return true;
    if (d) recetas = [...recetas, ...d.filas];
    cargando = false;
    return !!d?.filas.length;
  }
  const tutorial = $derived(tutorialDe(obj?.tutorial ?? ''));

  // ---------- Lista de objetos, a la derecha como en JEI ----------
  const PAG = 240;
  const antes: string | undefined = recordar((): string => q);
  let q = $state(antes ?? '');
  let objetos = $state.raw<Objeto[]>([]);
  let cuantos = $state(0);
  let turnoLista = 0, pidiendo = false;
  $effect(() => {
    const t = q.trim(), mio = ++turnoLista;
    const espera = setTimeout(async () => {
      pidiendo = true;
      // «@mekanism» filtra por mod, igual que en JEI
      const m = t.match(/^@(\S+)\s*(.*)$/);
      const d = await api.objetos({ q: (m ? m[2] : t) || undefined, modId: m?.[1], desde: 0, cuantos: PAG }).catch(() => null);
      pidiendo = false;
      if (d && mio === turnoLista) { objetos = d.filas; cuantos = d.total; }
    }, t ? 70 : 0);
    return () => clearTimeout(espera);
  });
  async function masObjetos() {
    if (objetos.length >= cuantos) return false;
    if (pidiendo) return true;
    pidiendo = true;
    const mio = turnoLista, t = q.trim(), m = t.match(/^@(\S+)\s*(.*)$/);
    const d = await api.objetos({ q: (m ? m[2] : t) || undefined, modId: m?.[1], desde: objetos.length, cuantos: PAG }).catch(() => null);
    pidiendo = false;
    if (mio !== turnoLista) return true;
    if (d) objetos = [...objetos, ...d.filas];
    return !!d?.filas.length;
  }
  const abre = (x: string, r: 0 | 1) => { suena('clic'); ir({ p: 'recetas', id: x, rol: r }); };
  const encima = $derived([...new Map((juego.partida?.inventario ?? []).map((o) => [o.id, o])).values()]);
</script>

{#snippet nose()}
  <div class="panel vacio" role="alert"><p>No he podido leer las recetas.</p><button class="boton" onclick={() => { suena('clic'); intento++; }}>Reintentar</button></div>
{/snippet}

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('piedra')}></div>
  <div class="cuerpo">
    <section class="visor" data-sitio bind:this={panel}>
      {#if id && obj}
        <header class="panel">
          <div class="hundido" data-obj={id}><Icono clave={'i/' + id} tam={64} /></div>
          <div class="nom">
            <h1>{obj.nombre}</h1>
            <p>{nombreMod(obj.mod)}{#if tengo(id)} · <span class="tengo">llevas {num(tengo(id))}</span>{/if}</p>
          </div>
          {#if tutorial}
            <button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: tutorial.id }); }}><Icono clave={'t/' + tutorial.id} tam={24} />Tutorial</button>
          {/if}
        </header>
        <div class="roles">
          <button class="boton" class:activo={rol === 0} onclick={() => { suena('clic'); ajustarRuta({ p: 'recetas', id, rol: 0 }); }}>Cómo se hace ({num(obj.hace)})</button>
          <button class="boton" class:activo={rol === 1} onclick={() => { suena('clic'); ajustarRuta({ p: 'recetas', id, rol: 1 }); }}>Para qué sirve ({num(obj.usos)})</button>
        </div>
        {#if rol === 0 && sitios.length && !cargando}
          <section class="panel sale"><h2>{total ? 'También se consigue así' : 'No se fabrica. Se consigue así'}</h2><Origen lista={sitios} maximo={total ? 3 : 12} /></section>
        {/if}
        <div class="recetas">
          {#each recetas as r (r.id)}<Receta {r} />{/each}
        </div>
        {#if recetas.length < total}<div class="fin" use:alVer={mas}></div>{/if}
        {#if fallo}
          {@render nose()}
        {:else if !total && !cargando && !sitios.length}
          <div class="panel vacio">
            <p>{rol === 0 ? 'No se fabrica.' : 'No se usa en ninguna receta.'}</p>
            <p class="suave">{rol === 0 ? 'No sale en ningún botín, mena ni misión del modpack: puede que no se consiga jugando.' : 'Es un producto final o se usa de otra forma.'}{#if tutorial}{' '}Mira el tutorial para saberlo.{/if}</p>
          </div>
        {/if}
      {:else if id && fallo}
        {@render nose()}
      {:else if id && desconocido}
        <div class="panel hola">
          <div class="hundido"><Icono clave={'i/' + id} tam={64} /></div>
          <div><h1>{legible(id)}</h1><p class="suave">No está en los datos de la guía. Si has actualizado ATM10, entra en Ajustes y pulsa «Preparar otra vez».</p><button class="boton" onclick={() => { suena('clic'); ir({ p: 'ajustes' }); }}>Abrir Ajustes</button></div>
        </div>
      {:else if !id}
        <div class="panel hola">
          <div class="hundido"><Icono clave="i/minecraft:crafting_table" tam={64} /></div>
          <div>
            <h1>Elige un objeto</h1>
            <p class="suave">Búscalo a la derecha. Clic para ver cómo se hace y clic derecho para ver para qué sirve. Las recetas ya llevan los cambios de ATM10.</p>
          </div>
        </div>
        {#if enPartida() && encima.length}
          <h2 class="sombra">Lo que llevas encima</h2>
          <div class="panel bolsa">
            {#each encima as o (o.id)}
              <button class="obj" data-obj={o.id} onclick={() => abre(o.id, 0)} oncontextmenu={(e) => { e.preventDefault(); abre(o.id, 1); }} use:ayuda={() => globoObjeto(o.id, o.nombre)}><Icono clave={'i/' + o.id} tam={48} /></button>
            {/each}
          </div>
        {/if}
      {/if}
    </section>

    <aside>
      <div class="pie">
        <input class="campo" bind:value={q} placeholder="Buscar, o @mod" aria-label="Buscar objeto" spellcheck="false" />
        <span class="sombra">{num(cuantos)} objetos</span>
      </div>
      <div class="rej" role="list" data-sitio>
        {#each objetos as o (o.id)}
          <button class="obj" class:sel={o.id === id} data-obj={o.id} aria-label={o.nombre} onclick={() => abre(o.id, 0)} oncontextmenu={(e) => { e.preventDefault(); abre(o.id, 1); }} use:ayuda={() => globoObjeto(o.id, o.nombre)}>
            <Icono clave={'i/' + o.id} tam={32} />
          </button>
        {/each}
        {#if objetos.length < cuantos}<div class="fin" use:alVer={masObjetos}></div>{/if}
        {#if !objetos.length && q.trim()}<p class="nada">Ningún objeto se llama así. Prueba con el nombre en inglés.</p>{/if}
      </div>
    </aside>
  </div>
</div>

<style>
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: grid; grid-template-columns: minmax(0, 1fr) clamp(300px, 34vw, 520px); }
  .visor { overflow: auto; padding: 24px 20px calc(var(--hud) + 16px) 28px; }
  header { display: flex; align-items: center; gap: 16px; }
  .nom { flex: 1; min-width: 0; }
  h1 { font-size: 24px; line-height: 32px; color: #202020; overflow-wrap: anywhere; }
  h2 { font-size: 16px; padding: 20px 0 6px; }
  .nom p { color: #2f3fb0; }
  .tengo { color: #1d6b1d; }
  .sale { margin-bottom: 8px; padding-bottom: 8px; }
  .sale h2 { padding: 4px 0 6px; color: #202020; }
  .roles { display: flex; gap: 4px; padding: 8px 0; flex-wrap: wrap; }
  .recetas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(390px, 100%), 1fr)); gap: 8px; align-items: start; }
  .fin { height: 1px; grid-column: 1 / -1; }
  .vacio, .hola { padding: 12px 16px; }
  .hola { display: flex; gap: 20px; align-items: center; }
  .hola .hundido { flex: none; }
  .suave { color: var(--panel-suave); max-width: 64ch; }
  .bolsa { display: flex; flex-wrap: wrap; }

  aside { display: flex; flex-direction: column; min-height: 0; background: rgb(0 0 0 / .42); border-left: 2px solid #000; padding: 8px 0 calc(var(--hud) - 22px) 8px; }
  .rej { flex: 1; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, 40px); grid-auto-rows: 40px; justify-content: center; align-content: start; }
  .obj { display: grid; place-items: center; padding: 4px; }
  .obj:hover, .obj:focus-visible { background: rgb(255 255 255 / .3); outline: 0; }
  .sel { box-shadow: inset 0 0 0 2px #fff; }
  .pie { display: flex; align-items: center; gap: 12px; padding: 0 14px 8px 0; }
  .pie .campo { flex: 1; min-width: 0; }
  .pie span { white-space: nowrap; color: var(--gris); }
  .vacio .boton, .hola .boton { margin-top: 8px; }
  @media (max-width: 1160px) { .pie { display: block; } .pie span { display: block; padding-top: 4px; } }
  .nada { grid-column: 1 / -1; color: var(--gris); padding: 16px; }
</style>
