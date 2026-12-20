// Reúne en src-tauri/generador lo que el instalador lleva para preparar la guía en cada PC: Node, los
// generadores, sus dependencias y los tutoriales. No entra nada de Minecraft ni de los mods.
//   node tools/empaquetar.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROYECTO, TUTORIALES } from './entorno.mjs';

const DESTINO = path.join(PROYECTO, 'src-tauri/generador');
fs.rmSync(DESTINO, { recursive: true, force: true });
const copiar = (de, a, filter = () => true) => fs.cpSync(de, path.join(DESTINO, a), { recursive: true, filter });

// ---------- Generadores ----------
for (const f of ['entorno.mjs', 'formato.txt', 'preparar.mjs', 'datos', 'interfaz', 'mesas/comun.mjs', 'mesas/generar.mjs', 'mesas/plantillas']) copiar(path.join(PROYECTO, 'tools', f), `tools/${f}`);
copiar(path.join(PROYECTO, 'tools/iconos'), 'tools/iconos', (f) => !/informe\.txt$|modelos-entidad\.json$|\.gitignore$/.test(f));
fs.writeFileSync(path.join(DESTINO, 'package.json'), '{ "type": "module" }\n');

// ---------- Node y dependencias ----------
copiar(process.execPath, 'node.exe');
copiar(path.join(PROYECTO, 'tools/licencias/node.txt'), 'node-LICENSE.txt');
const pendientes = ['sharp', '@img/sharp-win32-x64', 'marked', 'opentype.js'], vistos = new Set();
while (pendientes.length) {
  const p = pendientes.pop();
  if (vistos.has(p)) continue;
  vistos.add(p);
  const carpeta = path.join(PROYECTO, 'node_modules', p);
  copiar(carpeta, `node_modules/${p}`, (f) => !/\.(map|d\.ts|d\.cts|d\.mts|md)$|[\\/](src|install|man|bin)$|dist[\\/]opentype\.(min\.js|min\.mjs|mjs)$|marked\.umd\.js$/.test(f) || /licen[cs]e|notice/i.test(path.basename(f)));
  pendientes.push(...Object.keys(JSON.parse(fs.readFileSync(path.join(carpeta, 'package.json'), 'utf8')).dependencies ?? {}));
}

// ---------- Tutoriales ----------
// Lo que solo vale para el PC del autor se cambia con tutoriales-publicos.json: {archivo: [[antes, después]…]}
const lista = path.join(PROYECTO, 'tutoriales-publicos.json');
const cambios = fs.existsSync(lista) ? JSON.parse(fs.readFileSync(lista, 'utf8')) : {};
const sinUsar = new Set(Object.keys(cambios));
let n = 0;
for (const r of fs.readdirSync(TUTORIALES, { recursive: true })) {
  const ruta = r.replaceAll('\\', '/');
  if (!/^(?:\d\d - [^/]+|Mods\/(?:ÍNDICE|\d\d [^/]+\/[^/]+))\.md$/.test(ruta.normalize('NFC')) || /notas técnicas/i.test(ruta.normalize('NFC'))) continue;
  let t = fs.readFileSync(path.join(TUTORIALES, r), 'utf8');
  const nombre = path.posix.basename(ruta).normalize('NFC');
  for (const [antes, despues] of cambios[nombre] ?? []) {
    if (!t.includes(antes)) throw new Error(`${nombre}: ya no pone «${antes.slice(0, 60)}»`);
    t = t.replace(antes, () => despues);
  }
  sinUsar.delete(nombre);
  t = t.replace(/[A-Z]:\\Users\\[^\\`\n]+/g, 'C:\\Users\\<tu usuario>');
  const f = path.join(DESTINO, 'tutoriales', ruta);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, t);
  n++;
}
if (sinUsar.size) throw new Error(`Cambios para tutoriales que no existen: ${[...sinUsar].join(', ')}`);

// ---------- Repaso: nada del PC donde se compila ni recursos del juego ----------
const propios = [os.homedir(), os.homedir().replaceAll('\\', '/'), os.hostname()].map((x) => x.toLowerCase());
let total = 0;
for (const e of fs.readdirSync(DESTINO, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const f = path.join(e.parentPath, e.name), corto = path.relative(DESTINO, f);
  total += fs.statSync(f).size;
  if (/\.(png|ogg|otf|ttf|db|jar|snbt|class)$/i.test(f)) throw new Error(`No debería estar en el instalador: ${corto}`);
  if (/\.(exe|dll|node)$/i.test(f)) continue;
  const t = fs.readFileSync(f, 'utf8').toLowerCase(), p = propios.find((x) => t.includes(x));
  if (p) throw new Error(`Se ha colado algo de este PC en ${corto}: ${p}`);
}
console.log(`${n} tutoriales, ${vistos.size} paquetes, ${(total / 1e6).toFixed(0)} MB sin comprimir en ${path.relative(PROYECTO, DESTINO)}`);
