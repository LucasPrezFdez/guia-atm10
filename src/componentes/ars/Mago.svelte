<script lang="ts">
  // Tu equipo: con él se calculan el maná y el daño
  import { ARMADURAS, cifra, FOCOS, GLIFOS, guardarMago, LIBROS, mago, numerosDelMago } from '../../lib/ars/ars.svelte';
  import { ROMANOS } from '../../lib/ars/ars.svelte';
  const yo = $derived(numerosDelMago());
  const TOPE = GLIFOS.filter((g) => !g.inicial && !g.sinReceta).length;
  $effect(() => { JSON.stringify(mago); guardarMago(); });
</script>

<section class="mago">
  <h3>Tu equipo</h3>
  <div class="etis"><span class="eti mana">{yo.mana} de maná</span><span class="eti mana">+{cifra(yo.regen)} por segundo</span><span class="eti">+{yo.poder} de Spell Power</span></div>
  <label>Mejor libro que has usado<select bind:value={mago.libro}>{#each LIBROS as x (x.nivel)}<option value={x.nivel}>{x.nombre}</option>{/each}</select></label>
  <label>Glifos aprendidos: {mago.glifos}<input type="range" min="0" max={TOPE} bind:value={mago.glifos} /></label>
  <label>Armadura completa<select bind:value={mago.armadura}>{#each ARMADURAS as x, i}<option value={i}>{x.nombre}</option>{/each}</select></label>
  <label>Mana Boost en las 4 piezas: {mago.boost ? ROMANOS[mago.boost] : 'no'}<input type="range" min="0" max="7" bind:value={mago.boost} /></label>
  <label>Mana Regen en las 4 piezas: {mago.regen ? ROMANOS[mago.regen] : 'no'}<input type="range" min="0" max="7" bind:value={mago.regen} /></label>
  <label>Foco<select bind:value={mago.foco}><option value="">Ninguno</option>{#each FOCOS as f (f.id)}<option value={f.id}>{f.nombre}</option>{/each}</select></label>
  <label>Dos anillos<select bind:value={mago.anillos}><option value={0}>Ninguno</option><option value={20}>Ring of Lesser Discount</option><option value={40}>Ring of Greater Discount</option></select></label>
  <label>Otro Spell Power (hilos, pociones): {mago.poder}<input type="range" min="0" max="30" bind:value={mago.poder} /></label>
</section>

<style>
  .mago { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 8px 16px; margin-top: 12px; padding: 10px; background: #dcdcdc; color: #202020; box-shadow: inset 2px 2px 0 #fff, inset -2px -2px 0 #8b8b8b; }
  h3, .etis { grid-column: 1 / -1; }
  label { display: grid; gap: 4px; align-content: space-between; min-width: 0; }
  select { width: 100%; }
  input { width: 100%; accent-color: #8a35c4; margin: 0; height: 24px; }
</style>
