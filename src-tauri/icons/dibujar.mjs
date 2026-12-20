// Dibuja el icono de la app en pixel-art: un libro con una estrella. Es un dibujo propio.
//   node src-tauri/icons/dibujar.mjs          (desde la carpeta del proyecto)
//   npx tauri icon src-tauri/icons/original.png
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const COLORES = {
  '.': null,
  n: '#1b1026', // borde
  l: '#3b1d5e', // lomo
  m: '#4d2880', // lomo con luz
  t: '#6b3fa8', // tapa
  T: '#8657c9', // tapa con luz
  s: '#54308a', // tapa en sombra
  p: '#efe3c2', // páginas
  q: '#c9b88d', // páginas en sombra
  e: '#f7c531', // estrella
  E: '#fff0a0', // estrella con luz
  o: '#c98a16', // estrella en sombra
  c: '#46d9c6', // esquinas
  C: '#2a9a92',
}

// 24 x 24
const DIBUJO = `
........................
...nnnnnnnnnnnnnnnnnn...
..nmmnTTTTTTTTTTTTccCn..
..nmlnTttttttttttttcCn..
..nmlnTtttttttttttttCn..
..nmlnTttttttEttttttsn..
..nmlnTtttttEEetttttsn..
..nmlnTtttttEEetttttsn..
..nmlnTtEEEEEeeeeeotsn..
..nmlnTttEEeeeeeeottsn..
..nmlnTtttEeeeeeotttsn..
..nmlnTtttEeeeeeotttsn..
..nmlnTttEeeeeeeeottsn..
..nmlnTttEeeotoeeottsn..
..nmlnTttEootttooottsn..
..nmlnTtttEeeottoeotsn..
..nmlnTtttEoottttootsn..
..nmlnTtttttttttttttCn..
..nmlnTttttttttttttcCn..
..nmmnsssssssssssssCCn..
..nlnnnnnnnnnnnnnnnnnn..
..nlnppppppppppppppqn...
..nllnqqqqqqqqqqqqqqn...
...nnnnnnnnnnnnnnnnnn...
`.trim().split('\n')

const LADO = 24
const pixeles = Buffer.alloc(LADO * LADO * 4)
DIBUJO.forEach((fila, y) => {
  if (fila.length !== LADO) throw new Error(`La fila ${y} mide ${fila.length}`)
  ;[...fila].forEach((letra, x) => {
    const color = COLORES[letra]
    if (color === undefined) throw new Error(`Color desconocido: ${letra}`)
    if (!color) return
    const i = (y * LADO + x) * 4
    pixeles.writeUIntBE(parseInt(color.slice(1), 16), i, 3)
    pixeles[i + 3] = 255
  })
})
if (DIBUJO.length !== LADO) throw new Error(`Hay ${DIBUJO.length} filas`)

await sharp(pixeles, { raw: { width: LADO, height: LADO, channels: 4 } })
  .resize(1008, 1008, { kernel: 'nearest' })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' })
  .png()
  .toFile(fileURLToPath(new URL('original.png', import.meta.url)))
