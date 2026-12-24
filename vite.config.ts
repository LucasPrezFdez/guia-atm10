import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  clearScreen: false,
  publicDir: false, // los recursos de Minecraft no van dentro del programa: los sirve desde los datos de cada uno
  server: { port: 1430, strictPort: true, watch: { ignored: ['**/src-tauri/**', '**/datos*/**', '**/tools/**'] } },
  build: { target: 'edge120', assetsInlineLimit: 0, reportCompressedSize: false },
});
