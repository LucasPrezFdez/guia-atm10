<script lang="ts">
  // Las arenas de L_Ender's Cataclysm juntas, y cómo se localiza cualquiera de ellas
  import { ir, nombre } from '../lib/estado.svelte';
  import { ARENAS, METODOS } from '../lib/arenas';
  import { JEFES } from '../lib/fichas.svelte';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';
  import Ranura from './Ranura.svelte';
  import Texto from './Texto.svelte';

  const DIMENSIONES = ['Overworld', 'Nether', 'End'];
  const grupos = DIMENSIONES.map((d) => ({ d, l: ARENAS.map((a) => ({ a, j: JEFES.find((j) => j.id === a.id)! })).filter((x) => x.j.dimension === d) }));
</script>

<article class="panel entra">
  <h1>Llegar a las arenas de Cataclysm</h1>
  <p>Pulsa un boss para ver el camino entero hasta su sala.</p>
  {#each grupos as g (g.d)}
    <h3>{g.d}</h3>
    <div class="rejilla">
      {#each g.l as { a, j } (a.id)}
        <button class="arena" onclick={() => { suena('pagina'); ir({ p: 'bosses', id: a.id }); }}>
          <Icono clave={'i/' + j.icono} tam={32} />
          <span><b>{j.nombre}</b><i>{a.lugar}</i><i>{a.biomas.join(', ')}</i><i>Ojo: <em>{nombre(a.ojo)}</em></i></span>
        </button>
      {/each}
    </div>
  {/each}
</article>
<section class="panel metodos">
  <h1>Cómo encontrarlas</h1>
  {#each METODOS as m, n (m.nombre)}
    <div class="metodo">
      <Ranura hueco={{ o: [m.icono] }} tam={32} />
      <div>
        <h3>{n + 1}. {m.nombre}</h3>
        <p><Texto t={m.para} /></p>
        <ol>{#each m.pasos as p}<li><Texto t={p} /></li>{/each}</ol>
        {#if m.datos.length}<ul>{#each m.datos as d}<li><Texto t={d} /></li>{/each}</ul>{/if}
      </div>
    </div>
  {/each}
</section>

<style>
  h1 { font-size: 24px; line-height: 32px; color: #202020; }
  h3 { color: #202020; padding: 10px 0 4px; }
  p, ol, ul { color: #202020; user-select: text; }
  .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px; }
  .arena { display: flex; align-items: flex-start; gap: 12px; padding: 8px 10px; text-align: left; background: #2b2b2b; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #101010, inset -2px -2px 0 #5a5a5a; }
  .arena:hover, .arena:focus-visible { background: #3a3a3a; }
  .arena span { min-width: 0; display: grid; overflow-wrap: anywhere; }
  .arena b { font-weight: 400; color: #ff8a8a; }
  .arena i, .arena em { font-style: normal; color: #b0b0b0; }
  .arena em { color: var(--amarillo); }
  .metodos { margin-top: 12px; }
  .metodo { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 12px; padding: 6px 0; border-top: 2px solid #a8a8a8; }
  .metodo h3 { padding-top: 0; }
  ol, ul { margin: 4px 0; padding-left: 24px; }
  ul { list-style: square; color: var(--panel-suave); }
</style>
