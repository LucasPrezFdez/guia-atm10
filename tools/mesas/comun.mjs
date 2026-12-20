// Plantillas de las pantallas y cómo se dibuja su fondo con las imágenes del ATM10 instalado.
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
import { INSTANCIA, JUEGO, SALIDA } from '../entorno.mjs';
import { leerZip } from '../datos/comun.mjs';

/** Cada píxel del juego son dos en el dibujo, para que los objetos del fondo se vean bien. */
export const ESCALA = 2;
const CARPETA = join(import.meta.dirname, 'plantillas');
export const ARCHIVOS = readdirSync(CARPETA).filter((f) => f.endsWith('.json'));
export const leerPlantillas = (archivos = ARCHIVOS, alFallar) => {
  const todas = {};
  for (const f of archivos) {
    let j;
    try { j = JSON.parse(readFileSync(join(CARPETA, f), 'utf8')); } catch (e) { if (!alFallar) throw new Error(`${f}: ${e.message}`); alFallar(`✗ ${f}: ${e.message}`); continue; }
    for (const k in j) { if (todas[k]) throw new Error(`${k} está en dos archivos (${f})`); todas[k] = j[k]; }
  }
  return todas;
};

/** Solo lee del jar su índice y las entradas pedidas: hay casi 500 y algunos pesan mucho. */
function buscarEnJar(ruta, faltan, poner) {
  const fd = openSync(ruta, 'r');
  try {
    const trozo = (pos, n) => { const b = Buffer.alloc(n); readSync(fd, b, 0, n, pos); return b; };
    const largo = fstatSync(fd).size, cola = trozo(Math.max(0, largo - 65557), Math.min(largo, 65557));
    let i = cola.length - 22;
    while (i >= 0 && cola.readUInt32LE(i) !== 0x06054b50) i--;
    if (i < 0) return [];
    const b = trozo(cola.readUInt32LE(i + 16), cola.readUInt32LE(i + 12)), dentro = [];
    for (let p = 0; p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50;) {
      const metodo = b.readUInt16LE(p + 10), tam = b.readUInt32LE(p + 20), ln = b.readUInt16LE(p + 28), pos = b.readUInt32LE(p + 42), nombre = b.toString('utf8', p + 46, p + 46 + ln);
      const leer = () => { const c = trozo(pos, 30), d = trozo(pos + 30 + c.readUInt16LE(26) + c.readUInt16LE(28), tam); return metodo ? inflateRawSync(d) : d; };
      if (faltan.has(nombre)) poner(nombre, leer());
      else if (/^META-INF\/jarjar\/.+\.jar$/.test(nombre)) dentro.push(leer);
      p += 46 + ln + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    }
    return dentro;
  } finally { closeSync(fd); }
}

/** Textura de las piezas genéricas, todas del propio Minecraft. */
const MESA = 'minecraft:textures/gui/container/crafting_table.png', HORNO = 'minecraft:textures/gui/container/furnace.png', YUNQUE = 'minecraft:textures/gui/container/anvil.png';
const GENERICAS = {
  ranura: ([x, y]) => ({ t: MESA, u: 29, v: 16, w: 18, h: 18, x: x - 1, y: y - 1 }),
  ranura_salida: ([x, y]) => ({ t: MESA, u: 119, v: 30, w: 26, h: 26, x: x - 5, y: y - 5 }),
  flecha: ([x, y]) => ({ t: MESA, u: 89, v: 34, w: 24, h: 17, x, y }),
  llama: ([x, y]) => ({ t: 'minecraft:textures/gui/sprites/container/furnace/lit_progress.png', u: 0, v: 0, w: 14, h: 14, x, y }),
  mas: ([x, y]) => ({ t: YUNQUE, u: 53, v: 49, w: 13, h: 13, x, y }),
};
const piezasDe = (p) => (p.piezas ?? []).flatMap((z) => { const k = Object.keys(GENERICAS).find((g) => g in z); return k ? (Array.isArray(z[k][0]) ? z[k] : [z[k]]).map(GENERICAS[k]) : [z]; });
export const variantes = (t) => (typeof t === 'string' ? [] : Array.isArray(t) ? t : [t]);
const enJar = (t) => 'assets/' + t.replace(':', '/');

/** Reúne las texturas que piden estas plantillas: nombre → PNG. */
export function reunirTexturas(plantillas) {
  const faltan = new Set(), hay = new Map();
  for (const t of Object.values(plantillas)) for (const p of variantes(t)) for (const z of piezasDe(p)) if (z.t) faltan.add(enJar(z.t));
  const poner = (n, b) => { hay.set(n, b); faltan.delete(n); };
  // Lo que cambia el propio pack manda sobre lo de los mods
  for (const n of [...faltan]) { const f = join(INSTANCIA, 'kubejs', n); if (existsSync(f)) poner(n, readFileSync(f)); }
  buscarEnJar(JUEGO, faltan, poner);
  const mods = join(INSTANCIA, 'mods'), dentro = [];
  for (const f of readdirSync(mods)) if (faltan.size && f.endsWith('.jar')) dentro.push(...buscarEnJar(join(mods, f), faltan, poner));
  for (const leer of dentro) { if (!faltan.size) break; const z = leerZip(leer()); for (const n of [...faltan]) if (z.has(n)) poner(n, z.get(n)()); }
  return { hay, faltan };
}

let base;
/** Dibujo de un objeto, bloque o fluido ya preparado («i/minecraft:furnace»). */
export function icono(clave) {
  base ??= new DatabaseSync(join(SALIDA, 'iconos.db'), { readOnly: true }).prepare('SELECT datos FROM icono WHERE clave = ?');
  const f = base.get(clave);
  return f && Buffer.from(f.datos);
}

/** Dibuja el fondo de una plantilla. `avisar` recibe lo que no se ha podido poner. */
export async function dibujar(p, texturas, avisar = () => {}) {
  const [an, al] = p.tam, capas = [];
  const corta = async (img, x, y, w, h) => {
    // sharp no deja pegar nada que se salga: se recorta antes
    const X = Math.round(x * ESCALA), Y = Math.round(y * ESCALA), W = Math.round(w * ESCALA), H = Math.round(h * ESCALA);
    const l = Math.max(0, -X), t = Math.max(0, -Y), r = Math.min(W, an * ESCALA - X), b = Math.min(H, al * ESCALA - Y);
    if (r <= l || b <= t) return avisar(`pieza fuera del dibujo en ${x},${y}`);
    capas.push({ input: l || t || r < W || b < H ? await sharp(img).extract({ left: l, top: t, width: r - l, height: b - t }).png().toBuffer() : img, left: X + l, top: Y + t });
  };
  for (const z of piezasDe(p)) {
    try {
      if (z.icono) {
        const b = icono(z.icono), tam = z.tam ?? 16;
        if (!b) { avisar('sin icono ' + z.icono); continue; }
        await corta(await sharp(b).resize(tam * ESCALA, tam * ESCALA, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), z.x, z.y, tam, tam);
      } else if (z.color) await corta(await sharp({ create: { width: Math.round(z.w * ESCALA), height: Math.round(z.h * ESCALA), channels: 4, background: z.color } }).png().toBuffer(), z.x, z.y, z.w, z.h);
      else {
        const b = texturas.get(enJar(z.t));
        if (!b) { avisar('sin textura ' + z.t); continue; }
        // `esc`: cuántos píxeles tiene la imagen por cada uno del juego (las hay al doble de resolución)
        const esc = z.esc ?? 1, sw = (z.sw ?? z.w) * esc, sh = (z.sh ?? z.h) * esc;
        const trozo = await sharp(b).ensureAlpha().extract({ left: (z.u ?? 0) * esc, top: (z.v ?? 0) * esc, width: sw, height: sh }).png().toBuffer();
        await corta(await sharp(trozo).resize(Math.round(z.w * ESCALA), Math.round(z.h * ESCALA), { kernel: 'nearest', fit: 'fill' }).png().toBuffer(), z.x ?? 0, z.y ?? 0, z.w, z.h);
      }
    } catch (e) { avisar(`${z.t ?? z.icono ?? 'pieza'} [${z.u},${z.v} ${z.w}×${z.h}]: ${e.message}`); }
  }
  return sharp({ create: { width: an * ESCALA, height: al * ESCALA, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(capas);
}
