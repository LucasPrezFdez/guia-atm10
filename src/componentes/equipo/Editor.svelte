<script lang="ts">
  // Lo que lleva un hueco del equipo: la pieza, sus encantamientos, sus mejoras y sus gemas
  import { nombreMod } from '../../lib/estado.svelte';
  import { ayuda } from '../../lib/acciones';
  import { suena } from '../../lib/sonido';
  import { deGrupo, romano, type Encantamiento } from '../../lib/encantamientos';
  import { cambia, chocaCon, equipoDatos, equipoIndice, guardarEquipos, nombreDe, NOMBRE_HUECO } from '../../lib/equipo/equipo.svelte';
  import { espacio, huecosDe, nivelesReales, piezaDe, sitios, type Afijo, type Conjunto, type EfectoGema, type Equipo, type Hueco, type Mejora, type Pieza } from '../../lib/equipo/motor';
  import { lineaAtributo, lineaAtributos, sirveEn, tipoDe } from '../../lib/equipo/textos';
  import Icono from '../Icono.svelte';
  import Selector from './Selector.svelte';

  let { equipo, h }: { equipo: Equipo; h: Hueco } = $props();
  const datos = $derived(equipoDatos()!), indice = $derived(equipoIndice()!);
  const p = $derived(equipo.piezas[h]), z = $derived(piezaDe(indice, p));
  let eligiendo = $state(false);
  $effect(() => { h; equipo.id; eligiendo = false; });
  const hecho = () => { suena('clic'); guardarEquipos(); };
  function elige(c: Conjunto, x: Pieza) { equipo.piezas[h] = cambia(c, x, equipo.piezas[h]); eligiendo = false; suena('orbe'); guardarEquipos(); }

  const encantables = $derived(deGrupo(h).filter((x) => !x.malo).sort((a, b) => +b.top - +a.top));
  const reales = $derived(p ? nivelesReales(indice, h, p) : {});
  function nivel(x: Encantamiento, n: number) { if (!p) return; if (n > 0) p.ench[x.id] = n; else delete p.ench[x.id]; hecho(); }
  /** Todos los buenos al máximo, sin los que chocan entre sí ni los que en esta pieza no hacen nada */
  function alMaximo() {
    if (!p || !z) return;
    for (const x of encantables) if (x.top && !chocaCon(x.id, p.ench) && !(z.uso === 0 && /unbreaking|mending/.test(x.id))) p.ench[x.id] = x.max;
    delete p.ench['tombstone:soulbound'];
    hecho();
  }
  const mejorasDe = (t: string) => datos.mejoras.filter((m) => m.tipo === t && p && sirveEn(m, h, p.c)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const gemas = $derived(datos.gemas.filter((g) => g.por[h]).sort((a, b) => a.nombre.localeCompare(b.nombre)));
  const PUREZAS = [['cracked', 'Cracked'], ['chipped', 'Chipped'], ['flawed', 'Flawed'], ['normal', 'Normal'], ['flawless', 'Flawless'], ['perfect', 'Perfect']];
  const purezas = (id: string) => PUREZAS.filter(([x]) => indice.gema.get(id)?.por[h]?.[x]);
  const efectoGema = (e?: EfectoGema) => (e ? [lineaAtributos(datos.atributos, e.atr), e.t].filter(Boolean).join('. ') : '');
  // Los afijos se calculan con lo mejor que puede tocar en esa rareza
  const NOMBRE_TIPO = { stat: 'de estadísticas', basic_effect: 'de efecto', ability: 'especial' };
  const rareza = $derived(p?.rareza ?? 'mythic');
  const afijos = $derived(datos.afijos.filter((a) => a.piezas.includes(h) && a.por[rareza]).sort((a, b) => a.tipo.localeCompare(b.tipo) * -1 || a.nombre.localeCompare(b.nombre)));
  const textoAfijo = (a: Afijo) => { const x = a.por[rareza]; return [lineaAtributos(datos.atributos, x.atr?.map((y) => ({ a: y.a, n: y.max, op: y.op }))), x.t].filter(Boolean) as string[]; };
  const deTipo = (t: Afijo['tipo']) => (p?.afijos ?? []).filter((id) => indice.afijo.get(id)?.tipo === t && indice.afijo.get(id)?.por[rareza]).length;
  const cabe = (a: Afijo) => deTipo(a.tipo) < (datos.rarezas[rareza]?.afijos[a.tipo].max ?? 0) && !(p?.afijos ?? []).some((id) => a.choca.includes(id) || indice.afijo.get(id)?.choca.includes(a.id));
  function alterna(a: Afijo) { if (!p) return; const l = p.afijos ?? []; p.afijos = l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id]; hecho(); }
  function ponRareza(x: string) { if (!p) return; p.rareza = x; p.afijos = []; hecho(); }
  /** Con muchos sitios solo se enseñan los ocupados y uno libre más */
  const visibles = (t: string, l: number[]) => (l.length <= 6 ? l : l.slice(0, (p?.mejoras[t] ?? []).findLastIndex(Boolean) + 2));
  const noVa = (t: string, i: number, o: Mejora) => {
    if (o.requiere === 'durabilidad' && z?.uso === 0) return true;
    const otras = (p?.mejoras[t] ?? []).filter((x, j) => x && j !== i) as { id: string }[];
    return otras.some((x) => o.choca.includes(x.id)) || otras.filter((x) => x.id === o.id).length >= (o.unica || o.max > 1 ? 1 : o.maxPorPieza || Infinity);
  };
  function ponMejora(t: string, i: number, id: string) { if (!p) return; const l = (p.mejoras[t] ??= []); while (l.length <= i) l.push(null); const m = indice.mejora.get(id); l[i] = m ? { id, n: m.max || 1 } : null; hecho(); }
  function ponGema(i: number, id: string) { if (!p) return; const l = purezas(id); p.gemas[i] = id ? { id, p: l.at(-1)?.[0] ?? 'perfect' } : null; hecho(); }
</script>

<section class="editor">
  <div class="cab">
    {#if z}<Icono clave={'i/' + z.id} tam={48} />{/if}
    <h2>{NOMBRE_HUECO[h]}{#if z}: {nombreDe(z, indice.conjunto.get(p!.c)!)}{/if}</h2>
    <button class="boton" onclick={() => { suena('clic'); eligiendo = !eligiendo; }}>{z ? 'Cambiar pieza' : 'Elegir pieza'}</button>
    {#if z}<button class="boton" onclick={() => { delete equipo.piezas[h]; hecho(); }}>Quitar</button>{/if}
  </div>
  {#if eligiendo || !z}<Selector {h} puesta={p} {elige} />{/if}
  {#if p && z}
    {#each Object.entries(huecosDe(indice, z, p)) as [t, x] (t)}
      {@const l = mejorasDe(t)}{@const esp = espacio(indice, z, p, t)}
      {#if l.length}
        <h3><Icono clave={tipoDe(t).icono} tam={24} />{tipoDe(t).nombre}{#if esp.que !== 'huecos'}<span class="suave" class:aviso={esp.usado > esp.hay}>{esp.usado} de {esp.hay} {esp.que}</span>{/if}</h3>
        <div class="huecos">
          {#each visibles(t, sitios(x)) as nv, i}
            {@const puesta = p.mejoras[t]?.[i]}{@const m = puesta && indice.mejora.get(puesta.id)}{@const n = nv || puesta?.n || 1}
            <div class="hueco">
              <span class="suave">{nv ? `Hueco de nivel ${nv}` : `${tipoDe(t).uno} ${i + 1}`}</span>
              <select value={puesta?.id ?? ''} aria-label="{tipoDe(t).uno} {i + 1}" onchange={(e) => ponMejora(t, i, e.currentTarget.value)}><option value="">Vacío</option>{#each l as o (o.id)}<option value={o.id} disabled={(!!nv && nv < (o.minimo ?? 1)) || noVa(t, i, o)}>{o.nombre}</option>{/each}</select>
              {#if m && puesta}
                {#if !nv && m.max > 1}<select aria-label="Nivel" value={puesta.n} onchange={(e) => { puesta.n = +e.currentTarget.value; hecho(); }}>{#each { length: m.max }, k}<option value={k + 1}>{t === 'modulos-meka' || t === 'mejoras-pnc' ? `${k + 1} ${k ? 'unidades' : 'unidad'}` : `Nivel ${k + 1}`}</option>{/each}</select>{/if}
                {#if m.porNivel.length}<span class="da">{m.porNivel[Math.min(n, m.porNivel.length) - 1].map((a) => lineaAtributo(datos.atributos, a)).join(', ')}</span>{/if}
                <span>{m.t}</span>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    {/each}

    <h3><Icono clave="i/minecraft:enchanted_book" tam={24} />Encantamientos<button class="chip" onclick={alMaximo}>Los mejores al máximo</button>{#if Object.keys(p.ench).length}<button class="chip" onclick={() => { p.ench = {}; hecho(); }}>Quitar todos</button>{/if}</h3>
    <div class="encs">
      {#each encantables as x (x.id)}
        {@const n = p.ench[x.id] ?? 0}{@const choca = n ? '' : chocaCon(x.id, p.ench)}
        <div class="enc" class:on={n} class:no={choca} use:ayuda={() => ({ titulo: x.nombre, lineas: [x.texto, ...x.medidas.map(([q, v]) => `${q}: ${v(reales[x.id] || x.max)}`), ...(choca ? [`No se junta con ${choca}`] : [])], mod: x.id.split(':')[0] })}>
          <button class="nom" aria-pressed={!!n} disabled={!!choca} onclick={() => nivel(x, n ? 0 : x.max)}>{x.nombre}{#if n && x.max > 1}{' '}{romano(reales[x.id] ?? n)}{/if}</button>
          {#if x.max > 1 && n}<button aria-label="Bajar {x.nombre}" onclick={() => nivel(x, n - 1)}>−</button><button aria-label="Subir {x.nombre}" disabled={n >= x.max} onclick={() => nivel(x, n + 1)}>+</button>{/if}
        </div>
      {/each}
    </div>

    <h3><Icono clave="i/apotheosis:gem" tam={24} />Gemas</h3>
    <p class="suave">Como mucho 4 engarces por pieza, en rareza Mythic.</p>
    <div class="huecos">
      {#each { length: 4 }, i}
        {@const g = p.gemas[i]}
        <div class="hueco">
          <select value={g?.id ?? ''} aria-label="Gema {i + 1}" onchange={(e) => ponGema(i, e.currentTarget.value)}><option value="">Engarce vacío</option>{#each gemas as o (o.id)}<option value={o.id} disabled={o.unica && p.gemas.some((y, j) => j !== i && y?.id === o.id)}>{o.nombre}</option>{/each}</select>
          {#if g}<select aria-label="Pureza" value={g.p} onchange={(e) => { g.p = e.currentTarget.value; hecho(); }}>{#each purezas(g.id) as [v, t] (v)}<option value={v}>{t}</option>{/each}</select><span>{efectoGema(indice.gema.get(g.id)?.por[h]?.[g.p])}</span>{/if}
        </div>
      {/each}
    </div>
    <h3><Icono clave="i/apotheosis:reforging_table" tam={24} />Afijos
      <select value={rareza} aria-label="Rareza" onchange={(e) => ponRareza(e.currentTarget.value)}>{#each Object.entries(datos.rarezas) as [id, x] (id)}<option value={id}>{x.nombre}</option>{/each}</select></h3>
    <p class="suave">Salen al azar al reforjar. Aquí cuentan con la mejor cifra posible.</p>
    <div class="encs">
      {#each afijos as a (a.id)}
        {@const on = p.afijos?.includes(a.id)}
        <div class="enc" class:on class:no={!on && !cabe(a)} use:ayuda={() => ({ titulo: a.nombre, lineas: [...textoAfijo(a), `Afijo ${NOMBRE_TIPO[a.tipo]}: caben ${datos.rarezas[rareza]?.afijos[a.tipo].max ?? 0}`] })}><button aria-pressed={on} disabled={!on && !cabe(a)} onclick={() => alterna(a)}>{a.nombre}</button></div>
      {/each}
    </div>
    <p class="suave">{nombreMod(z.id)}. {z.uso ? `Durabilidad: ${z.uso.toLocaleString('es-ES')}.` : z.uso === 0 ? 'No se gasta: Unbreaking y Mending no le sirven.' : ''}</p>
  {/if}
</section>

<style>
  .editor { margin-top: 12px; padding: 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .cab { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; } .cab h2 { flex: 1; padding: 0; min-width: 240px; }
  h3 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 14px 0 6px; color: #5b1a86; }
  .huecos { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 8px; }
  .hueco { display: grid; gap: 4px; align-content: start; padding: 8px; background: #c6c6c6; } .hueco select { width: 100%; }
  .da { color: #1d5c1d; }
  .encs { display: flex; flex-wrap: wrap; gap: 4px; }
  .enc { display: flex; background: #c6c6c6; box-shadow: inset 2px 2px 0 #ffffff80, inset -2px -2px 0 #8b8b8b; }
  .enc button { padding: 2px 10px; } .enc button:hover:not(:disabled) { background: #ffffff40; } .enc.on { background: #8a35c4; color: #fff; text-shadow: var(--sombra); } .enc.no { opacity: .55; }
  .enc button:disabled { cursor: default; }
</style>
