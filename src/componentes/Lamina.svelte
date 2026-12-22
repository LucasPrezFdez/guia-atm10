<script lang="ts">
  import { icono } from '../lib/api';
  import { EJEMPLOS, LAMINAS, PIEZAS, type Puesto } from '../lib/laminas';
  import { dibuja, medidas, type Opciones } from '../lib/maqueta';
  import { suena } from '../lib/sonido';

  let { cual }: { cual: string } = $props();
  const l = $derived(LAMINAS[cual]);
  let piso = $state<0 | 1 | undefined>();
  let resalta = $state<string>();
  const cuantas = (p: string) => l.puestos.filter((x) => x.pieza === p).length;
  const en = (x: number, y: number, z: number) => l.puestos.find((p) => p.x === x && p.y === y && p.z === z)?.pieza;
  const CASILLAS = Array.from({ length: 25 }, (_, i) => [(i % 5) - 2, Math.floor(i / 5) - 2]);
  const PISOS = [{ n: undefined, t: 'Todo' }, { n: 0, t: 'Piso 1' }, { n: 1, t: 'Piso 2' }] as const;

  type Dibujo = { puestos: Puesto[]; o: Opciones; pisos?: number };
  function maqueta(c: HTMLCanvasElement, d: () => Dibujo) {
    $effect(() => {
      let vale = true;
      const { puestos, o, pisos } = d();
      dibuja(c, puestos, o, () => vale, pisos).catch(() => {});
      return () => { vale = false; };
    });
  }
  const grande = medidas(56), chica = medidas(24, 3);
</script>

{#if l}
  <div class="lam">
    <div class="cab">
      <div><b>{l.titulo}</b><i>{l.frase}</i></div>
      <div class="pisos" role="group" aria-label="Qué piso se ve">
        {#each PISOS as p (p.t)}<button class="boton" class:activo={piso === p.n} aria-pressed={piso === p.n} onclick={() => { suena('clic'); piso = p.n; }}>{p.t}</button>{/each}
      </div>
    </div>
    <canvas style:aspect-ratio="{grande.ancho} / {grande.alto}" style:max-width="{grande.ancho}px" aria-label={l.titulo} use:maqueta={() => ({ puestos: l.puestos, o: { lado: 56, piso, resalta, numeros: l.piezas, huecos: l.huecos } })}></canvas>

    {#if l.huecos}
      <div class="claves">
        <span><u class="verde"></u>Estanterías, calaveras y velas. 16 huecos por piso</span>
        <span><u class="azul"></u>Aire: ni antorchas ni alfombras</span>
      </div>
      <div class="ejemplos">
        {#each EJEMPLOS as e (e.texto)}
          <div><canvas style:aspect-ratio="{chica.ancho} / {chica.alto}" aria-label={e.texto} use:maqueta={() => ({ puestos: e.puestos, o: { lado: 24 }, pisos: 3 })}></canvas><span class={e.bien ? 'bien' : 'mal'}>{e.texto}</span></div>
        {/each}
      </div>
    {:else}
      <div class="lista">
        {#each l.piezas as p, i (p)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="pieza" class:on={resalta === p} onmouseenter={() => (resalta = p)} onmouseleave={() => (resalta = undefined)}>
            <span class="n" style:background={PIEZAS[p].color}>{i + 1}</span>
            <span class="tx"><!-- svelte-ignore a11y_missing_attribute --><a class="obj" data-obj={PIEZAS[p].objeto}>{PIEZAS[p].nombre}</a><i>{PIEZAS[p].da}</i></span>
            <span class="x">×{cuantas(p)}</span>
          </div>
        {/each}
      </div>
      <div class="planos">
        {#each [0, 1] as y (y)}
          <div>
            <p>{y ? 'Piso 2: encima' : 'Piso 1: altura de la mesa'}</p>
            <div class="plano" role="img" aria-label="Plano del piso {y + 1}">
              {#each CASILLAS as [x, z] (x + ',' + z)}
                {@const p = en(x, y, z)}
                {@const m = Math.max(Math.abs(x), Math.abs(z))}
                <span class:aire={m === 1} class:apagada={!m && y === 1} class:floja={p && resalta && resalta !== p}>
                  {#if !m}<img src={icono('mc/bloques/mesa-arriba.png')} alt="" />
                  {:else if p}
                    {#if PIEZAS[p].calavera}<em style:background-image="url('{icono('mc/bloques/wither.png')}')"></em>{:else}<img src={icono('mc/bloques/' + PIEZAS[p].lado + '.png')} alt="" />{/if}
                    <span class="n" style:background={PIEZAS[p].color}>{l.piezas.indexOf(p) + 1}</span>
                  {/if}
                </span>
              {/each}
            </div>
          </div>
        {/each}
      </div>
      <p class="nota">Visto desde arriba. La esquina de arriba a la izquierda es la del fondo del dibujo.</p>
      <ol>{#each l.pasos as p (p)}<li>{p}</li>{/each}</ol>
      {#if l.marca}
        <div class="marca"><span style:background="#2c7a2f">Eterna<b>{l.marca[0]}</b></span><span style:background="#a63232">Quanta<b>{l.marca[1]} %</b></span><span style:background="#7a35b0">Arcana<b>{l.marca[2]} %</b></span></div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .lam { margin: 12px 0; padding: 14px; background: #241d30; color: #eee6f7; box-shadow: inset 2px 2px 0 #4d4066, inset -2px -2px 0 #120d1a, 0 0 0 2px #000; user-select: none; }
  .cab { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .cab > div:first-child { flex: 1; min-width: 240px; }
  b { font-weight: 400; color: #ffd86b; }
  i { font-style: normal; color: #bdb0d2; display: block; }
  .pisos { display: flex; gap: 4px; }
  canvas { display: block; width: 100%; margin: 8px auto; }
  .lista { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 4px; }
  .pieza { display: flex; align-items: center; gap: 10px; padding: 6px 8px; background: #ffffff0c; }
  .pieza.on { background: #ffffff24; }
  .tx { flex: 1; min-width: 0; }
  .lam a.obj { color: #9fdcff !important; border: 0 !important; background: none !important; }
  .lam a.obj:hover { color: #fff !important; }
  .lam a.obj :global(img) { background: #ffffff30; }
  .n { flex: none; display: grid; place-items: center; width: 24px; height: 24px; color: #111; box-shadow: 0 0 0 2px #111; }
  .x { color: #ffd86b; }
  .planos { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-top: 12px; }
  .planos p { text-align: center; }
  .plano { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px; padding: 2px; background: #0c0912; max-width: 300px; margin: 0 auto; }
  .plano > span { position: relative; aspect-ratio: 1; background: #24382a; display: grid; place-items: center; }
  .plano > .aire { background: #1f3b61; }
  .plano > .apagada { opacity: .3; }
  .plano > .floja { opacity: .25; }
  .plano img { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; }
  .plano em { position: absolute; inset: 8% 24% 24% 8%; background-size: 800% 400%; background-position: 14.2857% 33.3333%; image-rendering: pixelated; }
  .plano .n { position: absolute; right: 2px; bottom: 2px; }
  .nota { color: #bdb0d2; text-align: center; }
  ol li::marker { color: #ffd86b; }
  .marca { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .marca span { padding: 6px; text-align: center; color: #fff; text-shadow: var(--sombra); }
  .marca b { display: block; font-size: 24px; line-height: 32px; color: #fff; }
  .claves { display: grid; gap: 4px; }
  .claves span { display: flex; align-items: center; gap: 10px; }
  u { flex: none; width: 24px; height: 24px; box-shadow: 0 0 0 2px #111; }
  .verde { background: #3fae52; }
  .azul { background: #3f82c4; }
  .ejemplos { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 12px; text-align: center; }
  .bien { color: #7ff08a; }
  .mal { color: #ff9090; }
</style>
