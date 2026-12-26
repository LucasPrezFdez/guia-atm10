<script lang="ts">
  // Un texto cualquiera con enlaces a los jefes, conceptos y objetos que menciona
  import { ajustes, globoObjeto, ir, tutorialDe } from '../lib/estado.svelte';
  import { globoFicha, objetoLlamado, significado, trocea, type Trozo } from '../lib/fichas.svelte';
  import { getContext } from 'svelte';
  import { ayuda } from '../lib/acciones';
  import { suena } from '../lib/sonido';

  let { t, objetos = true, negro = false }: { t: string; objetos?: boolean; negro?: boolean } = $props();

  // En la guía de un boss, su propio nombre no se enlaza: tampoco «Hydra» en la de «Hydra (Ice and Fire)», que llevaría a la otra
  const propia = getContext<string | undefined>('ficha-propia'), suNombre = getContext<string | undefined>('nombre-propio');
  // Dos objetos con el mismo nombre: el que usan las guías
  const CUAL: Record<string, string> = { 'Cinder Essence': 'o/irons_spellbooks:cinder_essence' };

  // «Iron Ingot», «Nature's Compass», «Block of Steel»: palabras con mayúscula seguidas
  const NOMBRE = /(?<![\p{L}\p{N}'])[A-Z][\w'’-]*(?:(?: (?:of|the|and|on|a|in))* (?:[A-Z][\w'’-]*|\([A-Z][\w ]*\)))*/gu;
  const MODPACK = /^(minecraft|alltheores|allthemodium|allthetweaks):/;
  function clave(s: string) {
    if (s === suNombre) return '';
    const c = CUAL[s] ?? significado(s);
    if (c) return c === propia ? '' : c;
    const bloque = s.match(/^(.+) Blocks?$/)?.[1];
    const id = objetoLlamado(s) || (/[^s]s$/.test(s) ? objetoLlamado(s.slice(0, -1)) : '') || (bloque ? objetoLlamado('Block of ' + bloque) : '');
    // Una palabra suelta puede ser cualquier cosa: solo vale si es del juego o del propio modpack
    return id && (s.includes(' ') || MODPACK.test(id)) ? 'o/' + id : '';
  }
  /** El trozo más largo que es un objeto. De un nombre de varias palabras no se enlaza una suelta: «Ore Hammer» no es un «Hammer». */
  function dentro(n: string): Trozo[] {
    // Los biomas no son objetos: «The Other Soul Sand Valley» no habla de la Soul Sand
    if (/^The Other [A-Z]| (Valley|Desert Hills)$/.test(n)) return [{ t: n }];
    const p = n.split(' ');
    for (let largo = p.length; largo > (p.length > 1 ? 1 : 0); largo--) for (let i = 0; i + largo <= p.length; i++) {
      const s = p.slice(i, i + largo).join(' ');
      if (!/^[A-Z]/.test(s) || s.length < 4) continue;
      const que = clave(s);
      if (que) return [{ t: p.slice(0, i).join(' ') + (i ? ' ' : '') }, { t: s, clave: que }, { t: (i + largo < p.length ? ' ' : '') + p.slice(i + largo).join(' ') }].filter((x) => x.t);
    }
    return [{ t: n }];
  }
  function conObjetos(s: string): Trozo[] {
    const l: Trozo[] = [];
    let i = 0;
    for (const m of s.matchAll(NOMBRE)) {
      // La primera palabra de una frase lleva mayúscula aunque no sea un nombre
      const empieza = !m[0].includes(' ') && /(^|[.!?:\n]\s*)$/.test(s.slice(0, m.index));
      if (empieza) continue;
      l.push({ t: s.slice(i, m.index) }, ...dentro(m[0]));
      i = m.index + m[0].length;
    }
    l.push({ t: s.slice(i) });
    return l.filter((x) => x.t);
  }
  // Un botón de verdad no deja que la coma de detrás se quede en su línea
  const intro = (e: KeyboardEvent) => { if (e.key === 'Enter') (e.currentTarget as HTMLElement).click(); };
  const trozos = $derived(trocea(t).map((x) => (x.clave && (x.clave === propia || x.t === suNombre) ? { t: x.t } : x)).flatMap((x) => (x.clave || !objetos ? [x] : conObjetos(x.t))));
</script>

{#each trozos as x}{#if x.clave?.startsWith('o/')}{@const id = x.clave.slice(2)}<span role="button" tabindex="0" onkeydown={intro} class="obj" class:negro data-obj={id} onclick={() => { suena('clic'); ir({ p: 'recetas', id, rol: 0 }); }} oncontextmenu={(e) => { e.preventDefault(); ir({ p: 'recetas', id, rol: 1 }); }} use:ayuda={() => globoObjeto(id)}>{x.t}</span>{:else if x.clave?.startsWith('t/')}{@const [id, seccion] = x.clave.slice(2).split('#')}<span role="button" tabindex="0" onkeydown={intro} class="ficha" class:negro onclick={() => { suena('pagina'); ir({ p: 'tutorial', id, seccion }); }} use:ayuda={() => ({ titulo: tutorialDe(id)?.nombre ?? '', lineas: ['Abrir tutorial'] })}>{x.t}</span>{:else if x.clave}<span role="button" tabindex="0" onkeydown={intro} class="ficha" class:jefe={x.clave.startsWith('b/')} class:negro data-ficha={x.clave} use:ayuda={() => globoFicha(x.clave!, ajustes.teclaNombre)}>{x.t}</span>{:else}{x.t}{/if}{/each}

<style>
  span { cursor: pointer; border-bottom: 2px solid; text-shadow: inherit; user-select: text; }
  .obj { color: #0b4f77; border-color: #0b4f7760; }
  .ficha { color: #5a2470; border-color: #5a247060; }
  .jefe { color: #9b1c1c; border-color: #9b1c1c60; }
  .obj.negro { color: #8fd8ff; border-color: #8fd8ff60; }
  .ficha.negro { color: #e0a8ff; border-color: #e0a8ff60; }
  .jefe.negro { color: #ff8a8a; border-color: #ff8a8a60; }
  span:hover { background: #ffe9a3; color: #000; }
</style>
