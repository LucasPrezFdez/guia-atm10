<script lang="ts">
  import { APARTADOS, ESCUELAS, FOCOS, REGLAS } from '../../lib/ars/ars.svelte';
  import Icono from '../Icono.svelte';
  import Mago from './Mago.svelte';
</script>

<div class="mandos"><h1>Maná y daño</h1></div>
<p class="suave">Pon aquí lo que llevas y el creador calculará con ello el maná y el daño de cada hechizo.</p>
<Mago />
<h2><Icono clave="i/ars_nouveau:spell_parchment" tam={32} />Las reglas para escribir hechizos</h2>
<ul class="carta">{#each REGLAS as r}<li>{r}</li>{/each}</ul>
{#each APARTADOS as a (a.titulo)}
  <h2><Icono clave={a.icono} tam={32} />{a.titulo}</h2>
  <div class="dos">
    <ul class="carta">{#each a.texto as t}<li>{t}</li>{/each}</ul>
    <dl>{#each a.datos as d (d.que)}<div><dt>{d.que}</dt><dd>{d.valor}</dd></div>{/each}</dl>
  </div>
{/each}
<h2><Icono clave="i/ars_elemental:fire_focus" tam={32} />Focos</h2>
<p class="suave">Solo cabe uno puesto. Otro en la mano también suma su bono, pero no rebaja más maná.</p>
<div class="cartas">
  {#each FOCOS as f (f.id)}
    <article class="carta" data-obj={f.id}>
      <div class="cab"><Icono clave={'i/' + f.id} tam={48} /><div><h3>{f.nombre}</h3><div class="etis">{#each f.escuelas as e}<span class="eti" style:background={ESCUELAS[e].color}>{ESCUELAS[e].nombre}</span>{/each}</div></div></div>
      <ul>
        {#if f.amp}<li>Los glifos de {f.escuelas.map((e) => ESCUELAS[e].nombre).join(', ')} cuentan como si llevaran {f.amp} Amplify más{f.otras ? `, y los de los demás elementos, ${-f.otras} menos` : ''}.</li>{/if}
        {#if f.descuento}<li>−{f.descuento * 100} % de maná si el hechizo lleva algún glifo de su escuela.</li>{/if}
        {#if f.dano}<li>+{f.dano} de daño a todos tus hechizos.</li>{/if}
        {#each f.notas as n}<li>{n}</li>{/each}
      </ul>
    </article>
  {/each}
</div>

<style>
  .dos { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; align-items: start; }
  ul { margin: 0; padding-left: 0; list-style: square; } li { margin-left: 24px; }
  .cab { display: flex; gap: 12px; align-items: center; }
  dl { margin: 0; display: grid; gap: 2px; } dl div { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 10px; background: #2a1a38; color: #d9c8e6; } dd { margin: 0; text-align: right; color: var(--verde); text-shadow: var(--sombra); }
  @media (max-width: 900px) { .dos { grid-template-columns: minmax(0, 1fr); } }
</style>
