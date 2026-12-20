// Saca de los .class los colores que los mods ponen por código (huevos de aparición, fluidos y químicos)
// y los guarda en colores.json, que se puede editar a mano. Solo hace falta repetirlo si cambian los mods:
//   node tools/iconos/extraer-colores.mjs [archivo con todo lo encontrado, para buscar a mano]
// Nunca ejecuta nada de los jar: solo lee las constantes del código compilado.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { construirIndice, leerDirectorio, Recursos } from './lib/recursos.mjs';
import { listaObjetos } from './lib/catalogo.mjs';
import { listaFluidos } from './lib/fluidos.mjs';
import { INSTANCIA, JUEGO } from './lib/rutas.mjs';

// Bytes de argumentos de cada instrucción
const LARGO = new Uint8Array(256);
for (const o of [16, 18, 21, 22, 23, 24, 25, 54, 55, 56, 57, 58, 169, 188]) LARGO[o] = 1;
for (let o = 153; o <= 168; o++) LARGO[o] = 2;
for (const o of [17, 19, 20, 132, 178, 179, 180, 181, 182, 183, 184, 187, 189, 192, 193, 198, 199]) LARGO[o] = 2;
LARGO[197] = 3;
for (const o of [185, 186, 200, 201]) LARGO[o] = 4;

/** Métodos de una clase como listas de fichas: texto, número (con `grande` si viene de la tabla) o lambda. */
function fichas(b) {
  let p = 8;
  const u1 = () => b[p++], u2 = () => { p += 2; return b.readUInt16BE(p - 2); }, u4 = () => { p += 4; return b.readUInt32BE(p - 4); };
  const n = u2(), cp = [];
  for (let i = 1; i < n; i++) {
    const t = u1();
    if (t === 1) { const l = u2(); cp[i] = { t, v: b.toString('utf8', p, p + l) }; p += l; } else if (t === 3) { cp[i] = { t, v: b.readInt32BE(p) }; p += 4; } else if (t === 4) p += 4;
    else if (t === 5 || t === 6) { p += 8; i++; } else if (t === 7 || t === 8 || t === 16 || t === 19 || t === 20) cp[i] = { t, v: u2() };
    else if (t === 15) { p++; cp[i] = { t, v: u2() }; } else { const a = u2(); cp[i] = { t, v: a, w: u2() }; }
  }
  const texto = (i) => cp[i]?.v;
  const nombreDe = (i) => { const c = cp[i]; return c ? texto(cp[c.w].v) + texto(cp[c.w].w) : ''; };
  p += 6;
  const inter = u2(); p += inter * 2;
  const metodos = new Map();
  let arranques = [];
  const atributos = (hacer) => { for (let i = u2(); i > 0; i--) { const nom = texto(u2()), l = u4(), fin = p + l; hacer?.(nom, fin); p = fin; } };
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (let i = u2(); i > 0; i--) {
      p += 2;
      const nombre = texto(u2()) + texto(u2());
      atributos((nom) => {
        if (nom !== 'Code') return;
        p += 4;
        const ini = p + 4, fin = ini + u4(), sale = [];
        while (p < fin) {
          const o = u1();
          if (o === 170 || o === 171) {
            while ((p - ini) % 4) p++;
            p += 4;
            if (o === 170) { const a = u4() | 0, z = u4() | 0; p += 4 * (z - a + 1); } else p += 8 * u4();
            continue;
          }
          if (o === 196) { p += b[p] === 132 ? 5 : 3; continue; }
          const en = p;
          p += LARGO[o];
          if (o >= 2 && o <= 8) sale.push({ n: o - 3 });
          else if (o === 16) sale.push({ n: b.readInt8(en) });
          else if (o === 17) sale.push({ n: b.readInt16BE(en) });
          else if (o === 18 || o === 19) {
            const c = cp[o === 18 ? b[en] : b.readUInt16BE(en)];
            if (c?.t === 8) sale.push({ s: texto(c.v) }); else if (c?.t === 3) sale.push({ n: c.v, grande: true });
          } else if (o === 186) sale.push({ l: cp[b.readUInt16BE(en)].v });
          else if (o === 178) sale.push({ c: texto(cp[cp[b.readUInt16BE(en)].w].v) });
          else if (o === 179) sale.push({ fin: true });
        }
        metodos.set(nombre, sale);
      });
    }
  }
  atributos((nom) => {
    if (nom !== 'BootstrapMethods') return;
    arranques = Array.from({ length: u2() }, () => { p += 2; return Array.from({ length: u2() }, () => u2()); });
  });
  // Las lambdas se despliegan donde se usan
  const desplegar = (lista, nivel) => lista.flatMap((f) => {
    if (f.l === undefined) return [f];
    for (const a of arranques[f.l] ?? []) if (cp[a]?.t === 15) {
      const m = metodos.get(nombreDe(cp[a].v));
      if (m && nivel < 3) return desplegar(m, nivel + 1);
    }
    return [];
  });
  return [...metodos].map(([, m]) => desplegar(m, 0));
}

const RUTA = /^[a-z][a-z0-9_]*(?:\/[a-z0-9_]+)*$/;
const encontrados = new Map(); // jar → Map(nombre → [números])
const carpeta = path.join(INSTANCIA, 'mods');
for (const jar of [JUEGO, ...fs.readdirSync(carpeta).filter((f) => f.endsWith('.jar')).map((f) => path.join(carpeta, f))]) {
  const fd = fs.openSync(jar, 'r');
  const leer = (o, n) => { const b = Buffer.allocUnsafe(n); fs.readSync(fd, b, 0, n, o); return b; };
  const hallado = new Map();
  for (const [nombre, inicio, tam, metodo] of leerDirectorio(leer, fs.fstatSync(fd).size)) {
    if (!nombre.endsWith('.class') || tam > 3e6) continue;
    const c = leer(inicio, 30), crudo = leer(inicio + 30 + c.readUInt16LE(26) + c.readUInt16LE(28), tam);
    let b;
    try { b = metodo ? zlib.inflateRawSync(crudo) : crudo; } catch { continue; }
    let metodos;
    try { metodos = fichas(b); } catch { continue; }
    for (const lista of metodos) {
      let actual = null, constantes = []; // último texto y últimas constantes (EntityType.ALLAY) vistos
      for (const f of lista) {
        const nombre = f.s !== undefined ? (RUTA.test(f.s) ? f.s : null) : f.c && /^[A-Z][A-Z0-9_]+$/.test(f.c) ? f.c.toLowerCase() : null;
        if (nombre) {
          const nuevo = { nums: [], grandes: 0, flojo: f.s === undefined }, l = hallado.get(nombre);
          if (Array.isArray(l)) l.push(nuevo); else hallado.set(nombre, [nuevo]);
          if (f.s !== undefined) actual = nuevo; else constantes = [nuevo, ...constantes].slice(0, 3);
        } else if (f.n !== undefined) for (const x of [actual, ...constantes]) if (x && x.nums.length < 6) { x.nums.push(f.n); if (f.grande) x.grandes++; } else if (f.fin) constantes = [];
      }
    }
  }
  fs.closeSync(fd);
  for (const [k, l] of hallado) { const bueno = l.filter((x) => x.grandes).sort((a, b) => a.flojo - b.flojo || b.grandes - a.grandes)[0]; if (bueno) hallado.set(k, bueno.nums); else hallado.delete(k); }
  encontrados.set(path.basename(jar), hallado);
}

const indice = construirIndice(), R = new Recursos(indice);
const jarDe = new Map();
for (const j of indice.jares) for (const ns of j.ns) jarDe.set(ns, [...(jarDe.get(ns) ?? []), j.nombre]);
const buscar = (ns, nombres) => {
  for (const j of ns === 'minecraft' ? [path.basename(JUEGO)] : jarDe.get(ns) ?? []) {
    const m = encontrados.get(j);
    for (const n of nombres) if (m?.has(n)) return m.get(n);
  }
  return null;
};
const aHex = (n) => `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
const destino = new URL('./colores.json', import.meta.url);
const antes = fs.existsSync(destino) ? JSON.parse(fs.readFileSync(destino, 'utf8')) : {};
// Lo de `a_mano` se respeta siempre
const salida = { a_mano: antes.a_mano ?? {}, huevos: {}, fluidos: {} };
let sin = [];
for (const id of listaObjetos(R).filter((x) => /_spawn_egg$|:spawn_egg_/.test(x)).sort()) {
  const [ns, ruta] = id.split(':'), base = ruta.replace(/_spawn_egg$|^spawn_egg_/, '');
  const n = buscar(ns, [ruta, base, `${base}_egg`, `entity_${base}`]);
  if (n?.length >= 2) salida.huevos[id] = [aHex(n[0]), aHex(n[1])]; else sin.push(id);
}
console.log(`Huevos con color: ${Object.keys(salida.huevos).length}; sin color: ${sin.length}`, sin.slice(0, 40).join(' '));
sin = [];
for (const id of listaFluidos(R)) {
  const [ns, ruta] = id.split(':');
  const n = buscar(ns, [ruta, `${ruta}_still`, `${ruta}_type`, `${ruta}_fluid`, ruta.replace(/^molten_/, '')])?.find((x) => (x >>> 0) > 0xffff);
  if (n !== undefined && (n & 0xffffff) !== 0xffffff) salida.fluidos[id] = aHex(n); else sin.push(id);
}
console.log(`Fluidos con color: ${Object.keys(salida.fluidos).length}; sin color: ${sin.length}`, sin.slice(0, 60).join(' '));
fs.writeFileSync(destino, JSON.stringify(salida, null, 1));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(Object.fromEntries([...encontrados].map(([k, m]) => [k, Object.fromEntries([...m].map(([n, l]) => [n, l.map((x) => (x > 999 || x < -1 ? aHex(x) : x)).join(' ')]))])), null, 0));
