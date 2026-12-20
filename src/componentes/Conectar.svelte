<script lang="ts">
  import { api } from '../lib/api';
  import { avisar, ir, juego } from '../lib/estado.svelte';
  import { suena } from '../lib/sonido';
  import Icono from './Icono.svelte';

  let ocupado = $state(false);
  let error = $state('');
  async function conectar() {
    ocupado = true; error = ''; suena('clic');
    try {
      juego.conexion = await api.instalarPuente();
      avisar({ titulo: 'Todo listo', texto: 'Entra en tu mundo o servidor', icono: 'i/minecraft:ender_eye' });
      suena('orbe');
    } catch (e) { error = String(e); }
    ocupado = false;
  }
  const c = $derived(juego.conexion);
</script>

<section class="panel conectar">
  <Icono clave={c?.instalado ? 'i/minecraft:ender_eye' : 'i/minecraft:ender_pearl'} tam={64} />
  <div>
    {#if c?.instalado}
      <h2 class="titulo-panel">Esperando a que entres a jugar</h2>
      <p>En cuanto estés en tu mundo o servidor, aquí verás tu vida, tu inventario y la siguiente misión. Dentro del juego, pulsa F6 sobre cualquier objeto y se abrirá en la guía. Si Minecraft ya estaba abierto, reinícialo una vez.</p>
    {:else if c && !c.instancia}
      <h2 class="titulo-panel">No encuentro tu ATM10</h2>
      <p>Dime en qué carpeta está y podré conectarme con la partida.</p>
      <button class="boton" onclick={() => { suena('clic'); ir({ p: 'ajustes' }); }}>Elegir carpeta</button>
    {:else}
      <h2 class="titulo-panel">Conecta tu partida</h2>
      <p>Añade un archivo pequeño a tu ATM10 para ver aquí tu inventario y tus misiones en directo, también en servidores. Se quita con un clic en Ajustes.</p>
      <button class="boton" disabled={ocupado || !c} onclick={conectar}>Conectar con Minecraft</button>
    {/if}
    {#if error}<p class="error">{error}</p>{/if}
  </div>
</section>

<style>
  .conectar { display: flex; gap: 20px; align-items: center; padding: 4px 12px; }
  .conectar > :global(img) { flex: none; }
  p { color: var(--panel-suave); padding: 2px 0 8px; max-width: 60ch; }
  .error { color: #8a1c1c; }
</style>
