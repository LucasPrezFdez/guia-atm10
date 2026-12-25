<script lang="ts">
  // Lo que hace un hechizo, glifo a glifo, con los números de esa combinación
  import type { Frase, Glifo } from '../../lib/ars/motor';
  import { ampDeFoco, cifra, focoPuesto, frases, lineas, numerosDelMago, type Linea } from '../../lib/ars/ars.svelte';
  import Icono from '../Icono.svelte';

  let { l, conMago = false, largo = false }: { l: Glifo[]; conMago?: boolean; largo?: boolean } = $props();
  type Parte = { f: Frase; l: Linea[]; n: number };
  const partes = $derived(frases(l).map((f) => ({ f, l: lineas(f, conMago ? numerosDelMago().poder : 0, conMago ? ampDeFoco(f.glifo, focoPuesto()) : 0), n: 1 })).map((p): Parte => (largo ? p : { ...p, l: p.l.filter((x) => x.clase !== 'otro' && x.clase !== 'velocidad') }))
    // En las tarjetas sobra una forma sin aumentos: solo repite lo de siempre
    .filter((p) => largo || (p.l.length && (p.f.glifo.tipo !== 'forma' || p.f.aumentos.length)))
    // Los que se repiten iguales (Cut, Delay, Cut, Delay…) salen una vez, con las veces
    .reduce<Parte[]>((r, p) => {
      const igual = !largo && r.find((x) => x.f.glifo === p.f.glifo && x.f.aumentos.map((a) => a.id).join() === p.f.aumentos.map((a) => a.id).join());
      if (igual) igual.n++; else r.push({ ...p });
      return r;
    }, []));
</script>

<div class="partes">
  {#each partes as p}
    <div class="parte">
      <h4><Icono clave={'i/' + p.f.glifo.id} tam={24} />{p.f.glifo.nombre}{#if p.n > 1}{' '}×{p.n}{/if}</h4>
      {#if largo}
        <p>{p.f.glifo.resumen}</p>
        {#each new Set(p.f.aumentos) as a}<p class="au"><b>{a.nombre}{#if p.f.aumentos.filter((x) => x === a).length > 1}{' '}×{cifra(p.f.aumentos.filter((x) => x === a).length)}{/if}:</b> {p.f.glifo.aumentos[a.id] ?? 'No lo admite.'}</p>{/each}
      {/if}
      {#if p.l.length}<dl>{#each p.l as x}<div class={x.clase}><dt>{x.que}{#if x.si}<i>{x.si}</i>{/if}</dt><dd>{x.valor}</dd></div>{/each}</dl>{/if}
    </div>
  {/each}
</div>

<style>
  .partes { display: grid; gap: 8px; }
  h4 { margin: 0; display: flex; align-items: center; gap: 8px; font-weight: 400; color: #5b1a86; }
  p { color: #202020; }
  .au { padding-left: 32px; color: var(--panel-suave); } .au b { font-weight: 400; color: #202020; }
  dl { margin: 2px 0 0; display: grid; gap: 2px; }
  dl div { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; }
  dt { min-width: 0; } dt i { display: block; font-style: normal; color: #a48fb5; }
  dd { margin: 0; flex: none; max-width: 55%; color: var(--verde); text-shadow: var(--sombra); text-align: right; }
  .dano dd { color: #ff7b6b; } .cura dd { color: #ff9ed2; } .radio dd, .distancia dd { color: var(--aqua); } .duracion dd, .efecto dd { color: var(--amarillo); }
</style>
