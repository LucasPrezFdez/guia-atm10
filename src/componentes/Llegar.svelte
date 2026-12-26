<script lang="ts">
  // Cómo encontrar la arena de un jefe y llegar hasta su sala
  import { ir, nombre } from '../lib/estado.svelte';
  import { BRUJULA, type Arena } from '../lib/arenas';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';
  import Ranura from './Ranura.svelte';
  import Texto from './Texto.svelte';

  let { a }: { a: Arena } = $props();
</script>

<section class="llegar" aria-label="Cómo llegar">
  <h3>Cómo llegar: {a.lugar}</h3>
  <div class="busca">
    <div><Ranura hueco={{ o: [a.ojo] }} tam={32} /><span><i>Lanza su ojo y síguelo</i><b>{nombre(a.ojo)}</b></span></div>
    <div><Ranura hueco={{ o: [BRUJULA] }} tam={32} /><span><i>O en la Explorer's Compass busca</i><b>{a.brujula}</b></span></div>
  </div>
  <dl>
    <div><dt>Bioma</dt><dd><Texto t={a.biomas.join(' · ')} objetos={false} /></dd></div>
    <div><dt>Altura</dt><dd>{a.altura}</dd></div>
    <div><dt>Tamaño</dt><dd>{a.tamano}</dd></div>
    <div><dt>Cada cuánto</dt><dd>{a.separacion}</dd></div>
    <div><dt>Se reconoce</dt><dd><Texto t={a.reconocer} /></dd></div>
  </dl>
  {#if a.atajo}<p class="atajo"><b>Lo más rápido</b><Texto t={a.atajo} /></p>{/if}
  <h4>Lleva</h4>
  <div class="lleva">{#each a.lleva as x (x.o)}<div><Ranura hueco={{ o: [x.o] }} tam={32} /><span>{nombre(x.o)}<i>{x.por}</i></span></div>{/each}</div>
  <h4>Paso a paso</h4>
  <ol>{#each a.pasos as p, n}<li><span class="n">{n + 1}</span><div><b>{p.t}</b><Texto t={p.d} /></div>{#if p.o}<Ranura hueco={{ o: [p.o] }} tam={32} />{/if}</li>{/each}</ol>
  <h4 class="mal">Cuidado</h4>
  <ul>{#each a.ojo_con as x}<li><Texto t={x} /></li>{/each}</ul>
  <button class="boton" onclick={() => { suena('pagina'); ir({ p: 'bosses', id: 'arenas' }); }}><Icono clave={'i/' + BRUJULA} tam={24} />Ver todas las arenas y cómo encontrarlas</button>
</section>

<style>
  .llegar { margin: 8px 0 4px; padding: 2px 12px 12px; background: #d6d6d6; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; color: #202020; }
  h3 { padding: 8px 0 6px; }
  h4 { font-weight: 400; color: #2f3fb0; padding: 10px 0 4px; }
  h4.mal { color: #9b1c1c; }
  .busca { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 4px; }
  .busca div { display: flex; align-items: center; gap: 10px; padding: 6px 10px; background: #2b2b2b; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #101010, inset -2px -2px 0 #5a5a5a; }
  .busca span, .lleva span { min-width: 0; display: grid; overflow-wrap: anywhere; }
  .busca i { font-style: normal; color: #b0b0b0; }
  .busca b { font-weight: 400; color: var(--amarillo); user-select: text; }
  dl { margin: 0; display: grid; gap: 4px; padding: 8px 0 4px; }
  dl div { display: grid; grid-template-columns: 124px minmax(0, 1fr); gap: 8px; }
  dt { color: var(--panel-suave); }
  dd { margin: 0; overflow-wrap: anywhere; user-select: text; }
  .atajo { margin: 6px 0 0; padding: 6px 10px; background: #c4dcc0; box-shadow: inset 4px 0 0 #1d5c1d; user-select: text; }
  .atajo b { display: block; font-weight: 400; color: #1d5c1d; }
  .lleva { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 4px 12px; }
  .lleva div { display: flex; align-items: center; gap: 10px; }
  .lleva i { font-style: normal; color: var(--panel-suave); line-height: 20px; }
  ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  ol li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 10px; align-items: start; padding: 6px 0; border-top: 2px solid #b4b4b4; user-select: text; }
  ol li:first-child { border-top: 0; }
  ol b { display: block; font-weight: 400; color: #1d5c1d; }
  .n { display: grid; place-items: center; width: 28px; height: 28px; background: #2b2b2b; color: var(--amarillo); text-shadow: var(--sombra); }
  ul { margin: 0; padding: 0 0 0 20px; list-style: square; user-select: text; }
  .boton { margin-top: 12px; white-space: normal; }
</style>
