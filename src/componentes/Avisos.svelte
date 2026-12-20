<script lang="ts">
  import { fly } from 'svelte/transition';
  import { avisos } from '../lib/estado.svelte';
  import Icono from './Icono.svelte';
</script>

<div class="avisos" role="status">
  {#each avisos as a (a.id)}
    <div class="aviso panel-negro" transition:fly={{ x: 340, duration: 260 }}>
      <Icono clave={a.icono} tam={32} />
      <div><div style:color={a.color ?? 'var(--amarillo)'}>{a.titulo}</div><div class="x">{a.texto}</div></div>
    </div>
  {/each}
</div>

<style>
  .avisos { position: fixed; top: 44px; right: 8px; z-index: 60; display: grid; gap: 4px; pointer-events: none; }
  .aviso { width: 340px; display: flex; gap: 12px; align-items: center; padding: 4px 8px; text-shadow: var(--sombra); }
  .x { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 260px; }
</style>
