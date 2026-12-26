<script lang="ts">
  // Lo que da el equipo entero, al momento. Con otro equipo al lado, enseña la diferencia
  import { ayuda } from '../../lib/acciones';
  import { equipoIndice } from '../../lib/equipo/equipo.svelte';
  import { ARM, DUR, EMP, type Resultado } from '../../lib/equipo/motor';
  import { aporte, cifra, nombreAtributo, signo, TEMAS, temaDe, valorDe } from '../../lib/equipo/textos';
  import Texto from '../Texto.svelte';

  let { r, otro = null, nombreOtro = '' }: { r: Resultado; otro?: Resultado | null; nombreOtro?: string } = $props();
  const fichas = $derived(equipoIndice()!.atributos);
  const PRIMERO = [ARM, DUR, EMP, 'minecraft:generic.max_health'];
  // Un +15 % de algo que vale 0 no es nada: no se enseña
  const toca = (x: Resultado | null, id: string) => { const t = x?.atr.get(id); return !!t?.partes.length && t.n !== t.base; };
  const ids = $derived([...new Set([...PRIMERO, ...r.atr.keys(), ...(otro?.atr.keys() ?? [])])].filter((x) => PRIMERO.includes(x) || toca(r, x) || toca(otro, x)));
  const de = (x: Resultado | null, id: string) => x?.atr.get(id)?.n ?? fichas[id]?.base ?? 0;
  const dif = (id: string) => (otro ? Math.round((de(r, id) - de(otro, id)) * 1e4) / 1e4 : 0);
  const prots = $derived([['todo', 'De casi todo'], ['fuego', 'Además, de fuego'], ['explosion', 'Además, de explosiones'], ['proyectiles', 'Además, de proyectiles'], ['caida', 'Además, de caídas']].filter(([k]) => r.prot[k as keyof Resultado['prot']]) as [keyof Resultado['prot'], string][]);
  const temas = $derived([...TEMAS.map((x) => x.t), 'Y además'].map((t) => ({ t, l: r.efectos.filter((e) => temaDe(e.k) === t) })).filter((x) => x.l.length));
  const pierde = $derived(otro ? otro.efectos.filter((e) => !r.efectos.some((x) => x.k === e.k && x.n === e.n)) : []);
</script>

<dl>
  {#each ids as id (id)}
    {@const t = r.atr.get(id)}{@const f = fichas[id]}{@const d = dif(id)}
    <div use:ayuda={() => ({ titulo: nombreAtributo(f, id), lineas: [f?.t ?? '', t?.base ? `De partida: ${valorDe(f, t.base)}` : '', ...(t?.partes ?? []).map((x) => `${x.de}: ${aporte(f, x)}`), t?.tope ? `Tope del juego: ${valorDe(f, f!.max!)}` : ''].filter(Boolean) })}>
      <dt>{nombreAtributo(f, id)}</dt>
      <dd class:tope={t?.tope}>{valorDe(f, de(r, id))}{#if d}<i class:mal={d < 0}>{f?.formato === 'porcentaje' ? signo(d * 100 * (f.escala ?? 1)) + ' %' : signo(d)}</i>{/if}</dd>
    </div>
  {/each}
  {#each prots as [k, t] (k)}<div><dt>Protection: {t.toLowerCase()}</dt><dd>−{cifra(Math.min(85, r.prot[k] * 2.5))} %</dd></div>{/each}
</dl>
{#if otro}<p class="suave">En verde o rojo, la diferencia con «{nombreOtro}».</p>{/if}
{#each r.faltan as f}<p class="suave">Con {f.n} {f.n === 1 ? 'pieza' : 'piezas'} más de {f.conjunto.nombre}: {f.junta.n}.</p>{/each}
<h2>Qué hace puesto</h2>
{#each temas as x (x.t)}
  <h3>{x.t}</h3>
  <ul>{#each x.l as e}<li><b>{e.n}.</b> <Texto t={e.t} /> <i>({e.de.length > 3 ? `${e.de.length} piezas` : e.de.join(', ')})</i></li>{/each}</ul>
{:else}<p class="suave">Nada especial: solo protege.</p>{/each}
{#if pierde.length}<h3 class="aviso">Solo lo tiene «{nombreOtro}»</h3><ul>{#each pierde as e}<li><b>{e.n}.</b> <Texto t={e.t} /></li>{/each}</ul>{/if}

{#if r.avisos.length}<h3>Ten en cuenta</h3>{#each r.avisos as a}<p class="aviso"><Texto t={a} /></p>{/each}{/if}

<style>
  dl { margin: 0; display: grid; gap: 2px; }
  dl div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; }
  dd { margin: 0; color: var(--verde); text-shadow: var(--sombra); white-space: nowrap; } dd.tope { color: var(--oro); }
  dd i { font-style: normal; color: #8dff8d; margin-left: 10px; } dd i.mal { color: var(--rojo); }
  h3 { color: #5b1a86; padding-top: 8px; }
  ul { margin: 0; padding-left: 20px; list-style: square; user-select: text; } li { padding: 2px 0; }
  li b { font-weight: 400; color: #1d5c1d; } li i { font-style: normal; color: var(--panel-suave); }
  p { padding-top: 6px; }
</style>
