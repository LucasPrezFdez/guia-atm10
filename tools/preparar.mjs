// Prepara la guía entera con el ATM10 instalado: recetas, misiones, imágenes, letra y sonidos.
//   node tools/preparar.mjs
// La app lo lanza la primera vez que se abre. Cada línea de la salida es un JSON: {texto, parte} mientras
// trabaja, y al final {listo: true} o {error}. Lo que cuentan los generadores va por la salida de errores.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, freemem } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { INSTANCIA, JUEGO, SALIDA } from './entorno.mjs';

/** Guion, lo que se le cuenta al usuario y qué parte del tiempo total se lleva. */
const PASOS = [
  ['interfaz/generar.mjs', 'Copiando los botones, la letra y los sonidos', 0.03],
  ['iconos/extraer-modelos.mjs', 'Leyendo los mods', 0.03],
  ['datos/generar.mjs', 'Reuniendo recetas y misiones', 0.2],
  ['iconos/generar.mjs', 'Dibujando las imágenes de los objetos', 0.72],
  ['mesas/generar.mjs', 'Copiando las pantallas de las máquinas', 0.02],
];
const decir = (x) => console.log(JSON.stringify(x));
const fallar = (error) => { decir({ error }); process.exit(1); };

// Si la app se cierra, se corta su extremo de la tubería y aquí no queda nada trabajando
let hijo;
if (process.env.ATM10_DESDE_APP) process.stdin.on('end', () => { hijo?.kill(); process.exit(2); }).resume();

const mods = join(INSTANCIA, 'mods');
if (!existsSync(mods) || !readdirSync(mods).some((f) => f.endsWith('.jar'))) fallar('Esa carpeta de ATM10 no tiene mods. Abre el modpack una vez desde tu lanzador y vuelve a intentarlo.');
if (!existsSync(JUEGO)) fallar('No encuentro los archivos de Minecraft 1.21.1. Abre ATM10 una vez desde tu lanzador y vuelve a intentarlo.');
mkdirSync(SALIDA, { recursive: true });

// Cada hilo de dibujo necesita su memoria: con el juego abierto se usan menos
const HILOS = process.env.HILOS ?? String(Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2), Math.floor(freemem() / 1e9))));
const env = { ...process.env, ATM10_PROGRESO: '1', HILOS };

let hecho = 0;
for (const [guion, texto, peso] of PASOS) {
  decir({ texto, parte: hecho });
  const codigo = await new Promise((bien) => {
    hijo = spawn(process.execPath, [fileURLToPath(new URL(guion, import.meta.url))], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
    createInterface({ input: hijo.stdout }).on('line', (l) => {
      const m = l.match(/^PROGRESO ([\d.]+)$/);
      if (m) decir({ texto, parte: hecho + peso * m[1] });
      else console.error(l);
    });
    hijo.on('error', (e) => { console.error(e); bien(-1); });
    hijo.on('close', bien);
  });
  if (codigo) fallar(`Ha fallado este paso: ${texto.toLowerCase()} (código ${codigo}).`);
  hecho += peso;
}
const formato = readFileSync(new URL('./formato.txt', import.meta.url), 'utf8').trim();
writeFileSync(join(SALIDA, 'listo.json'), JSON.stringify({ formato }));
decir({ listo: true });
process.exit(0);
