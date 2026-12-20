// De dónde lee y dónde escribe cada generador. Todo se puede cambiar con variables ATM10_* o con un
// archivo .env en la raíz, que no se sube.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const barras = (r) => r.replaceAll('\\', '/');
export const PROYECTO = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(join(PROYECTO, '.env'))) process.loadEnvFile(join(PROYECTO, '.env'));
const { env } = process;

const CURSEFORGE = `${barras(homedir())}/curseforge/minecraft`;
export const INSTANCIA = barras(env.ATM10_INSTANCIA || `${CURSEFORGE}/Instances/All the Mods 10 - ATM10`);

/** Carpetas donde cada lanzador guarda el juego base, sus bibliotecas y sus sonidos. */
const DATOS = barras(env.APPDATA || `${barras(homedir())}/AppData/Roaming`);
const lanzador = (raiz, juego = 'versions/1.21.1/1.21.1.jar') => ({ juego: `${raiz}/${juego}`, bibliotecas: `${raiz}/libraries`, recursos: `${raiz}/assets` });
const LANZADORES = [
  lanzador(barras(join(INSTANCIA, '../../Install'))), // CurseForge, también si se cambió su carpeta
  lanzador(`${CURSEFORGE}/Install`),
  lanzador(`${DATOS}/.minecraft`),
  lanzador(`${DATOS}/PrismLauncher`, 'libraries/com/mojang/minecraft/1.21.1/minecraft-1.21.1-client.jar'),
];
const encontrado = LANZADORES.find((l) => existsSync(l.juego)) ?? LANZADORES[0];

export const JUEGO = env.ATM10_JUEGO || encontrado.juego;
export const NEOFORGE = env.ATM10_BIBLIOTECAS || `${encontrado.bibliotecas}/net/neoforged/neoforge`;
export const RECURSOS = env.ATM10_RECURSOS || encontrado.recursos;
export const TUTORIALES = env.ATM10_TUTORIALES || join(PROYECTO, 'tutoriales');

/** Carpeta con todo lo generado: atm10.db, iconos.db, modelos-entidad.json y mc/. */
export const SALIDA = env.ATM10_SALIDA || join(PROYECTO, 'datos');
