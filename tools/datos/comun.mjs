// Rutas y utilidades que comparten todos los pasos del generador de datos.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURSEFORGE } from '../entorno.mjs';

export const PROYECTO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const INSTANCIA = process.env.ATM10_INSTANCIA || `${CURSEFORGE}/Instances/All the Mods 10 - ATM10`;
export const JAR_JUEGO = process.env.ATM10_JUEGO || `${CURSEFORGE}/Install/versions/1.21.1/1.21.1.jar`;
export const BIBLIOTECAS = process.env.ATM10_BIBLIOTECAS || `${CURSEFORGE}/Install/libraries/net/neoforged/neoforge`;
export const TUTORIALES = process.env.ATM10_TUTORIALES || join(PROYECTO, 'tutoriales');
export const BASE = join(PROYECTO, 'datos', 'atm10.db');

/** Lee el índice de un zip y devuelve nombre → función que descomprime ese archivo. */
export function leerZip(buf) {
  const archivos = new Map();
  let i = buf.length - 22;
  while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) return archivos;
  const cuantos = buf.readUInt16LE(i + 10);
  let p = buf.readUInt32LE(i + 16);
  for (let k = 0; k < cuantos; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const metodo = buf.readUInt16LE(p + 10);
    const comprimido = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28);
    const largoExtra = buf.readUInt16LE(p + 30);
    const largoNota = buf.readUInt16LE(p + 32);
    const inicio = buf.readUInt32LE(p + 42);
    archivos.set(buf.toString('utf8', p + 46, p + 46 + largoNombre), () => {
      const s = inicio + 30 + buf.readUInt16LE(inicio + 26) + buf.readUInt16LE(inicio + 28);
      const trozo = buf.subarray(s, s + comprimido);
      return metodo ? inflateRawSync(trozo) : trozo;
    });
    p += 46 + largoNombre + largoExtra + largoNota;
  }
  return archivos;
}

/** JSON de los mods: admite BOM, comentarios de línea y comas finales. Devuelve null si no tiene arreglo. */
export function leerJson(texto) {
  const t = (typeof texto === 'string' ? texto : texto.toString('utf8')).replace(/^\uFEFF/, '');
  try { return JSON.parse(t); } catch { /* se intenta limpiar */ }
  try { return JSON.parse(t.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/,(\s*[}\]])/g, '$1')); } catch { return null; }
}

/** Todos los archivos de una carpeta, con rutas absolutas y barras normales. */
export function recorrer(carpeta) {
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(carpeta, e.name).replace(/\\/g, '/');
    return e.isDirectory() ? recorrer(ruta) : [ruta];
  });
}

export const leerTexto = (ruta) => readFileSync(ruta, 'utf8').replace(/^\uFEFF/, '');

/** «iron_gear_box» → «Iron Gear Box». */
export const humanizar = (s) => String(s).split('/').pop().replace(/[_.-]+/g, ' ').trim().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export const sinTildes = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Identificador de un tutorial: minúsculas, sin tildes, con guiones. */
export const slug = (s) => sinTildes(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Quita los códigos de color y formato del juego (&a, §l). */
export const sinColores = (s) => String(s).replace(/\\&/g, '\u0001').replace(/[&§]#[0-9a-fA-F]{6}/g, '').replace(/[&§][0-9a-fk-orzA-FK-ORZ]/g, '').replace(/\u0001/g, '&');

/** Número con el formato español: 1000000 → «1.000.000». */
export function cifra(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return String(n);
  const redondo = Math.round(n * 1000) / 1000;
  const [entero, decimales] = String(redondo).split('.');
  if (/e/.test(entero)) return String(redondo);
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimales ? ',' + decimales : '');
}

/** «200 ticks» como segundos: «10 s». */
export function tiempo(ticks) {
  const s = ticks / 20;
  if (s < 60) return cifra(Math.round(s * 100) / 100) + ' s';
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  if (m < 60) return m + ' min' + (r ? ' ' + r + ' s' : '');
  return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}
export const porcentaje = (p) => cifra(Math.round(p * 10000) / 100) + ' %';
