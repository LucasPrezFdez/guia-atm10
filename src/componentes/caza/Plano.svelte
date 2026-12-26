<script lang="ts">
  // La arena cortada por la mitad: por dónde se entra y dónde espera el boss. Se dibuja en píxeles reales para que la letra no cambie de tamaño
  import { icono } from '../../lib/api';
  import type { Plano } from '../../lib/caza/caza.svelte';

  let { p, jefe }: { p: Plano; jefe: string } = $props();
  const MAT: Record<string, string> = {
    cielo: '#79a9d8', tierra: '#7a5536', arena: '#d8c78c', nieve: '#e9f1f5', piedra: '#6c6c70', agua: '#2f62c9', lava: '#e8641b', netherrack: '#6e2b2b',
    endstone: '#d9dca0', muro: '#a3a8ad', irrompible: '#4b2470', hueco: '#20252d', madera: '#a47a45',
  };
  const LISOS = ['cielo', 'hueco', 'agua', 'lava'], CLAVE: [string, string][] = [['irrompible', 'No se rompe'], ['lava', 'Lava'], ['agua', 'Agua'], ['muro', 'Pared']];
  const EJE = 64, uid = $props.id();
  let ancho = $state(480), letra = $state(0);
  $effect(() => { document.fonts.ready.then(() => letra++); });
  const lienzo = document.createElement('canvas').getContext('2d')!;
  const mide = (t: string) => { letra; lienzo.font = "16px 'Guia MC'"; return Math.ceil(lienzo.measureText(t).width) + 16; };

  const k = $derived(Math.min((ancho - 4 - EJE) / p.ancho, 420 / (p.yMax - p.yMin)));
  const H = $derived(Math.round(k * (p.yMax - p.yMin))), W = $derived(EJE + Math.floor(k * p.ancho));
  const X = (x: number) => Math.round(EJE + x * k), Y = (y: number) => Math.round((p.yMax - y) * k);
  const camino = $derived('M' + p.ruta.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L'));
  const altura = (y: number) => (p.alturas === 'fijas' ? `Y ${y}` : y === 0 ? 'suelo' : (y > 0 ? '+' : '') + y);
  const alturas = $derived.by(() => {
    const l: { y: number; t: string }[] = [];
    for (const q of [...p.puntos, p.jefe]) { const y = Y(q.y); if (!l.some((u) => Math.abs(u.y - y) < 22)) l.push({ y, t: altura(Math.round(q.y)) }); }
    return l;
  });
  // Los números que se pisan se separan un poco; cada etiqueta va donde no tape nada: derecha, izquierda, encima o debajo
  const puntos = $derived.by(() => {
    const boss = { x: X(p.jefe.x), y: Y(p.jefe.y) };
    const dentro = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const l = p.puntos.map((q) => ({ ...q, x: dentro(X(q.x), EJE + 14, W - 14), y: dentro(Y(q.y), 14, H - 14), a: mide(q.t), lx: 0, ly: 0 }));
    for (let v = 0; v < 12; v++) l.forEach((q, i) => {
      for (const [o, r] of [[boss, 36], ...l.slice(0, i).map((x) => [x, 32] as const)] as [{ x: number; y: number }, number][]) {
        const dx = q.x - o.x, dy = q.y - o.y;
        if (Math.abs(dx) >= r || Math.abs(dy) >= r) continue;
        if (Math.abs(dx) >= Math.abs(dy)) q.x = dentro(o.x + (dx < 0 ? -r : r), EJE + 14, W - 14); else q.y = dentro(o.y + (dy < 0 ? -r : r), 14, H - 14);
      }
    });
    const cajas = [{ x: boss.x - 20, y: boss.y - 20, w: 40, h: 40 }, ...l.map((q) => ({ x: q.x - 15, y: q.y - 15, w: 30, h: 30 }))];
    for (const q of l) {
      const sitios = [[q.x + 18, q.y - 13], [q.x - 18 - q.a, q.y - 13], [q.x - q.a / 2, q.y - 44], [q.x - q.a / 2, q.y + 18], [q.x + 4, q.y - 44], [q.x + 4, q.y + 18], [q.x - q.a - 4, q.y - 44], [q.x - q.a - 4, q.y + 18]];
      const pisa = ([x, y]: number[]) => (x < EJE ? EJE - x : 0) * 40 + (x + q.a > W ? x + q.a - W : 0) * 40 + (y < 0 || y + 26 > H ? 4000 : 0)
        + cajas.reduce((s, c, i) => s + (i <= l.length ? 4 : 1) * Math.max(0, Math.min(x + q.a, c.x + c.w) - Math.max(x, c.x)) * Math.max(0, Math.min(y + 26, c.y + c.h) - Math.max(y, c.y)), 0);
      const [x, y] = sitios.toSorted((a, b) => pisa(a) - pisa(b))[0];
      q.lx = dentro(x, EJE, Math.max(EJE, W - q.a)); q.ly = y;
      cajas.push({ x: q.lx, y, w: q.a, h: 26 });
    }
    return l;
  });
</script>

<div class="plano" bind:clientWidth={ancho}>
  <svg width={W} height={H} font-size="16" role="img" aria-label="Corte lateral con el camino: {p.puntos.map((q) => `${q.n}, ${q.t}`).join('; ')}">
    <defs>
      <pattern id="gr{uid}" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 0h4v4H0zM8 4h4v4H8zM4 12h4v4H4zM12 8h4v4h-4z" fill="#000" opacity=".1" /></pattern>
      <pattern id="no{uid}" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 8h4v4H0zM4 4h4v4H4zM8 0h4v4H8z" fill="#c58bff" opacity=".55" /></pattern>
      <clipPath id="c{uid}"><rect x={EJE} y="0" width={W - EJE} height={H} /></clipPath>
    </defs>
    <g clip-path="url(#c{uid})" shape-rendering="crispEdges">
      {#each p.formas as f}
        {@const r = { x: X(f.x), y: Y(f.y + f.h), width: Math.max(1, X(f.x + f.w) - X(f.x)), height: Math.max(1, Y(f.y) - Y(f.y + f.h)) }}
        <rect {...r} fill={MAT[f.m]} />
        {#if !LISOS.includes(f.m)}<rect {...r} fill="url(#{f.m === 'irrompible' ? 'no' : 'gr'}{uid})" />{/if}
      {/each}
      <path d={camino} fill="none" stroke="#000" stroke-width="8" /><path d={camino} fill="none" stroke="#ffe14d" stroke-width="4" stroke-dasharray="10 6" />
    </g>
    {#each alturas as a}<path d="M{EJE - 6} {a.y}H{EJE}" stroke="#a8a8a8" stroke-width="2" /><text x={EJE - 10} y={Math.min(H - 4, Math.max(14, a.y + 6))} text-anchor="end" fill="#c9c9c9">{a.t}</text>{/each}
    <rect x={X(p.jefe.x) - 18} y={Y(p.jefe.y) - 18} width="36" height="36" fill="#5c1010" stroke="#ff5555" stroke-width="4" />
    <image href={icono('i/' + jefe)} x={X(p.jefe.x) - 14} y={Y(p.jefe.y) - 14} width="28" height="28" style="image-rendering: pixelated" />
    {#each puntos as q (q.n)}<rect x={q.lx} y={q.ly} width={q.a} height="26" fill="#000" opacity=".82" /><text x={q.lx + 8} y={q.ly + 19} fill="#fff">{q.t}</text>{/each}
    {#each puntos as q (q.n)}<rect x={q.x - 13} y={q.y - 13} width="26" height="26" fill="#ffe14d" stroke="#000" stroke-width="4" /><text x={q.x + 1} y={q.y + 6} text-anchor="middle" fill="#202020">{q.n}</text>{/each}
  </svg>
</div>
<div class="clave">
  {#each CLAVE.filter(([m]) => p.formas.some((f) => f.m === m)) as [m, t] (m)}<span><i style:background={MAT[m]}></i>{t}</span>{/each}
  <span><i class="boss"></i>El boss</span>
  {#if p.nota}<span class="nota">{p.nota}</span>{/if}
</div>

<style>
  .plano { background: #0c0d10; box-shadow: inset 0 0 0 2px #000; padding: 2px; overflow: hidden; }
  svg { display: block; margin: 0 auto; }
  .clave { display: flex; flex-wrap: wrap; gap: 2px 14px; padding-top: 6px; color: var(--panel-suave); }
  .clave span { display: flex; align-items: center; gap: 6px; }
  .clave i { width: 16px; height: 16px; box-shadow: inset 0 0 0 2px #202020; }
  .clave .nota { flex-basis: 100%; }
  .clave .boss { background: #5c1010; box-shadow: inset 0 0 0 2px #ff5555; }
</style>
