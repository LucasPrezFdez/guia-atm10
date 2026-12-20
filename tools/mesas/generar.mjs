// Dibuja el fondo de cada pantalla de receta en datos/mc/mesas. Las plantillas solo llevan coordenadas;
// las imágenes salen del ATM10 instalado.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SALIDA } from '../entorno.mjs';
import { dibujar, leerPlantillas, reunirTexturas, variantes } from './comun.mjs';

const DESTINO = join(SALIDA, 'mc/mesas'), plantillas = leerPlantillas();
rmSync(DESTINO, { recursive: true, force: true });
mkdirSync(DESTINO, { recursive: true });
const { hay, faltan } = reunirTexturas(plantillas);
let n = 0;
for (const [tipo, t] of Object.entries(plantillas)) for (const [i, p] of variantes(t).entries()) {
  const img = await dibujar(p, hay, (a) => console.log(`${tipo}: ${a}`));
  writeFileSync(join(DESTINO, tipo.replace(/[:/]/g, '_') + (i ? '_' + i : '') + '.png'), await img.png({ compressionLevel: 9, palette: false }).toBuffer());
  n++;
}
console.log('pantallas', n, '| texturas', hay.size, '| sin encontrar:', [...faltan].join(' ') || 'ninguna');
