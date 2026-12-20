<script lang="ts">
  import { icono } from '../lib/api';
  let { clave, tam = 32, alt = '' }: { clave: string; tam?: number; alt?: string } = $props();
  let falta = $state(false);
  $effect(() => { clave; falta = false; });
</script>

<!-- Si una imagen no existe se ve el cuadro morado y negro de «textura perdida», igual que en el juego -->
{#if falta}
  <span class="falta" style:width="{tam}px" style:height="{tam}px"></span>
{:else}
  <img src={icono(clave)} width={tam} height={tam} {alt} loading="lazy" decoding="async" draggable="false" onerror={() => (falta = true)} />
{/if}

<style>
  img { object-fit: contain; }
  .falta { display: block; background: conic-gradient(#000 25%, #f800f8 0 50%, #000 0 75%, #f800f8 0); }
</style>
