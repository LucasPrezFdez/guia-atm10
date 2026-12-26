<script lang="ts">
  // Qué te hace un golpe con el equipo puesto, con la fórmula del modpack
  import { equipoDatos } from '../../lib/equipo/equipo.svelte';
  import { DANOS, golpeCon, type Resultado } from '../../lib/equipo/motor';
  import { cifra } from '../../lib/equipo/textos';

  let { r, otro = null, nombreOtro = '' }: { r: Resultado; otro?: Resultado | null; nombreOtro?: string } = $props();
  const TIERS = [['haven', 'Haven'], ['frontier', 'Frontier'], ['ascent', 'Ascent'], ['summit', 'Summit'], ['pinnacle', 'Pinnacle']];
  let tipo = $state('cuerpo'), dano = $state(40), tier = $state('haven');
  const mundo = $derived(equipoDatos()!.mundos[tier]), vivo = $derived(DANOS.find((d) => d.id === tipo)?.vivo);
  const x = $derived(golpeCon(r, tipo, dano, mundo)), y = $derived(otro ? golpeCon(otro, tipo, dano, mundo) : null);
  const vida = $derived(r.atr.get('minecraft:generic.max_health')?.n ?? 20);
</script>

<h2>Prueba un golpe</h2>
<label>Tipo<select bind:value={tipo}>{#each DANOS as d (d.id)}<option value={d.id}>{d.nombre}</option>{/each}</select></label>
{#if vivo}<label>World Tier<select bind:value={tier}>{#each TIERS as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label>{/if}
<label>Daño: {dano} ({cifra(dano / 2)} corazones)<input type="range" min="2" max="400" step="2" bind:value={dano} /></label>
<p class="recibes" aria-live="polite">{#if x.porque}No te hace nada: {x.porque.toLowerCase()}.{:else}Recibes <b>{cifra(x.n)}</b> de daño{#if x.n >= vida}: te mata de un golpe{:else}: aguantas {Math.ceil(vida / x.n)} golpes{/if}.{/if}</p>
{#if y}<p>Con «{nombreOtro}»: {cifra(y.n)}.</p>{/if}
<p class="suave">Sin escudo ni pociones. Las pasivas que solo rebajan una parte del daño pueden no estar contadas.</p>

<style>
  label { display: grid; gap: 4px; padding-top: 8px; } input { width: 100%; accent-color: #8a35c4; margin: 0; height: 24px; }
  p { padding-top: 6px; } .recibes { font-size: 16px; } b { font-weight: 400; color: #1d5c1d; font-size: 24px; }
</style>
