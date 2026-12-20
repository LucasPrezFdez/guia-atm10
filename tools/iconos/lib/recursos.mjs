// Índice de los recursos del juego, de todos los mods y del pack, como lo haría
// Minecraft: cada fuente tapa a la anterior (juego < mods < paquetes generados < KubeJS).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { INSTANCIA, JUEGO, NEOFORGE } from './rutas.mjs';

const UTIL = /^assets\/[^/]+\/(?:models|textures|blockstates|geo|geckolib|lang|silentgear_materials|render)\//;
const DATOS = /^data\/[^/]+\/(?:productivebees|silentgear_materials|silentgear_parts|mekanism|neoforge\/data_maps|data_maps)\//;
const quitaBom = (t) => t.replace(/^\uFEFF/, '');

/** Lee el directorio central de un zip. Devuelve [nombre, inicioCabecera, tamaño, método]. */
export function leerDirectorio(leer, largo) {
  const cola = leer(Math.max(0, largo - 66000), Math.min(largo, 66000));
  let i = cola.length - 22;
  while (i >= 0 && cola.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) return [];
  const n = cola.readUInt16LE(i + 10);
  const tam = cola.readUInt32LE(i + 12);
  const dir = leer(cola.readUInt32LE(i + 16), tam);
  const salida = [];
  for (let k = 0, p = 0; k < n && p + 46 <= dir.length; k++) {
    if (dir.readUInt32LE(p) !== 0x02014b50) break;
    const ln = dir.readUInt16LE(p + 28);
    salida.push([
      dir.toString('utf8', p + 46, p + 46 + ln),
      dir.readUInt32LE(p + 42), dir.readUInt32LE(p + 20), dir.readUInt16LE(p + 10),
    ]);
    p += 46 + ln + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
  }
  return salida;
}

const abrir = (ruta) => {
  const fd = fs.openSync(ruta, 'r');
  const largo = fs.fstatSync(fd).size;
  return { largo, leer: (o, n) => { const b = Buffer.allocUnsafe(n); fs.readSync(fd, b, 0, n, o); return b; } };
};
const deMemoria = (mem) => {
  const b = Buffer.from(mem);
  return { largo: b.length, leer: (o, n) => b.subarray(o, o + n) };
};

/**
 * Construye el índice. Se hace una vez en el proceso principal y se pasa a los trabajadores.
 * `archivos`: rutas o memoria compartida (jar dentro de jar). `entradas`: ruta → [archivo, inicio, tamaño, método];
 * los archivos sueltos del pack van como [ruta en disco].
 */
export function construirIndice() {
  const archivos = [];
  const entradas = new Map();
  const jares = []; // [{archivo, nombre, propio: [namespaces], toml, raiz:{nombre:entrada}}]

  const meter = (origen, nombre, anidado) => {
    const id = archivos.push(origen) - 1;
    const a = typeof origen === 'string' ? abrir(origen) : deMemoria(origen);
    const dir = leerDirectorio(a.leer, a.largo);
    const ns = new Set();
    const raiz = {};
    const dentro = [];
    for (const [ruta, inicio, tam, met] of dir) {
      if (UTIL.test(ruta) || DATOS.test(ruta)) {
        if (!ruta.endsWith('/')) entradas.set(ruta, [id, inicio, tam, met]);
        if (ruta.startsWith('assets/')) ns.add(ruta.split('/')[1]);
      } else if (ruta.startsWith('META-INF/jarjar/') && ruta.endsWith('.jar')) dentro.push([ruta, inicio, tam, met]);
      else if (/^(?:META-INF\/neoforge\.mods\.toml|[^/]+\.(?:png|jpe?g|gif))$/i.test(ruta) || /\.(?:png|jpe?g)$/i.test(ruta) && /logo|icon/i.test(ruta))
        raiz[ruta] = [id, inicio, tam, met];
    }
    jares.push({ id, nombre, ns: [...ns], raiz, anidado });
    for (const [ruta, inicio, tam, met] of dentro) {
      const datos = descomprimir(a, inicio, tam, met);
      const comp = new Uint8Array(new SharedArrayBuffer(datos.length));
      comp.set(datos);
      meter(comp, path.posix.basename(ruta), nombre);
    }
  };

  meter(JUEGO, 'minecraft', null);
  if (fs.existsSync(NEOFORGE)) {
    const v = fs.readdirSync(NEOFORGE).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
    const jar = path.join(NEOFORGE, v, `neoforge-${v}-universal.jar`);
    if (fs.existsSync(jar)) meter(jar, 'neoforge', null);
  }
  const carpeta = path.join(INSTANCIA, 'mods');
  for (const f of fs.readdirSync(carpeta).filter((f) => f.endsWith('.jar')).sort()) meter(path.join(carpeta, f), f, null);

  const suelta = (base, prefijo = '') => {
    if (!fs.statSync(base, { throwIfNoEntry: false })?.isDirectory()) return;
    for (const e of fs.readdirSync(base, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const real = path.join(e.parentPath, e.name);
      entradas.set(prefijo + path.relative(base, real).replaceAll('\\', '/'), [real]);
    }
  };
  // Paquetes que generan los propios mods al arrancar (variantes de madera de otros mods)
  const generados = path.join(INSTANCIA, 'dynamic-resource-pack-cache');
  if (fs.existsSync(generados)) for (const d of fs.readdirSync(generados)) suelta(path.join(generados, d));
  for (const d of ['assets', 'data']) suelta(path.join(INSTANCIA, 'kubejs', d), `${d}/`);
  return { archivos, entradas, jares };
}

function descomprimir(a, inicio, tam, met) {
  const cab = a.leer(inicio, 30);
  const d = a.leer(inicio + 30 + cab.readUInt16LE(26) + cab.readUInt16LE(28), tam);
  return met ? zlib.inflateRawSync(d) : d;
}

/** Acceso a los recursos de un índice ya construido. */
export class Recursos {
  constructor({ archivos, entradas, jares }) {
    this.archivos = archivos;
    this.entradas = entradas;
    this.jares = jares;
    this.abiertos = [];
    this.json = new Map();
  }
  tiene(ruta) { return this.entradas.has(ruta); }
  leerEntrada(e) {
    if (e.length === 1) return fs.readFileSync(e[0]);
    const [id, inicio, tam, met] = e;
    const a = this.abiertos[id] ??= typeof this.archivos[id] === 'string' ? abrir(this.archivos[id]) : deMemoria(this.archivos[id]);
    return descomprimir(a, inicio, tam, met);
  }
  leer(ruta) {
    const e = this.entradas.get(ruta);
    return e ? this.leerEntrada(e) : null;
  }
  leerJson(ruta) {
    if (this.json.has(ruta)) return this.json.get(ruta);
    let v = null;
    const b = this.leer(ruta);
    if (b) v = parsear(b.toString('utf8'));
    this.json.set(ruta, v);
    return v;
  }
  /** La misma ruta sin mirar mayúsculas (en Windows el juego tampoco las distingue en los archivos sueltos). */
  sinMayusculas(ruta) {
    this.bajas ??= new Map([...this.entradas.keys()].filter((r) => /[A-Z]/.test(r)).map((r) => [r.toLowerCase(), r]));
    return this.bajas.get(ruta.toLowerCase()) ?? null;
  }
  /** Rutas que cumplen el patrón. */
  *buscar(patron) {
    for (const r of this.entradas.keys()) { const m = patron.exec(r); if (m) yield m; }
  }
}

/** JSON con las licencias que se toma Gson: comentarios, comas sobrantes y BOM. */
export function parsear(texto) {
  texto = quitaBom(texto);
  try { return JSON.parse(texto); } catch { /* se intenta limpiar */ }
  try {
    const limpio = texto
      .replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m[0] === '"' ? m : ''))
      .replace(/,(\s*[}\]])/g, '$1');
    return JSON.parse(limpio);
  } catch { return null; }
}

/** `ns:ruta` → [ns, ruta]; sin espacio de nombres es `minecraft`. */
export function partir(id, defecto = 'minecraft') {
  const i = id.indexOf(':');
  return i < 0 ? [defecto, id] : [id.slice(0, i) || defecto, id.slice(i + 1)];
}
