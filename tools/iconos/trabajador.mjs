// Trabajador: recibe el índice de recursos y tandas de encargos; devuelve imágenes WebP.
import { parentPort, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { Recursos } from './lib/recursos.mjs';
import { Iconos } from './lib/iconos.mjs';
import { encargos } from './lib/encargos.mjs';

sharp.concurrency(1);
sharp.cache(false);
const I = new Iconos(new Recursos(workerData.indice));

parentPort.on('message', async (tanda) => {
  const salida = [];
  // Unas cuantas codificaciones a la vez: el dibujo es síncrono y el WebP lo hace otro hilo
  const cola = tanda.map((e) => async () => {
    try {
      const r = await encargos[e.tipo](I, e);
      if (r) for (const x of [r].flat()) salida.push(x);
      else salida.push({ clave: e.clave, calidad: 'nada' });
    } catch (err) { salida.push({ clave: e.clave, calidad: 'error', error: String(err?.stack ?? err).slice(0, 400) }); }
  });
  const hilo = async () => { while (cola.length) await cola.shift()(); };
  await Promise.all([hilo(), hilo(), hilo(), hilo()]);
  parentPort.postMessage({ salida, fallos: I.fallos.splice(0) });
});
