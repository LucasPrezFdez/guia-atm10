<script lang="ts">
  // Tus equipos y el configurador: al cambiar algo, los números de la derecha cambian solos
  import { avisar, enPartida } from '../../lib/estado.svelte';
  import { suena } from '../../lib/sonido';
  import { borrarEquipo, copiarEquipo, crearEquipo, cuentas, equipoActual, equipoIndice, guardarEquipos, mio, nombreDe, NOMBRE_HUECO, puestoAhora } from '../../lib/equipo/equipo.svelte';
  import { HUECOS, piezaDe, type Hueco } from '../../lib/equipo/motor';
  import Icono from '../Icono.svelte';
  import Editor from './Editor.svelte';
  import Golpe from './Golpe.svelte';
  import Numeros from './Numeros.svelte';

  let h = $state<Hueco>('chestplate'), con = $state(''), borrando = $state('');
  const e = $derived(equipoActual()), indice = $derived(equipoIndice()!);
  const r = $derived(e ? cuentas(e) : null);
  const otro = $derived(mio.lista.find((x) => x.id === con && x.id !== e?.id));
  const rOtro = $derived(otro ? cuentas(otro) : null);
  const elige = (id: string) => { suena('clic'); mio.actual = id; borrando = ''; guardarEquipos(); };
  function traer() {
    const { piezas: p, dudas } = puestoAhora();
    if (!Object.keys(p).length) { avisar({ titulo: 'No llevas armadura', texto: 'Póntela en el juego y prueba otra vez', icono: 'i/minecraft:armor_stand' }); return; }
    suena('orbe'); crearEquipo('Lo que llevo puesto', p, 'El juego solo dice qué piezas llevas: ponles tú los encantamientos y las mejoras.' + (dudas.length ? ` De ${dudas.join(', ')} hay varias versiones: elige la tuya en «Cambiar pieza».` : ''));
  }
  const metido = (x: Hueco) => { const p = e?.piezas[x]; if (!p) return 0; return Object.keys(p.ench).length + p.gemas.filter(Boolean).length + Object.values(p.mejoras).flat().filter(Boolean).length; };
</script>

<div class="mandos"><h1>Mis equipos</h1>
  {#if enPartida()}<button class="boton" onclick={traer}>Traer lo que llevo puesto</button>{/if}
  <button class="boton" onclick={() => { suena('clic'); crearEquipo('Equipo nuevo'); }}>Nuevo</button>
</div>
<div class="filtros">{#each mio.lista as x (x.id)}<button class="chip" aria-pressed={x.id === e?.id} onclick={() => elige(x.id)}>{x.nombre}</button>{/each}</div>
{#if e && r}
  <div class="dos">
    <div>
      <div class="linea"><input class="campo" bind:value={e.nombre} onchange={guardarEquipos} aria-label="Nombre del equipo" spellcheck="false" />
        <button class="boton" onclick={() => { suena('clic'); copiarEquipo(e); }}>Copiar</button>
        <button class="boton" onclick={() => { suena('clic'); if (borrando === e.id) borrarEquipo(e.id); else borrando = e.id; }}>{borrando === e.id ? '¿Seguro?' : 'Borrar'}</button></div>
      {#if e.nota}<p class="suave">{e.nota}</p>{/if}
      <div class="puestos">
        {#each HUECOS as x (x)}
          {@const z = piezaDe(indice, e.piezas[x])}
          <button aria-pressed={h === x} onclick={() => { suena('clic'); h = x; }}>
            <span class="hundido">{#if z}<Icono clave={'i/' + z.id} tam={48} />{:else}<span class="silueta"><Icono clave={'i/minecraft:iron_' + x} tam={48} /></span>{/if}</span>
            <span class="tx"><b>{z ? nombreDe(z, indice.conjunto.get(e.piezas[x]!.c)!) : NOMBRE_HUECO[x]}</b><i>{z ? `${z.arm ?? '?'} de armadura · ${metido(x)} ${metido(x) === 1 ? 'mejora' : 'mejoras'}` : 'Vacío: pulsa para elegir'}</i></span>
          </button>
        {/each}
      </div>
      <Editor equipo={e} {h} />
    </div>
    <aside>
      <label>Comparar con<select bind:value={con}><option value="">Nada</option>{#each mio.lista.filter((x) => x.id !== e.id) as x (x.id)}<option value={x.id}>{x.nombre}</option>{/each}</select></label>
      <Numeros {r} otro={rOtro} nombreOtro={otro?.nombre} />
      <Golpe {r} otro={rOtro} nombreOtro={otro?.nombre} />
    </aside>
  </div>
{:else}<p class="nada">No tienes ningún equipo. Pulsa «Nuevo» o elige un conjunto en «Todas las armaduras».</p>{/if}

<style>
  .silueta { display: contents; } .silueta :global(*) { filter: brightness(0); opacity: 0.35; }
  .dos { display: grid; grid-template-columns: minmax(0, 3fr) minmax(320px, 2fr); gap: 12px; align-items: start; }
  .linea { display: flex; gap: 8px; padding: 4px 0; } .linea .campo { flex: 1; min-width: 0; }
  .puestos { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding-top: 8px; }
  .puestos button { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 6px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  .puestos button[aria-pressed='true'] { outline: 4px solid #8a35c4; outline-offset: -2px; }
  .hundido { flex: none; } .tx { min-width: 0; display: grid; } .tx b, .tx i { font-weight: 400; font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tx i { color: var(--panel-suave); }
  aside { padding: 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  label { display: grid; gap: 4px; padding-bottom: 8px; }
  @media (max-width: 1060px) { .dos { grid-template-columns: 1fr; } }
</style>
