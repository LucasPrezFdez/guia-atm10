<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import { buscarEncantamientos } from '../lib/encantamientos';
  import { buscarGlifos, buscarHechizos, TIPOS } from '../lib/ars/ars.svelte';
  import { cargarEquipo, equipoDatos } from '../lib/equipo/equipo.svelte';
  import { CONCEPTOS, danoDe, JEFES, vidaDe } from '../lib/fichas.svelte';
  import { guiaDe } from '../lib/caza/caza.svelte';
  import { ir, nav, nombreMod, type Ruta } from '../lib/estado.svelte';
  import { modal } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import type { Resultados } from '../lib/tipos';
  import Icono from './Icono.svelte';

  let { semilla = '' }: { semilla?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(semilla);
  let r = $state<Resultados | null>(null);
  let sel = $state(0);
  let campo: HTMLInputElement;
  let lista = $state<HTMLElement>();
  onMount(() => { cargarEquipo().catch(() => {}); campo.focus(); campo.setSelectionRange(q.length, q.length); });

  // Intro antes de que lleguen los resultados: se abre el primero en cuanto lleguen, no uno de la búsqueda anterior
  let buscado = '', intro = false;
  let turno = 0;
  $effect(() => {
    const t = q.trim(), mio = ++turno;
    intro = false;
    if (!t) { r = null; buscado = ''; return; }
    const id = setTimeout(async () => { const x = await api.buscar(t).catch(() => null); if (mio !== turno) return; r = x; sel = 0; buscado = t; if (intro && todas[0]) abre(todas[0]); intro = false; }, 50);
    return () => clearTimeout(id);
  });

  type Fila = { clave: string; nombre: string; sub: string; icono: string; ruta?: Ruta; obj?: string; ficha?: string };
  const tut = $derived<Fila[]>((r?.tutoriales ?? []).map((t) => ({ clave: 't' + t.id, nombre: t.nombre, sub: t.frase, icono: 't/' + t.id, ruta: { p: 'tutorial', id: t.id } })));
  const obj = $derived<Fila[]>((r?.objetos ?? []).map((o) => ({ clave: 'o' + o.id, nombre: o.nombre, sub: nombreMod(o.mod), icono: 'i/' + o.id, ruta: { p: 'recetas', id: o.id, rol: 0 }, obj: o.id })));
  const mis = $derived<Fila[]>((r?.misiones ?? []).map((m) => ({ clave: 'm' + m.id, nombre: m.titulo, sub: 'Misión', icono: m.icono, ruta: { p: 'misiones', capitulo: m.capitulo, mision: m.id } })));
  const enc = $derived<Fila[]>(!r || !q.trim() ? [] : buscarEncantamientos(q, true).slice(0, 6).map((x) => ({ clave: 'e' + x.id, nombre: x.nombre, sub: x.texto, icono: 'i/minecraft:enchanted_book', ruta: { p: 'encantamientos', busca: x.nombre } })));
  const hec = $derived<Fila[]>(!r || !q.trim() ? [] : [
    ...buscarHechizos(q, true).slice(0, 5).map((h) => ({ clave: 'h' + h.id, nombre: h.nombre, sub: h.que, icono: 'i/ars_nouveau:spell_parchment', ruta: { p: 'hechizos', vista: 'hechizos', tema: h.tema, id: h.id } as Ruta })),
    ...(q.trim().length > 2 ? buscarGlifos(q, true).slice(0, 5) : []).map((g) => ({ clave: 'g' + g.id, nombre: g.nombre, sub: `${TIPOS.find((t) => t.id === g.tipo)!.uno}: ${g.resumen}`, icono: 'i/' + g.id, ruta: { p: 'hechizos', vista: 'glifos', id: g.id } as Ruta })),
  ]);
  // Los tutoriales que llevan la búsqueda en el nombre van primero; los que solo la citan, al final
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const casa = (x: { nombre: string; alias: string[] }) => { const b = plano(q.trim()); return b.length > 1 && [x.nombre, ...x.alias].some((n) => plano(n).includes(b)); };
  const pideEquipo = $derived(/^(armaduras?|equipo|armor)$/i.test(q.trim()));
  const arm = $derived<Fila[]>(!r ? [] : pideEquipo ? [{ clave: 'equipo', nombre: 'Armaduras y equipo', sub: 'Todas las del modpack, y monta la tuya', icono: 'i/minecraft:armor_stand', ruta: { p: 'equipo' } }]
    : (equipoDatos()?.conjuntos ?? []).filter((c) => casa({ nombre: c.nombre, alias: [] })).slice(0, 6).map((c) => ({ clave: 'a' + c.id, nombre: c.nombre, sub: 'Armadura de ' + nombreMod(c.mod), icono: 'i/' + (c.piezas.find((z) => z.h === 'chestplate') ?? c.piezas[0]).id, ruta: { p: 'equipo', vista: 'todas', id: c.id } })));
  const pideJefes = $derived(/^(boss(es)?|jefes?)$/i.test(q.trim()));
  const pideCaza = $derived(/^(caza.*|arenas?|cata(clysm)?|l_ender.*)$/i.test(q.trim()));
  const FILA_CAZA: Fila = { clave: 'caza', nombre: 'Caza de bosses', sub: 'En orden, uno por uno: cómo llegar y cómo matarlos', icono: 'i/minecraft:netherite_sword', ruta: { p: 'caza' } };
  const jef = $derived<Fila[]>(!r ? [] : pideJefes ? [FILA_CAZA, { clave: 'bosses', nombre: 'Bosses', sub: 'Todos, con su vida, su daño y sus ataques', icono: 'i/minecraft:wither_skeleton_skull', ruta: { p: 'bosses' } }]
    : [...(pideCaza ? [FILA_CAZA] : []), ...JEFES.filter((j) => casa(j) || (!!guiaDe(j.id)?.lugar && casa({ nombre: guiaDe(j.id)!.lugar, alias: [] }))).slice(0, 6).map((j) => ({ clave: 'b' + j.id, nombre: j.nombre, sub: [vidaDe(j) && 'Vida: ' + vidaDe(j), danoDe(j) && 'Daño: ' + danoDe(j)].filter(Boolean).join(' · '), icono: 'i/' + j.icono, ruta: { p: guiaDe(j.id) ? 'caza' : 'bosses', id: j.id } as Ruta }))]);
  const con = $derived<Fila[]>(!r ? [] : CONCEPTOS.filter(casa).slice(0, 6).map((c) => ({ clave: 'c' + c.id, nombre: c.nombre, sub: c.que, icono: 'i/' + c.icono, ficha: 'c/' + c.id })));
  const grupos = $derived.by(() => {
    const b = plano(q.trim()), directos = tut.filter((t) => plano(t.nombre).includes(b)), citan = tut.filter((t) => !directos.includes(t));
    let ini = 0;
    return [{ t: 'Bosses', l: jef }, { t: 'Tutoriales', l: directos }, { t: 'Cómo se hace', l: con }, { t: 'Armaduras', l: arm }, { t: 'Encantamientos', l: enc }, { t: 'Hechizos y glifos de Ars', l: hec }, { t: 'Objetos', l: obj }, { t: 'Misiones', l: mis }, { t: 'También sale en', l: citan }].map((g) => { const x = { ...g, ini }; ini += g.l.length; return x; });
  });
  const todas = $derived(grupos.flatMap((g) => g.l));

  // Las fichas las abre la ventana rápida al pulsarlas
  function abre(f: Fila) { if (f.ruta) { suena('clic'); ir(f.ruta); } else lista?.querySelector<HTMLElement>(`[data-ficha="${f.ficha}"]`)?.click(); }
  function tecla(e: KeyboardEvent) {
    const n = todas.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (n) sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      requestAnimationFrame(() => lista?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Enter' && e.target === campo) { if (q.trim() !== buscado) intro = true; else if (todas[sel]) abre(todas[sel]); }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="capa" onclick={(e) => { if (e.target === e.currentTarget) nav.buscador = false; }}>
  <div class="caja entra" role="dialog" aria-label="Buscar" aria-modal="true" use:modal>
    <div class="linea">
      <Icono clave="i/minecraft:spyglass" tam={32} />
      <input class="campo" bind:this={campo} bind:value={q} onkeydown={tecla} placeholder="Busca un mod, un objeto o una misión" spellcheck="false" autocomplete="off" />
    </div>
    {#if r}
      <div class="res" bind:this={lista}>
        {#if !todas.length}<p class="nada">Nada con «{q}». Prueba con el nombre en inglés, como sale en el juego.</p>{/if}
        {#each grupos as g (g.t)}
          {#if g.l.length}
            <h3>{g.t}</h3>
            <div class:rejilla={g.t === 'Objetos'}>
              {#each g.l as f, i (f.clave)}
                <button class="fila" class:sel={sel === g.ini + i} data-obj={f.obj} data-ficha={f.ficha} onclick={() => abre(f)} onmousemove={() => (sel = g.ini + i)}>
                  <Icono clave={f.icono} tam={32} /><span><b>{f.nombre}</b><i>{f.sub}</i></span>
                </button>
              {/each}
            </div>
          {/if}
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .capa { position: fixed; inset: 36px 0 0; z-index: 50; background: rgb(0 0 0 / .62); display: grid; justify-items: center; align-items: start; padding: 48px 24px 24px; }
  .caja { width: min(860px, 100%); display: flex; flex-direction: column; max-height: calc(100vh - 130px); }
  .linea { display: flex; align-items: center; gap: 10px; background: #000; border: 2px solid #fff; padding: 4px 4px 4px 12px; }
  .linea .campo { border: 0; height: 48px; }
  .res { overflow: auto; background: #000000e6; border: 2px solid #5a5a5a; border-top: 0; padding: 8px; }
  h3 { color: var(--gris); padding: 6px 8px 2px; }
  .rejilla { display: grid; grid-template-columns: 1fr 1fr; }
  .fila { display: flex; align-items: center; gap: 12px; width: 100%; padding: 6px 8px; min-width: 0; text-shadow: var(--sombra); }
  .fila span { min-width: 0; display: grid; }
  .fila b, .fila i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fila i { color: #a0a0a0; }
  .sel { background: #ffffff24; box-shadow: inset 0 0 0 2px #fff; }
  .sel b { color: #ffffa0; }
  .nada { color: var(--gris); padding: 12px; }
</style>
