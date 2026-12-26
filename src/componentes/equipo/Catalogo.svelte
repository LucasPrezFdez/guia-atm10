<script lang="ts">
  // Todas las armaduras del modpack, con lo que da cada pieza
  import { ajustarRuta, ir, nombreMod } from '../../lib/estado.svelte';
  import { alVer } from '../../lib/acciones';
  import { suena } from '../../lib/sonido';
  import { CLASES, conjuntoEntero, crearEquipo, equipoDatos, nombreDe, nombrePieza, NOMBRE_HUECO } from '../../lib/equipo/equipo.svelte';
  import { cifra, lineaAtributo, tipoDe, valorDe } from '../../lib/equipo/textos';
  import { EMP, HUECOS, sitios, type Conjunto } from '../../lib/equipo/motor';
  import Icono from '../Icono.svelte';
  import Texto from '../Texto.svelte';

  let { id, busca = '' }: { id?: string; busca?: string } = $props();
  // svelte-ignore state_referenced_locally
  let q = $state(busca), clase = $state(''), mod = $state(''), orden = $state<'armadura' | 'dureza' | 'nombre'>('armadura'), cuantos = $state(24);
  const datos = $derived(equipoDatos()!);
  const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const suma = (c: Conjunto, k: 'arm' | 'dur') => HUECOS.reduce((s, h) => s + Math.max(0, ...c.piezas.filter((z) => z.h === h).map((z) => z[k] ?? 0)), 0);
  const fichas = $derived(datos.conjuntos.map((c) => ({ c, arm: suma(c, 'arm'), dur: suma(c, 'dur'), texto: plano([c.nombre, nombreMod(c.mod), ...c.piezas.flatMap((z) => [z.id, nombrePieza(z.id), ...z.pas.map((p) => p.n)]), ...c.juntas.map((j) => j.n)].join(' ')) })));
  const mods = $derived([...new Set(datos.conjuntos.map((c) => c.mod))].map((m) => ({ m, n: nombreMod(m) })).sort((a, b) => a.n.localeCompare(b.n)));
  const lista = $derived(fichas.filter((f) => (!clase || f.c.clase === clase) && (!mod || f.c.mod === mod) && plano(q).split(/\s+/).every((p) => f.texto.includes(p)))
    .sort((a, b) => (a.c.id === id ? -1 : b.c.id === id ? 1 : orden === 'nombre' ? a.c.nombre.localeCompare(b.c.nombre) : orden === 'dureza' ? b.dur - a.dur || b.arm - a.arm : b.arm - a.arm || b.dur - a.dur)));
  const piezas = $derived(new Set(lista.flatMap((f) => f.c.piezas.map((z) => z.id))).size);
  $effect(() => { q; clase; mod; orden; cuantos = 24; });
  let abiertas = $state<Record<string, boolean>>({});
  const abierta = (c: Conjunto) => abiertas[c.id] ?? c.id === id;
  /** Lo que tienen todas las piezas se dice una sola vez */
  const comunes = (c: Conjunto) => (c.piezas.length < 2 ? [] : c.piezas[0].pas.filter((p) => c.piezas.every((z) => z.pas.some((x) => x.n === p.n && x.t === p.t))));
  /** Los huecos iguales en todas las piezas (los orbes, casi siempre) también se dicen una vez */
  const huecosComunes = (c: Conjunto) => (c.piezas.length < 2 ? [] : Object.entries(c.piezas[0].huecos ?? {}).filter(([t, x]) => c.piezas.every((z) => JSON.stringify(z.huecos?.[t]) === JSON.stringify(x))));
  const textoHueco = ([t, x]: [string, number | number[]]) => t === 'modulos-de' ? `Módulos: ${x} casillas` : t === 'mejoras-nv' ? tipoDe(t).nombre : `${tipoDe(t).nombre}: ${Array.isArray(x) ? 'niveles ' + x.join(', ') : x}`;
  function usa(c: Conjunto) { suena('orbe'); crearEquipo(c.nombre, conjuntoEntero(c)); ajustarRuta({ p: 'equipo', vista: 'armar' }); }
</script>

<div class="mandos"><h1>Todas las armaduras</h1><input class="campo" bind:value={q} placeholder="Nombre, mod o lo que hace" aria-label="Buscar armaduras" spellcheck="false" /></div>
<div class="filtros">
  {#each CLASES as c (c.id)}<button class="chip" aria-pressed={clase === c.id} onclick={() => { suena('clic'); clase = clase === c.id ? '' : c.id; }}><Icono clave={c.icono} tam={24} />{c.nombre}</button>{/each}
  <select bind:value={mod} aria-label="Mod"><option value="">Todos los mods</option>{#each mods as m (m.m)}<option value={m.m}>{m.n}</option>{/each}</select>
  <select bind:value={orden} aria-label="Orden"><option value="armadura">Más armadura</option><option value="dureza">Más dureza</option><option value="nombre">Por nombre</option></select>
</div>
<p class="suave">{lista.length} {lista.length === 1 ? 'conjunto' : 'conjuntos'}, {piezas} {piezas === 1 ? 'pieza' : 'piezas'}.</p>
<div class="conjuntos">
  {#each lista.slice(0, cuantos) as f (f.c.id)}
    {@const c = f.c}{@const juntas = comunes(c)}{@const de4 = huecosComunes(c)}
    <article class="carta" class:sel={c.id === id}>
      <button class="cab" aria-expanded={abierta(c)} onclick={() => { suena('clic'); abiertas[c.id] = !abierta(c); }}>
        <span class="dibujos">{#each c.piezas.slice(0, 4) as z (z.id)}<Icono clave={'i/' + z.id} tam={32} />{/each}</span>
        <span class="tx"><b>{c.nombre}</b><i>{nombreMod(c.mod)} · {CLASES.find((x) => x.id === c.clase)?.nombre}</i></span>
        <span class="etis"><span class="eti">{cifra(f.arm)} de armadura</span>{#if f.dur}<span class="eti">{cifra(f.dur)} de dureza</span>{/if}</span>
      </button>
      {#if abierta(c)}
        <table><thead><tr><th>Pieza</th><th>Armadura</th><th>Dureza</th><th>Empuje</th><th>Durabilidad</th><th>Encant.</th></tr></thead><tbody>
          {#each c.piezas as z (z.id)}
            <tr><td><button class="pz" data-obj={z.id} onclick={() => { suena('clic'); ir({ p: 'recetas', id: z.id, rol: 0 }); }}><Icono clave={'i/' + z.id} tam={24} />{nombreDe(z, c)}</button></td>
              <td>{z.arm ?? '?'}</td><td>{z.dur == null ? '?' : cifra(z.dur)}</td><td>{z.emp == null ? '?' : valorDe(datos.atributos[EMP], z.emp)}</td><td>{z.uso == null ? '?' : z.uso ? cifra(z.uso) : 'No se gasta'}</td><td>{z.enc ?? '?'}</td></tr>
          {/each}
        </tbody></table>
        {#each c.piezas.length > 12 ? [] : c.piezas as z (z.id)}
          {@const propias = z.pas.filter((p) => !juntas.some((x) => x.n === p.n && x.t === p.t))}{@const h = Object.entries(z.huecos ?? {}).filter(([t]) => !de4.some(([o]) => o === t))}
          {#if propias.length || z.atr.length || h.length}
            <div class="pieza"><h3>{c.piezas.length > 1 ? NOMBRE_HUECO[z.h] : 'Qué hace'}</h3>
              {#if z.atr.length || h.length}<div class="etis">{#each z.atr as a}<span class="eti mana">{lineaAtributo(datos.atributos, a)}</span>{/each}{#each h as x (x[0])}<span class="eti">{textoHueco(x)}</span>{/each}</div>{/if}
              <ul>{#each propias as p}<li><b>{p.n}.</b> <Texto t={p.t} /></li>{/each}</ul></div>
          {/if}
        {/each}
        {#if juntas.length || de4.length}<div class="pieza"><h3>Cada una de las piezas</h3>{#if de4.length}<div class="etis">{#each de4 as x (x[0])}<span class="eti">{textoHueco(x)}</span>{/each}</div>{/if}<ul>{#each juntas as p}<li><b>{p.n}.</b> <Texto t={p.t} /></li>{/each}</ul></div>{/if}
        {#if c.juntas.length}<div class="pieza"><h3>Por llevar varias</h3><ul>{#each c.juntas as j}<li><b>{j.piezas} piezas: {j.n}.</b> <Texto t={j.t} /></li>{/each}</ul></div>{/if}
        {#if c.como}<p><b>Cómo se consigue:</b> <Texto t={c.como} /></p>{/if}
        {#each c.avisos as a}<p class="aviso"><Texto t={a} /></p>{/each}
        <button class="boton" onclick={() => usa(c)}>Montar un equipo con esto</button>
      {/if}
    </article>
  {:else}<p class="nada">Nada por aquí. Prueba con otra palabra o con el nombre en inglés.</p>{/each}
  {#if lista.length > cuantos}<div use:alVer={async () => { cuantos += 24; return cuantos < lista.length; }}></div>{/if}
</div>

<style>
  .conjuntos { display: grid; gap: 8px; padding-top: 8px; }
  .cab { display: flex; align-items: center; gap: 14px; width: 100%; flex-wrap: wrap; }
  .cab:hover b { color: #5b1a86; }
  .dibujos { display: flex; gap: 4px; width: 140px; }
  .tx { flex: 1; min-width: 200px; display: grid; } .tx b { font-size: 24px; line-height: 32px; } .tx i { font-style: normal; color: var(--panel-suave); }
  b { font-weight: 400; }
  table { border-collapse: collapse; width: 100%; } th { font-weight: 400; color: var(--panel-suave); } th, td { text-align: right; padding: 2px 8px; } th:first-child, td:first-child { text-align: left; }
  tbody tr:nth-child(odd) { background: #cfcfcf; }
  .pz { display: flex; align-items: center; gap: 8px; } .pz:hover { color: #0b4f77; }
  .pieza { display: grid; gap: 4px; }
  ul { margin: 0; padding-left: 20px; list-style: square; user-select: text; } li b, p b { color: #5b1a86; }
  .boton { align-self: start; }
</style>
