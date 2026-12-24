<script lang="ts">
  import { untrack } from 'svelte';
  import { api, icono } from '../lib/api';
  import { ajustarRuta, datos, enPartida, globo, hechas, ir, recordar, tutorialDe } from '../lib/estado.svelte';
  import { fondo } from '../lib/fondos';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Capitulo, Mision, Paso } from '../lib/tipos';
  import Icono from '../componentes/Icono.svelte';
  import Texto from '../componentes/Texto.svelte';
  import Ranura from '../componentes/Ranura.svelte';

  let { capitulo, mision }: { capitulo?: string; mision?: string } = $props();

  /** Capítulo principal por el que vas: el primero con menos del 80 % hecho, que siempre queda algo opcional por detrás */
  const enCurso = $derived.by(() => {
    const grupo = datos.capitulos.find((c) => c.grupo)?.grupo, l = datos.capitulos.filter((c) => c.grupo === grupo);
    return untrack(() => (hechas().size ? (l.find((c) => hechasDe(c) < c.total * 0.8) ?? l.at(-1)) : l[0]));
  });
  const cap = $derived(datos.capitulos.find((c) => c.id === capitulo) ?? enCurso ?? datos.capitulos[0]);
  let filas = $state.raw<Mision[]>([]);
  let cargado = $state('');
  const porId = $derived(new Map(filas.map((m) => [m.id, m])));
  /** El juego esconde algunas: cuentan para el total, pero no salen en el mapa */
  const visibles = $derived(filas.filter((m) => !m.invisible));
  const elegida = $derived(mision ? (porId.get(mision) ?? null) : null);
  const grupos = $derived.by(() => {
    const g: { nombre: string; caps: Capitulo[] }[] = [];
    for (const c of datos.capitulos) { if (g.at(-1)?.nombre !== c.grupo) g.push({ nombre: c.grupo, caps: [] }); g.at(-1)!.caps.push(c); }
    return g;
  });
  const hechasDe = (c: Capitulo) => { const h = hechas(); let n = 0; for (const m of c.misiones) if (h.has(m)) n++; return n; };

  $effect(() => {
    const c = cap?.id;
    if (!c || c === cargado) return;
    api.misiones(c).then((m) => { if (cap?.id !== c) return; filas = m; cargado = c; colocado = false; }).catch(() => {});
  });

  // ---------- Mapa ----------
  const U = 46; // píxeles por casilla con la escala a 1
  let lienzo = $state<HTMLCanvasElement>();
  let an = $state(0), al = $state(0);
  let ox = 0, oy = 0, esc = 1;
  const antes = recordar(() => ({ cap: cargado, ox, oy, esc, an, al }));
  let colocado = false, anAntes = 0, alAntes = 0;
  let sobre: Mision | null = null;
  const imagenes = new Map<string, HTMLImageElement>();
  let pedido = 0;
  const repinta = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pinta(); }); };
  function imagen(clave: string) {
    let i = imagenes.get(clave);
    if (!i) { i = new Image(); i.onload = repinta; i.src = icono(clave); imagenes.set(clave, i); }
    return i.complete && i.naturalWidth ? i : null;
  }
  // Hueco que tapan el rótulo de arriba y la barra rápida de abajo
  const ARRIBA = 64, ABAJO = 150;
  function encaja(entero = false) {
    if (!filas.length || !an) return;
    const foco = mision && !entero ? porId.get(mision) : null;
    const im = cap?.imagenes ?? [];
    const xs = [...filas.map((m) => m.x), ...im.flatMap((i) => [i.x - i.w / 2 + 1, i.x + i.w / 2 - 1])];
    const ys = [...filas.map((m) => m.y), ...im.flatMap((i) => [i.y - i.h / 2 + 1, i.y + i.h / 2 - 1])];
    const x0 = Math.min(...xs) - 1.5, x1 = Math.max(...xs) + 1.5, y0 = Math.min(...ys) - 1.5, y1 = Math.max(...ys) + 1.5;
    const alto = al - ARRIBA - ABAJO, medio = ARRIBA + alto / 2;
    esc = Math.max(0.35, Math.min(1.5, an / ((x1 - x0) * U), alto / ((y1 - y0) * U)));
    if (foco) { esc = Math.max(esc, 1); ox = an / 2 - foco.x * U * esc; oy = medio - foco.y * U * esc; }
    else { ox = an / 2 - ((x0 + x1) / 2) * U * esc; oy = medio - ((y0 + y1) / 2) * U * esc; }
    repinta();
  }
  /** Mueve lo justo para que una misión se vea entera */
  function asegura(m: Mision) {
    const x = ox + m.x * U * esc, y = oy + m.y * U * esc, r = Math.max(48, (m.tam || 1) * U * esc);
    ox += Math.max(0, r - x) - Math.max(0, x - (an - r));
    oy += Math.max(0, ARRIBA + r - y) - Math.max(0, y - (al - ABAJO - r));
    repinta();
  }
  // El mapa solo se encaja al abrir un capítulo; después manda el jugador. Si cambia el hueco (la ficha, la ventana) se conserva el centro
  $effect(() => {
    const a = an, b = al, c = cargado;
    if (!c || !a) return;
    untrack(() => {
      if (!colocado) {
        if (antes?.cap === c && !anAntes) { ({ ox, oy, esc } = antes); ox += (a - antes.an) / 2; oy += (b - antes.al) / 2; repinta(); }
        else encaja();
        colocado = true;
      } else { ox += (a - anAntes) / 2; oy += (b - alAntes) / 2; if (elegida) asegura(elegida); repinta(); }
      anAntes = a; alAntes = b;
    });
  });
  $effect(() => { const m = elegida; untrack(() => { if (m && colocado) asegura(m); }); });
  $effect(() => { hechas(); enPartida(); elegida; repinta(); });

  type Estado = 'hecha' | 'abierta' | 'cerrada';
  function estado(m: Mision): Estado {
    const h = hechas();
    if (h.has(m.id)) return 'hecha';
    if (!enPartida()) return 'abierta';
    const d = m.deps;
    if (!d.length) return 'abierta';
    const alguna = /one|any/i.test(m.modo_deps);
    return (alguna ? d.some((x) => h.has(x)) : d.every((x) => h.has(x))) ? 'abierta' : 'cerrada';
  }
  const COLOR: Record<Estado, [string, string]> = { hecha: ['#2c6b23', '#7dff5c'], abierta: ['#454a55', '#e8e8e8'], cerrada: ['#1f2126', '#5b5f68'] };

  function forma(c: CanvasRenderingContext2D, f: string, x: number, y: number, r: number) {
    c.beginPath();
    const pol = (n: number, giro: number, rr = r) => { for (let i = 0; i < n; i++) { const a = giro + (i * 2 * Math.PI) / n; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } };
    if (f === 'square' || f === 'rsquare') { if (f === 'square') c.rect(x - r, y - r, r * 2, r * 2); else c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3); }
    else if (f === 'diamond') pol(4, 0, r * 1.2);
    else if (f === 'pentagon') pol(5, -Math.PI / 2, r * 1.1);
    else if (f === 'hexagon') pol(6, 0, r * 1.1);
    else if (f === 'octagon') pol(8, Math.PI / 8, r * 1.06);
    else if (f === 'gear') { for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16, rr = i % 4 < 2 ? r * 1.14 : r * 0.94; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } }
    else c.arc(x, y, r, 0, 7);
    c.closePath();
  }

  function pinta() {
    const c = lienzo?.getContext('2d');
    if (!c || !cap) return;
    const d = devicePixelRatio || 1;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, an, al);
    c.imageSmoothingEnabled = false;
    const k = U * esc, X = (x: number) => ox + x * k, Y = (y: number) => oy + y * k;
    for (const i of cap.imagenes ?? []) {
      const im = imagen('q/' + i.i);
      if (!im) continue;
      c.save();
      c.imageSmoothingEnabled = true;
      c.translate(X(i.x), Y(i.y));
      if (i.r) c.rotate((i.r * Math.PI) / 180);
      c.drawImage(im, (-i.w * k) / 2, (-i.h * k) / 2, i.w * k, i.h * k);
      c.restore();
    }
    const linea = (m: Mision, color: string, g: number) => {
      c.strokeStyle = color; c.lineWidth = g; c.beginPath();
      for (const id of m.deps) { const p = porId.get(id); if (p) { c.moveTo(X(p.x), Y(p.y)); c.lineTo(X(m.x), Y(m.y)); } }
      c.stroke();
    };
    const g = Math.max(2, 4 * esc);
    for (const m of visibles) linea(m, '#000', g + 3);
    for (const m of visibles) linea(m, estado(m) === 'hecha' ? '#5fd046' : '#7b808c', g);
    const foco = sobre ?? elegida;
    if (foco) linea(foco, '#ffff55', g);
    for (const m of visibles) {
      const x = X(m.x), y = Y(m.y), r = ((m.tam || 1) * k) / 2 * 0.92;
      if (x < -r * 2 || y < -r * 2 || x > an + r * 2 || y > al + r * 2) continue;
      const e = estado(m), [relleno, borde] = COLOR[e];
      forma(c, m.forma || 'circle', x, y, r);
      c.fillStyle = relleno; c.fill();
      c.lineWidth = Math.max(4, 7 * esc); c.strokeStyle = '#000'; c.stroke();
      c.lineWidth = Math.max(2, 3 * esc); c.strokeStyle = m === sobre || m === elegida ? '#ffff55' : borde; c.stroke();
      const im = imagen(m.icono), t = r * 1.18;
      c.globalAlpha = e === 'cerrada' ? 0.4 : 1;
      if (im) c.drawImage(im, Math.round(x - t / 2), Math.round(y - t / 2), Math.round(t), Math.round(t));
      c.globalAlpha = 1;
      if (e === 'hecha') {
        const v = r * 0.62, u = v / 7, px = x + r * 0.42, py = y - r * 0.98;
        for (const [col, dx] of [['#000', 1], ['#7dff5c', 0]] as const) { c.fillStyle = col; for (const [a, b] of [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]) c.fillRect(px + (a + dx) * u, py + (b + dx) * u, u * 1.4, u * 2); }
      }
    }
  }
  $effect(() => { if (lienzo && an) { const d = devicePixelRatio || 1; lienzo.width = an * d; lienzo.height = al * d; repinta(); } });

  function en(e: MouseEvent): Mision | null {
    const b = lienzo!.getBoundingClientRect(), x = (e.clientX - b.left - ox) / (U * esc), y = (e.clientY - b.top - oy) / (U * esc);
    for (let i = visibles.length - 1; i >= 0; i--) { const m = visibles[i], r = (m.tam || 1) / 2; if (Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= r) return m; }
    return null;
  }
  let arrastre: { x: number; y: number; ox: number; oy: number; movido: boolean } | null = null;
  function baja(e: PointerEvent) { if (e.button > 1) return; arrastre = { x: e.clientX, y: e.clientY, ox, oy, movido: false }; lienzo!.setPointerCapture(e.pointerId); }
  function mueve(e: PointerEvent) {
    globo.x = e.clientX; globo.y = e.clientY;
    if (arrastre) {
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) arrastre.movido = true;
      if (arrastre.movido) { ox = arrastre.ox + dx; oy = arrastre.oy + dy; globo.dato = null; repinta(); }
      return;
    }
    const m = en(e);
    if (m !== sobre) {
      sobre = m;
      lienzo!.style.cursor = m ? 'pointer' : 'grab';
      const e2 = m && estado(m);
      globo.dato = m ? { titulo: m.titulo, color: e2 === 'hecha' ? 'var(--verde)' : undefined, lineas: [m.subtitulo, e2 === 'hecha' ? 'Completada' : e2 === 'cerrada' ? 'Te faltan misiones anteriores' : m.opcional ? 'Opcional' : ''].filter(Boolean) } : null;
      repinta();
    }
  }
  function sube(e: PointerEvent) {
    const a = arrastre; arrastre = null;
    if (a && !a.movido) { const m = en(e); if (m) { suena('clic'); ajustarRuta({ p: 'misiones', capitulo: cap.id, mision: m.id }); } else if (mision) ajustarRuta({ p: 'misiones', capitulo: cap.id }); }
  }
  function rueda(e: WheelEvent) {
    e.preventDefault();
    const b = lienzo!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const n = Math.max(0.25, Math.min(3, esc * Math.exp(-e.deltaY * 0.0014)));
    ox = x - ((x - ox) * n) / esc; oy = y - ((y - oy) * n) / esc; esc = n;
    repinta();
  }
  /** Con el foco en el mapa: flechas para ir a la misión más cercana en esa dirección, + y - para el zoom */
  function teclas(e: KeyboardEvent) {
    if (e.key === '+' || e.key === '-') {
      const n = Math.max(0.25, Math.min(3, esc * (e.key === '+' ? 1.25 : 0.8))), x = an / 2, y = al / 2;
      ox = x - ((x - ox) * n) / esc; oy = y - ((y - oy) * n) / esc; esc = n; repinta();
      return;
    }
    const d = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>)[e.key];
    if (!d || !visibles.length) return;
    e.preventDefault();
    let mejor: Mision | undefined, menos = Infinity;
    if (!elegida) mejor = visibles.find((m) => estado(m) === 'abierta') ?? visibles[0];
    else for (const m of visibles) {
      const x = m.x - elegida.x, y = m.y - elegida.y, avance = x * d[0] + y * d[1], lado = Math.abs(x * d[1]) + Math.abs(y * d[0]);
      if (avance > 0.01 && lado <= avance * 2 && avance + lado * 2 < menos) { menos = avance + lado * 2; mejor = m; }
    }
    if (mejor) { suena('clic'); ajustarRuta({ p: 'misiones', capitulo: cap.id, mision: mejor.id }); }
  }
  // El navegador trata la rueda como pasiva si no se registra así
  const conRueda = (n: HTMLCanvasElement) => { n.addEventListener('wheel', rueda, { passive: false }); return { destroy: () => n.removeEventListener('wheel', rueda) }; };
  const cambia = (id: string) => { suena('clic'); ajustarRuta({ p: 'misiones', capitulo: id }); };

  const anteriores = $derived((elegida?.deps ?? []).map((d) => porId.get(d)).filter((m) => !!m));
  // Tutorial del mod del que va la misión: el de lo que pide o, si no, el de su dibujo
  const tutorial = $derived.by(() => {
    for (const o of [...(elegida?.tareas ?? []).map((t) => t.o), elegida?.icono.replace(/^i\//, '')]) {
      const m = o?.split(':')[0], t = m && m !== 'minecraft' ? tutorialDe(datos.mods.find((x) => x.id === m)?.tutorial ?? '') : undefined;
      if (t) return t;
    }
  });
  let fuera = $state<Mision[]>([]);
  let turnoFuera = 0;
  $effect(() => {
    const mio = ++turnoFuera;
    // Dependencias que están en otro capítulo
    const ids = (elegida?.deps ?? []).filter((d) => !porId.has(d));
    fuera = [];
    if (ids.length) Promise.all(ids.slice(0, 6).map((i) => api.mision(i).catch(() => null))).then((l) => { if (mio === turnoFuera) fuera = l.filter((m) => !!m); });
  });
</script>

{#snippet pasos(titulo: string, lista: Paso[])}
  {#if lista.length}
    <h3>{titulo}</h3>
    {#each lista as t (t.id)}
      <div class="pasoo">{#if t.o}<Ranura hueco={{ o: [t.o], n: t.n }} tam={32} />{:else}<span class="punto"></span>{/if}<span><Texto t={t.texto} objetos={false} /></span></div>
    {/each}
  {/if}
{/snippet}

<div class="pagina sin">
  <div class="fondo" style:background-image={fondo('piedra')}></div>
  <div class="cuerpo">
    <nav class="caps" aria-label="Capítulos">
      {#each grupos as g (g.nombre + g.caps[0].id)}
        {#if g.nombre}<h2>{g.nombre}</h2>{/if}
        {#each g.caps as c (c.id)}
          <button class="cap" class:on={cap?.id === c.id} onclick={() => cambia(c.id)} use:ayuda={() => ({ titulo: c.titulo, lineas: [enPartida() ? `${num(hechasDe(c))} de ${num(c.total)} completadas` : `${num(c.total)} misiones`] })}>
            <Icono clave={c.icono} tam={32} />
            <span class="n"><span>{c.titulo}</span>
              {#if enPartida()}<span class="barrita"><i style:width="{c.total ? (hechasDe(c) / c.total) * 100 : 0}%"></i></span>{/if}
            </span>
            <span class="q" class:todo={enPartida() && hechasDe(c) === c.total}>{enPartida() ? `${hechasDe(c)}/${c.total}` : c.total}</span>
          </button>
        {/each}
      {/each}
    </nav>
    <div class="mapa" bind:clientWidth={an} bind:clientHeight={al}>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_no_interactive_element_to_noninteractive_role -->
      <canvas bind:this={lienzo} use:conRueda tabindex="0" role="application" aria-label="Mapa de {cap?.titulo ?? 'misiones'}. Flechas: pasar de misión. Más y menos: zoom. Escape: cerrar la ficha." onkeydown={teclas} onpointerdown={baja} onpointermove={mueve} onpointerup={sube} onpointerleave={() => { if (!arrastre) { sobre = null; globo.dato = null; repinta(); } }}></canvas>
      {#if cap}<div class="rotulo sombra"><b>{cap.titulo}</b>{#if enPartida()}<span>{num(hechasDe(cap))} de {num(cap.total)}</span>{/if}</div>{/if}
      <button class="boton centrar" onclick={() => { suena('clic'); encaja(true); }}>Ver entero</button>
    </div>
    {#if elegida}
      {#key elegida.id}
        <aside class="panel entra">
          <header><div class="hundido"><Icono clave={elegida.icono} tam={48} /></div><div><h1>{elegida.titulo}</h1>{#if elegida.subtitulo}<p class="suave"><Texto t={elegida.subtitulo} /></p>{/if}</div></header>
          {#if hechas().has(elegida.id)}<p class="ok">Completada</p>{/if}
          {#if elegida.texto}<p class="texto"><Texto t={elegida.texto} /></p>{/if}
          {@render pasos('Qué hay que hacer', elegida.tareas)}
          {#if tutorial}<button class="boton tuto" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: tutorial.id }); }}>Tutorial: {tutorial.nombre}</button>{/if}
          {@render pasos('Premio', elegida.premios)}
          {#if anteriores.length || fuera.length}
            <h3>Antes de esta</h3>
            {#each [...anteriores, ...fuera] as m (m!.id)}
              <button class="previa" class:hecha={hechas().has(m!.id)} onclick={() => { suena('clic'); (m!.capitulo === cap.id ? ajustarRuta : ir)({ p: 'misiones', capitulo: m!.capitulo, mision: m!.id }); }}><Icono clave={m!.icono} tam={24} />{m!.titulo}</button>
            {/each}
          {/if}
        </aside>
      {/key}
    {/if}
  </div>
</div>

<style>
  .sin { overflow: hidden; }
  .cuerpo { height: 100%; display: flex; }
  .caps { width: 292px; flex: none; overflow: auto; background: rgb(0 0 0 / .62); border-right: 2px solid #000; padding: 8px 0 calc(var(--hud) + 8px); text-shadow: var(--sombra); }
  h2 { color: var(--amarillo); padding: 12px 12px 4px; font-size: 16px; }
  .cap { display: flex; align-items: center; gap: 10px; width: 100%; padding: 5px 12px; color: #d0d0d0; }
  .cap:hover { background: #ffffff20; }
  .cap.on { background: #ffffff30; color: #fff; box-shadow: inset 4px 0 0 #fff; }
  .n { flex: 1; min-width: 0; display: grid; gap: 2px; }
  .n > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .barrita { height: 6px; background: #1d2a12; box-shadow: 0 0 0 1px #000; }
  .barrita i { display: block; height: 100%; background: linear-gradient(#b6f26c 50%, #6fb32c 0); }
  .q { color: #909090; }
  .todo { color: var(--verde); }
  .mapa { position: relative; flex: 1; min-width: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; }
  canvas:active { cursor: grabbing; }
  .rotulo { position: absolute; inset: 0 0 auto; height: 64px; padding: 0 190px 0 20px; pointer-events: none; display: flex; align-items: center; gap: 16px; background: rgb(0 0 0 / .62); border-bottom: 2px solid #000; white-space: nowrap; }
  .rotulo b { font-size: 24px; line-height: 32px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; }
  .rotulo b { min-width: 0; }
  .rotulo span { color: var(--verde); flex: none; }
  canvas:focus-visible { outline-offset: -4px; }
  .centrar { position: absolute; right: 12px; top: 11px; }
  aside { width: 372px; flex: none; overflow: auto; margin: 8px 8px calc(var(--hud) - 4px) 0; padding: 4px 8px 8px; user-select: text; }
  header { display: flex; gap: 12px; align-items: center; }
  header .hundido { flex: none; }
  h1 { font-size: 16px; line-height: 24px; color: #202020; overflow-wrap: anywhere; }
  h3 { color: #202020; padding: 14px 0 4px; border-bottom: 2px solid #a0a0a0; margin-bottom: 6px; }
  .suave { color: var(--panel-suave); }
  .texto { white-space: pre-line; padding-top: 10px; overflow-wrap: anywhere; }
  .ok { color: #1d6b1d; padding-top: 6px; }
  .pasoo { display: flex; align-items: center; gap: 10px; padding: 2px 0; overflow-wrap: anywhere; }
  .punto { width: 8px; height: 8px; background: #6d6d6d; flex: none; margin: 0 14px; }
  .previa { display: flex; gap: 10px; align-items: center; width: 100%; padding: 4px; }
  .previa:hover { background: #ffffff70; }
  .tuto { width: 100%; margin-top: 10px; white-space: normal; }
  .hecha { color: #1d6b1d; }
  @media (max-width: 1160px) { .caps { width: 232px; } aside { width: 320px; } .q { display: none; } }
</style>
