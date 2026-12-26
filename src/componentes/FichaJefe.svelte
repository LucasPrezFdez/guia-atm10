<script lang="ts">
  // Vida, daño, ataques, botín y consejos de un jefe. `corta`: lo justo para la ventana rápida.
  import { enPartida, ir, juego, nombre, nombreMod, tutorialDe } from '../lib/estado.svelte';
  import { danoDe, tipoJefe, vidaDe, type Jefe } from '../lib/fichas.svelte';
  import { ayuda, num } from '../lib/acciones';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';
  import Ranura from './Ranura.svelte';
  import Texto from './Texto.svelte';

  // `tecnica`: sin lo que ya cuenta su guía de caza. `parte`: un solo trozo, para ponerlo dentro de esa guía
  let { j, corta = false, parte, tecnica = !!parte }: { j: Jefe; corta?: boolean; tecnica?: boolean; parte?: 'cifras' | 'ataques' | 'botin' } = $props();
  const pic = (x: string) => `url(http://icono.localhost/mc/gui/hud/${x}.png)`;
  const tutorial = $derived(tutorialDe(j.tutorial ?? ''));
  // Cuántos golpes sin armadura aguanta el jugador, con su vida de verdad si está jugando
  const vida = $derived((enPartida() && juego.partida?.vidaMax) || 20);
  const unidades = (n: string) => (/[a-z]/i.test(n) ? n : n + ' unidades');
  // En la casilla solo va la cifra; si el texto dice más («5 al salir del suelo; 20 el mordisco»), entero en una línea debajo
  const cifra = (t: string, n: number | null | undefined) => (/^[\d.,]+$/.test(t) ? t : t.match(/^\d[\d.]*(?:,\d+)?(?:-\d[\d.]*(?:,\d+)?)?(?=$|[\s;,(+])/)?.[0] ?? (/^\d/.test(t) && n ? num(n) : 'Varía'));
  const cVida = $derived(cifra(vidaDe(j), j.vida)), cDano = $derived(cifra(danoDe(j), j.dano));
  const golpes = $derived(j.dano ? Math.ceil(vida / j.dano) : 0);
</script>

{#if !parte || parte === 'cifras'}
<div class="cifras">
  {#if vidaDe(j)}<div class="cifra vida" use:ayuda={() => ({ titulo: 'Vida', lineas: ['2 puntos son un corazón', 'Tú empiezas con 20'] })}><span class="pic" style:background-image="{pic('heart/full')}, {pic('heart/container')}"></span><b>{cVida}</b><i>Vida</i></div>{/if}
  {#if danoDe(j)}<div class="cifra" use:ayuda={() => ({ titulo: 'Daño de su golpe normal', lineas: ['Sin contar tu armadura, en dificultad normal', ...(golpes ? [golpes === 1 ? `Con ${num(vida)} de vida y sin armadura te mata de un golpe` : `Con ${num(vida)} de vida y sin armadura aguantas ${num(golpes - 1)} ${golpes === 2 ? 'golpe' : 'golpes'}`] : [])] })}><Icono clave="i/minecraft:iron_sword" tam={24} /><b>{cDano}</b><i>Daño</i></div>{/if}
  {#if j.armadura != null}<div class="cifra" use:ayuda={() => ({ titulo: 'Armadura', lineas: ['Quita parte del daño que le haces', ...(j.dureza ? [`Dureza: ${j.dureza}`] : [])] })}><span class="pic" style:background-image={pic('armor_full')}></span><b>{j.armadura}{j.dureza ? ` + ${j.dureza}` : ''}</b><i>Armadura{j.dureza ? ' + dureza' : ''}</i></div>{/if}
  {#if j.topeGolpe}<div class="cifra" use:ayuda={() => ({ titulo: 'Lo máximo que le quita un golpe', lineas: ['Aunque tu arma haga más daño'] })}><Icono clave="i/minecraft:shield" tam={24} /><b>{num(j.topeGolpe)}</b><i>Tope por golpe</i></div>{/if}
  {#if j.exp && !corta}<div class="cifra"><Icono clave="i/minecraft:experience_bottle" tam={24} /><b>{num(j.exp)}</b><i>Experiencia</i></div>{/if}
</div>

<dl>
  {#if vidaDe(j) && cVida !== vidaDe(j)}<div><dt>Vida</dt><dd>{vidaDe(j)}</dd></div>{/if}
  {#if danoDe(j) && cDano !== danoDe(j)}<div><dt>Daño</dt><dd><Texto t={danoDe(j)} /></dd></div>{/if}
  {#if !tecnica}<div><dt>Dónde está</dt><dd><Texto t={j.donde} /></dd></div>{/if}
  {#if j.invocar && !tecnica}<div><dt>Cómo aparece</dt><dd><Texto t={j.invocar} /></dd></div>{/if}
  {#if !corta && !tecnica && j.repetir}<div><dt>Repetirlo</dt><dd><Texto t={j.repetir} /></dd></div>{/if}
  {#if j.necesita?.length && !tecnica}<div><dt>Lleva</dt><dd><span class="objs">{#each j.necesita as x (x)}<Ranura hueco={{ o: [x] }} tam={32} />{/each}</span></dd></div>{/if}
  {#if !corta && j.topes}<div><dt>Defensa</dt><dd><Texto t={j.topes} /></dd></div>{/if}
  {#if j.inmune?.length}<div><dt>Le da igual</dt><dd><Texto t={j.inmune.join(' · ')} /></dd></div>{/if}
  {#if j.debil?.length}<div><dt>Punto débil</dt><dd class="bien"><Texto t={j.debil.join(' · ')} /></dd></div>{/if}
</dl>
{/if}

{#if j.ataques.length && (!parte || parte === 'ataques')}
  {#if !parte}<h3>Ataques</h3>{/if}
  <table><tbody>
    {#each j.ataques as a}<tr><th>{a.nombre}{#if a.dano}<b>{a.dano}</b>{/if}</th><td><Texto t={a.que} objetos={false} /></td></tr>{/each}
  </tbody></table>
{/if}
{#if j.fases?.length && (!parte || parte === 'ataques')}<h3>Fases</h3><ul>{#each j.fases as x}<li><Texto t={x} /></li>{/each}</ul>{/if}
{#if j.consejos.length && !tecnica}<h3>Cómo ganarle</h3><ul>{#each corta ? j.consejos.slice(0, 3) : j.consejos as x}<li><Texto t={x} /></li>{/each}</ul>{/if}
{#if j.suelta.length && (!parte || parte === 'botin')}
  {#if !parte}<h3>Suelta</h3>{/if}
  <div class="botin">
    {#each j.suelta as b}<div>{#if b.o}<Ranura hueco={{ o: [b.o] }} tam={32} />{/if}<span>{#if b.o}{nombre(b.o)}{/if}{#if b.n && b.n !== '1'}<i>{unidades(b.n)}</i>{/if}{#if b.p != null && b.p < 1}<i>{num(+(b.p * 100).toFixed(1))} % de las veces</i>{/if}</span></div>{/each}
  </div>
{/if}
{#if tutorial && !corta && (!parte || parte === 'botin')}
  <button class="boton" onclick={() => { suena('pagina'); ir({ p: 'tutorial', id: tutorial.id, seccion: j.seccion }); }}><Icono clave={'t/' + tutorial.id} tam={24} />Tutorial: {tutorial.nombre}</button>
{/if}
{#if corta}<p class="de">{tipoJefe(j)} de {nombreMod(j.mod)}</p>{/if}

<style>
  .cifras { display: flex; flex-wrap: wrap; gap: 4px; padding: 6px 0; }
  .cifra { flex: 1 1 100px; display: grid; grid-template-columns: 24px 1fr; column-gap: 6px; align-items: center; padding: 6px 8px; background: #2b2b2b; color: #fff; text-shadow: var(--sombra); box-shadow: inset 2px 2px 0 #101010, inset -2px -2px 0 #5a5a5a; }
  .cifra b { font-weight: 400; overflow-wrap: anywhere; }
  .cifra i { grid-column: 1 / -1; font-style: normal; color: #b0b0b0; }
  .vida b { color: var(--rojo); }
  .pic { width: 18px; height: 18px; background-size: 18px; image-rendering: pixelated; }
  dl { margin: 0; display: grid; gap: 4px; padding: 4px 0; }
  dl div { display: grid; grid-template-columns: 124px minmax(0, 1fr); gap: 8px; }
  .objs { display: flex; flex-wrap: wrap; }
  dt { color: var(--panel-suave); }
  dd { margin: 0; color: #202020; overflow-wrap: anywhere; user-select: text; }
  .bien { color: #1d5c1d; }
  h3 { color: #202020; padding: 10px 0 4px; border-bottom: 2px solid #a0a0a0; margin-bottom: 4px; }
  table { border-collapse: collapse; width: 100%; user-select: text; }
  th, td { text-align: left; vertical-align: top; padding: 5px 8px 5px 0; border-bottom: 2px solid #b4b4b4; font-weight: 400; color: #202020; }
  th { width: 34%; min-width: 120px; overflow-wrap: anywhere; }
  th b { display: block; font-weight: 400; color: #9b1c1c; }
  tr:last-child > * { border-bottom: 0; }
  ul { margin: 0; padding: 0 0 0 20px; list-style: square; user-select: text; color: #202020; }
  li { padding: 2px 0; }
  .botin { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 4px 12px; }
  .botin div { display: flex; align-items: center; gap: 10px; color: #202020; min-width: 0; }
  .botin span { min-width: 0; overflow-wrap: anywhere; }
  .botin i { font-style: normal; color: var(--panel-suave); display: block; line-height: 20px; }
  .boton { margin-top: 12px; white-space: normal; }
  .de { padding-top: 8px; color: #2f3fb0; }
</style>
