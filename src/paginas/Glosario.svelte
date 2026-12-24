<script lang="ts">
  import { ajustes, datos, recordar, tutorialDe } from '../lib/estado.svelte';
  import { CONCEPTOS, globoFicha, type Concepto } from '../lib/fichas.svelte';
  import { fondo } from '../lib/fondos';
  import { ayuda } from '../lib/acciones';
  import Icono from '../componentes/Icono.svelte';

  const antes: string | undefined = recordar((): string => q);
  let q = $state(antes ?? '');
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const lista = $derived.by(() => { const b = plano(q.trim()); return CONCEPTOS.filter((c) => !b || [c.nombre, ...c.alias, c.que].some((x) => plano(x).includes(b))); });
  // Por el tema de su tutorial, en el mismo orden que el resto de la guía
  const grupos = $derived.by(() => {
    const tema = (c: Concepto) => tutorialDe(c.tutorial ?? '')?.categoria ?? '', de = (t: string) => lista.filter((c) => tema(c) === t);
    return [...datos.categorias.map((c) => ({ t: c.nombre, icono: c.icono, l: de(c.id) })), { t: 'Otros', icono: 'i/minecraft:book', l: de('') }]
      .filter((g) => g.l.length).map((g) => ({ ...g, l: g.l.toSorted((a, b) => a.nombre.localeCompare(b.nombre)) }));
  });
</script>

<div class="pagina" data-sitio>
  <div class="fondo" style:background-image={fondo('madera')}></div>
  <div class="ancho">
    <section class="panel caja">
      <div class="mandos"><h1>¿Cómo se hace?</h1><input class="campo" bind:value={q} placeholder="Filtrar" aria-label="Filtrar" spellcheck="false" /></div>
      <p class="nota">Lo que no tiene una receta que mirar. Pulsa uno para ver los pasos. En los tutoriales salen subrayados con puntos.</p>
      {#each grupos as g (g.t)}
        <h2><Icono clave={g.icono} tam={32} />{g.t}</h2>
        <div class="rejilla">
          {#each g.l as c (c.id)}
            <button data-ficha={'c/' + c.id} use:ayuda={() => globoFicha('c/' + c.id, ajustes.teclaNombre)}><Icono clave={'i/' + c.icono} tam={32} /><span><b>{c.nombre}</b><i>{c.que}</i></span></button>
          {/each}
        </div>
      {:else}<p class="nota">Nada por aquí. Prueba con el nombre en inglés.</p>{/each}
    </section>
  </div>
</div>

<style>
  .caja { padding: 4px 8px 12px; }
  .mandos { display: flex; align-items: center; gap: 12px; }
  h1 { flex: 1; font-size: 24px; line-height: 32px; }
  .campo { width: 260px; }
  .nota { color: var(--panel-suave); padding: 8px 0; }
  h2 { display: flex; align-items: center; gap: 12px; padding: 16px 0 8px; font-size: 16px; color: #202020; }
  .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 6px; }
  .rejilla button { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 8px 10px; background: #dcdcdc; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .rejilla button:hover, .rejilla button:focus-visible { background: #f3e3b3; }
  .rejilla button > :global(:first-child) { flex: none; }
  .rejilla span { min-width: 0; display: grid; }
  b, i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  b { color: #202020; }
  i { color: var(--panel-suave); }
</style>
