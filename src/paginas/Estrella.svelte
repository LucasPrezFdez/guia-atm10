<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { api } from '../lib/api';
  import { ajustes, alternarObtenido, avisar, enPartida, ir, marcas, nombre, recordar, tengo } from '../lib/estado.svelte';
  import { fondo } from '../lib/fondos';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Receta as TReceta, Sitio } from '../lib/tipos';
  import Icono from '../componentes/Icono.svelte';
  import Origen from '../componentes/Origen.svelte';
  import Receta from '../componentes/Receta.svelte';

  const RAIZ = 'allthetweaks:atm_star';
  type Nodo = { ruta: string; id: string; pide: number; nivel: number; hijos: Nodo[] | null; abierto: boolean; fallo?: boolean; recetas: TReceta[]; total: number; ver: number; padre: Nodo | null };
  const nuevo = (id: string, pide: number, padre: Nodo | null): Nodo => ({ ruta: (padre ? padre.ruta + '>' : '') + id, id, pide, nivel: padre ? padre.nivel + 1 : 0, hijos: null, abierto: false, recetas: [], total: 0, ver: 0, padre });
  type Memoria = { raiz: Nodo; sel: string };
  const antes: Memoria | undefined = recordar((): Memoria => ({ raiz, sel }));
  let raiz = $state<Nodo>(antes?.raiz ?? nuevo(RAIZ, 1, null));
  let sel = $state(antes?.sel ?? '');
  let cargando = $state(true);

  /** Evita recetas que dan vueltas: deshacer bloques o pedir lo mismo que se fabrica */
  function elige(l: TReceta[], n: Nodo) {
    const padres = new Set<string>();
    for (let x: Nodo | null = n; x; x = x.padre) padres.add(x.id);
    const i = l.findIndex((r) => !r.entradas.some((h) => h?.o?.some((o) => padres.has(o))) && r.entradas.filter(Boolean).length > 1);
    return i < 0 ? 0 : i;
  }
  function desglosa(n: Nodo) {
    const r = n.recetas[n.ver];
    if (!r) { n.hijos = []; return; }
    const da = r.salidas.find((h) => h?.o?.includes(n.id))?.n ?? 1, veces = Math.ceil(n.pide / da);
    const suma = new Map<string, number>();
    for (const h of r.entradas) { const id = h?.o?.[0]; if (id && !h?.c) suma.set(id, (suma.get(id) ?? 0) + (h?.n ?? 1)); }
    n.hijos = [...suma].map(([id, c]) => nuevo(id, c * veces, n));
  }
  async function abre(n: Nodo, abrir = !n.abierto) {
    if (!n.hijos) {
      const d = await api.recetas(n.id, 0, 0, 12).catch(() => null);
      n.fallo = !d;
      if (!d) return;
      n.recetas = d.filas; n.total = d.total; n.ver = elige(n.recetas, n);
      desglosa(n);
    }
    n.abierto = abrir && !!n.hijos?.length;
  }
  onMount(async () => {
    if (antes?.raiz.hijos) { cargando = false; return; }
    await abre(raiz, true); cargando = false; sel = raiz.hijos?.[0]?.ruta ?? raiz.ruta; const n = busca(sel); if (n) await abre(n, false);
    await tick();
    // Se empieza con la Star a la vista, en el centro de sus piezas
    tabla?.scrollTo(0, Math.max(0, (sitio.m.get(raiz.ruta)?.y ?? 0) - (tabla.clientHeight - 150) / 2 + 50));
  });

  const lista = $derived.by(() => { const l: Nodo[] = []; const r = (n: Nodo) => { l.push(n); if (n.abierto) n.hijos?.forEach(r); }; r(raiz); return l; });
  const busca = (ruta: string) => lista.find((n) => n.ruta === ruta);
  const nodo = $derived(busca(sel));
  // Lo que no se fabrica enseña de dónde sale
  let sitios = $state.raw<Sitio[]>([]);
  $effect(() => {
    const id = nodo?.id;
    let vale = true;
    sitios = [];
    if (id) api.origen(id).then((o) => { if (vale) sitios = o?.lista ?? []; }).catch(() => {});
    return () => { vale = false; };
  });
  const listo = (n: Nodo) => marcas.obtenidos.includes(n.id) || tengo(n.id) >= n.pide;

  // ---------- Dibujo del árbol: cada hoja ocupa una fila y el padre se centra ----------
  const PX = 330, PY = 62;
  const sitio = $derived.by(() => {
    const m = new Map<string, { x: number; y: number }>();
    let fila = 0;
    const pon = (n: Nodo): number => {
      let y: number;
      if (n.abierto && n.hijos?.length) { const ys = n.hijos.map(pon); y = (ys[0] + ys.at(-1)!) / 2; } else y = fila++ * PY;
      m.set(n.ruta, { x: n.nivel * PX, y });
      return y;
    };
    pon(raiz);
    return { m, alto: fila * PY, ancho: (Math.max(...lista.map((n) => n.nivel)) + 1) * PX };
  });
  const lineas = $derived(lista.filter((n) => n.padre && sitio.m.has(n.ruta)).map((n) => {
    const a = sitio.m.get(n.padre!.ruta)!, b = sitio.m.get(n.ruta)!, mx = b.x - 24;
    return { d: `M${a.x + 52} ${a.y + 26}H${mx}V${b.y + 26}H${b.x}`, ok: listo(n) };
  }));

  const piezas = $derived(raiz.hijos ?? []);
  const hechasN = $derived(piezas.filter(listo).length);

  async function pulsa(n: Nodo) {
    suena('clic');
    sel = n.ruta;
    if (n !== raiz || n.fallo) await abre(n);
    await tick();
  }
  function marca(n: Nodo) {
    const antes = marcas.obtenidos.includes(n.id);
    alternarObtenido(n.id);
    if (!antes) { suena('orbe'); avisar({ titulo: n === raiz ? '¡La has conseguido!' : '¡Pieza conseguida!', texto: nombre(n.id), icono: 'i/' + n.id }); }
    else suena('clic');
  }
  function otra(n: Nodo, paso: number) { suena('clic'); n.ver = (n.ver + paso + n.recetas.length) % n.recetas.length; const ab = n.abierto; desglosa(n); n.abierto = ab && !!n.hijos?.length; }

  // Arrastrar el fondo para moverse
  let tabla: HTMLElement;
  let ar: { x: number; y: number; l: number; t: number } | null = null;
  const baja = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; ar = { x: e.clientX, y: e.clientY, l: tabla.scrollLeft, t: tabla.scrollTop }; tabla.setPointerCapture(e.pointerId); };
  const mueve = (e: PointerEvent) => { if (ar) { tabla.scrollLeft = ar.l - (e.clientX - ar.x); tabla.scrollTop = ar.t - (e.clientY - ar.y); } };
</script>

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('cat-progresion')}></div>
  <div class="cuerpo">
    <section class="izq">
      <header class="sombra">
        <h1>ATM Star</h1>
        {#if piezas.length}
          <span class="barra"><i style:width="{(hechasN / piezas.length) * 100}%"></i></span>
          <span>{hechasN} de {piezas.length} piezas</span>
        {/if}
        <button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: 'atm-star-paso-a-paso' }); }}>Leer el tutorial</button>
      </header>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="tabla" data-sitio bind:this={tabla} onpointerdown={baja} onpointermove={mueve} onpointerup={() => (ar = null)}>
        <div class="arbol" style:width="{sitio.ancho}px" style:height="{sitio.alto + 180}px">
          <svg width={sitio.ancho} height={sitio.alto + 20} shape-rendering="crispEdges">
            {#each lineas as l}<path d={l.d} class="fuera" />{/each}
            {#each lineas as l}<path d={l.d} class:ok={l.ok} />{/each}
          </svg>
          {#each lista as n (n.ruta)}
            {@const p = sitio.m.get(n.ruta)!}
            <button class="nodo" class:sel={sel === n.ruta} class:listo={listo(n)} style:translate="{p.x}px {p.y}px" aria-expanded={n.abierto} data-obj={n.id} onclick={() => pulsa(n)} use:ayuda={() => ({ titulo: nombre(n.id) || '…', color: listo(n) ? 'var(--verde)' : undefined, lineas: [`Necesitas ${num(n.pide)}`, ...(tengo(n.id) ? [`Llevas ${num(tengo(n.id))}`] : [])], mod: n.id.split(':')[0], pista: `${n.abierto ? 'Clic: plegar' : 'Clic: ver de qué se hace'} · ${ajustes.teclaNombre}: ver el crafteo` })}>
              <span class="marco" class:raiz={n === raiz}><Icono clave={'i/' + n.id} tam={32} /></span>
              <span class="tx"><b>{nombre(n.id)}</b><i>{num(n.pide)}{enPartida() && tengo(n.id) ? `, llevas ${num(tengo(n.id))}` : ''}</i></span>
            </button>
          {/each}
        </div>
        {#if !cargando && !piezas.length}<p class="panel nada">{raiz.fallo ? 'No he podido leer las recetas. Pulsa la ATM Star para reintentarlo.' : 'No encuentro la receta de la ATM Star en los datos.'}</p>{/if}
      </div>
    </section>
    {#if nodo}
      <aside>
        <div class="panel">
          <div class="ficha"><div class="hundido" data-obj={nodo.id}><Icono clave={'i/' + nodo.id} tam={48} /></div><div><h2>{nombre(nodo.id)}</h2><p>Necesitas {num(nodo.pide)}{enPartida() ? `, llevas ${num(tengo(nodo.id))}` : ''}</p></div></div>
          <div class="acc">
            <button class="boton" class:activo={marcas.obtenidos.includes(nodo.id)} onclick={() => marca(nodo)}>{marcas.obtenidos.includes(nodo.id) ? 'Conseguido' : 'Ya lo tengo'}</button>
            <button class="boton" onclick={() => { suena('clic'); ir({ p: 'recetas', id: nodo.id, rol: 0 }); }}>Ver recetas</button>
          </div>
        </div>
        {#if sitios.length}<div class="panel"><h2>{nodo.recetas.length ? 'También se consigue así' : 'Se consigue así'}</h2><Origen lista={sitios} maximo={nodo.recetas.length ? 2 : 6} /></div>{/if}
        {#if nodo.recetas[nodo.ver]}
          <Receta r={nodo.recetas[nodo.ver]} />
          {#if nodo.recetas.length > 1}
            <div class="otras sombra"><button class="boton" onclick={() => otra(nodo, -1)} aria-label="Receta anterior">&lt;</button><span>Receta {nodo.ver + 1} de {nodo.recetas.length}</span><button class="boton" onclick={() => otra(nodo, 1)} aria-label="Receta siguiente">&gt;</button></div>
          {/if}
        {:else if nodo.fallo}
          <div class="panel"><p class="suave">No he podido leer su receta. Púlsalo otra vez para reintentarlo.</p></div>
        {:else if nodo.hijos && !sitios.length}
          <div class="panel"><p class="suave">No se fabrica: se consigue en el mundo, en una misión o derrotando a algo.</p></div>
        {/if}
      </aside>
    {/if}
  </div>
</div>

<style>
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: flex; }
  .izq { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; gap: 16px; padding: 14px 20px; background: rgb(0 0 0 / .5); border-bottom: 2px solid #000; flex-wrap: wrap; }
  h1 { font-size: 32px; line-height: 40px; color: var(--amarillo); text-shadow: 3px 3px 0 #3f3f15; }
  header .boton { margin-left: auto; }
  .barra { width: 220px; height: 10px; background: #1d2a12; box-shadow: 0 0 0 2px #000; }
  .barra i { display: block; height: 100%; background: linear-gradient(#b6f26c 50%, #6fb32c 0); transition: width .4s steps(8); }
  .tabla { flex: 1; overflow: auto; padding: 24px 24px 0; cursor: grab; }
  .tabla:active { cursor: grabbing; }
  .arbol { position: relative; min-width: 100%; }
  svg { position: absolute; left: 0; top: 0; overflow: visible; }
  path { fill: none; stroke: #fff; stroke-width: 2; }
  path.ok { stroke: #ffd34d; }
  path.fuera { stroke: #000; stroke-width: 6; }
  .nodo { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 4px; width: 296px; text-shadow: var(--sombra); transition: translate .18s steps(6); }
  .marco { position: relative; width: 52px; height: 52px; flex: none; display: grid; place-items: center; background: url('http://icono.localhost/mc/gui/advancements/task_frame_unobtained.png') 0 0 / 52px; image-rendering: pixelated; }
  .raiz { background-image: url('http://icono.localhost/mc/gui/advancements/challenge_frame_unobtained.png'); }
  .listo .marco { background-image: url('http://icono.localhost/mc/gui/advancements/task_frame_obtained.png'); }
  .listo .raiz { background-image: url('http://icono.localhost/mc/gui/advancements/challenge_frame_obtained.png'); }
  .nodo:hover .marco { filter: brightness(1.2); }
  /* Fondo opaco, como los rótulos de los logros: tapa la línea que pasa por detrás */
  .tx { min-width: 0; display: grid; text-align: left; background: #101c20; padding: 2px 10px 3px 8px; box-shadow: 0 0 0 2px #000; }
  .nodo:hover .tx { background: #1b2f35; }
  .tx b, .tx i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx b { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; line-height: 18px; }
  .tx i { color: #b8b8b8; line-height: 20px; }
  .sel .tx b { color: #ffffa0; }
  .listo .tx b { color: var(--verde); }
  .sel .marco::after { content: ''; position: absolute; inset: -4px; border: 2px solid #ffffa0; }
  aside { width: 400px; flex: none; overflow: auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: start; padding: 8px 8px calc(var(--hud) + 8px); background: rgb(0 0 0 / .4); border-left: 2px solid #000; }
  .ficha { display: flex; gap: 12px; align-items: center; }
  .ficha .hundido { flex: none; }
  h2 { font-size: 16px; line-height: 24px; color: #202020; }
  .ficha p, .suave { color: var(--panel-suave); }
  .acc { display: flex; gap: 4px; padding-top: 8px; }
  .acc .boton { flex: 1; min-width: 0; padding-inline: 4px; }
  .otras { display: flex; align-items: center; justify-content: space-between; }
  .nada { max-width: 460px; padding: 12px; }
  @media (max-width: 1160px) { aside { width: 340px; } }
</style>
