<script lang="ts">
  import { GLIFO, HECHIZOS, LANZADORES, NIVELES } from '../../lib/ars/ars.svelte';
  import { ajustarRuta, ir, nombreMod } from '../../lib/estado.svelte';
  import type { Lanzador } from '../../lib/ars/motor';
  import { suena } from '../../lib/sonido';
  import Icono from '../Icono.svelte';
  import Fila from './Fila.svelte';

  let { id }: { id?: string } = $props();
  const x = $derived(LANZADORES.find((o) => o.id === id));
  const icono = (o: Lanzador) => 'i/' + (o.icono ?? o.id);
  const SECCIONES = [
    { t: 'Libros', f: (o: Lanzador) => o.guarda && o.grupo === 'mano' && o.tipo === 'Libro' },
    { t: 'Bastones, armas y armadura', f: (o: Lanzador) => o.guarda && o.grupo === 'mano' && o.tipo !== 'Libro' },
    { t: 'Torretas y runas', f: (o: Lanzador) => o.guarda && o.grupo === 'bloque' },
    { t: 'Prismas y lentes', f: (o: Lanzador) => !o.guarda && o.tipo === 'Prisma' },
    { t: 'También tienen que ver', f: (o: Lanzador) => !o.guarda && o.tipo !== 'Prisma' },
  ];
  const abre = (o?: string) => { suena('clic'); ajustarRuta({ p: 'hechizos', vista: 'objetos', id: o }); document.querySelector('main [data-sitio]')?.scrollTo({ top: 0 }); };
  const forma = (o: Lanzador) => (o.laPone ? `Pone ${[o.laPone, ...(o.gratis ?? [])].map((g) => GLIFO.get(g)?.nombre).join(' y ')}: escribe el hechizo sin forma` : o.admite === 'todas' ? 'Cualquier forma' : '');
  const suyos = $derived(x ? HECHIZOS.filter((h) => h.en.includes(x.id)).sort((a, b) => a.en.indexOf(x.id) - b.en.indexOf(x.id)) : []);
</script>

{#if x}
  <div class="mandos"><h1>{x.nombre}</h1><button class="boton" onclick={() => abre()}>Todos los objetos</button>{#if !x.icono}<button class="boton" onclick={() => { suena('pagina'); ir({ p: 'recetas', id: x.id, rol: 0 }); }}>Cómo se fabrica</button>{/if}</div>
  <div class="ficha">
    <article class="carta">
      <div class="cab"><span class="hundido"><Icono clave={icono(x)} tam={96} /></span><div><p>{x.resumen}</p><p class="suave">{nombreMod(x.id)}</p></div></div>
      {#if x.guarda}
        <dl>
          {#if forma(x)}<div><dt>Forma</dt><dd>{forma(x)}</dd></div>{/if}
          <div><dt>Nivel de los glifos</dt><dd>{x.nivelMax ? 'hasta ' + NIVELES[x.nivelMax] : 'cualquiera'}</dd></div>
          <div><dt>Glifos por hechizo</dt><dd>{x.maxGlifos ?? 'los que quepan en tu libro'}</dd></div>
          <div><dt>Hechizos que guarda</dt><dd>{x.huecos ?? 1}</dd></div>
        </dl>
      {/if}
      {#if x.admite !== 'todas' && x.admite.length}<h3>{x.guarda ? 'Formas que admite' : 'Formas con las que funciona'}</h3><Fila l={x.admite.map((g) => GLIFO.get(g)).filter((g) => !!g)} />{/if}
      {#if x.poner.length}<h3>Cómo se le pone</h3><ol>{#each x.poner as p}<li>{p}</li>{/each}</ol>{/if}
      <h3>Cómo se usa</h3><p>{x.usar}</p>
      <h3>Lo que gasta</h3><p>{x.mana}</p>
    </article>
    <article class="carta">
      {#if x.ideal.length}<h3>Va muy bien para</h3><ul>{#each x.ideal as p}<li>{p}</li>{/each}</ul>{/if}
      {#if x.bonus.length}<h3>Ventajas</h3><ul>{#each x.bonus as p}<li>{p}</li>{/each}</ul>{/if}
      {#if x.limites.length}<h3>Límites</h3><ul>{#each x.limites as p}<li>{p}</li>{/each}</ul>{/if}
      {#each x.avisos as a}<p class="aviso">{a}</p>{/each}
      {#if suyos.length}<h3>Hechizos recomendados</h3>
        {#each suyos as h (h.id)}<button class="hech" onclick={() => { suena('pagina'); ir({ p: 'hechizos', vista: 'hechizos', tema: h.tema, id: h.id }); }}><b>{h.nombre}</b><Fila l={h.glifos} tam={24} /></button>{/each}{/if}
    </article>
  </div>
{:else}
  <div class="mandos"><h1>Dónde equiparlos</h1></div>
  <p class="suave">En qué libros, bastones, armas y torretas puedes meter un hechizo, y qué cambia en cada uno.</p>
  {#each SECCIONES as s (s.t)}
    <h2>{s.t}</h2>
    <div class="rejilla">
      {#each LANZADORES.filter(s.f) as o (o.id)}<button class="obj" data-obj={o.icono ? undefined : o.id} onclick={() => abre(o.id)}><Icono clave={icono(o)} tam={48} /><span><b>{o.nombre}</b><small>{o.resumen}</small></span></button>{/each}
    </div>
  {/each}
{/if}

<style>
  .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 6px; }
  .obj { display: flex; gap: 12px; padding: 8px; align-items: flex-start; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .obj:hover, .obj:focus-visible, .hech:hover { background: #e6d3f5; }
  .obj :global(img), .obj :global(.falta) { flex: none; }
  .obj span { display: grid; min-width: 0; } b { font-weight: 400; color: #5b1a86; } small { font-size: inherit; }
  .ficha { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; padding-top: 8px; align-items: start; }
  .cab { display: flex; gap: 12px; } .cab .hundido { flex: none; align-self: flex-start; }
  ol, ul { margin: 0; padding-left: 28px; display: grid; gap: 4px; } ul { list-style: square; }
  dl { margin: 0; display: grid; gap: 2px; } dl div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; } dd { margin: 0; text-align: right; color: var(--verde); text-shadow: var(--sombra); }
  .hech { display: grid; gap: 4px; padding: 6px 8px; background: #cfcfcf; }
  @media (max-width: 900px) { .ficha { grid-template-columns: minmax(0, 1fr); } }
</style>
