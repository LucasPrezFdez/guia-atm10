// Saca del Minecraft instalado lo que necesita la interfaz: tipografía, marcos, sonidos y fondos.
// El resultado va a datos/mc, que no se sube ni se reparte porque son recursos del juego.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import opentype from 'opentype.js';
import * as entorno from '../entorno.mjs';

const { JUEGO, RECURSOS } = entorno;
const SALIDA = path.join(entorno.SALIDA, 'mc');
const MODS = path.join(entorno.INSTANCIA, 'mods');

// Lector de zip mínimo: nombre -> función que devuelve el contenido
function abrirZip(archivo) {
  const b = fs.readFileSync(archivo);
  let i = b.length - 22;
  while (b.readUInt32LE(i) !== 0x06054b50) i--;
  let p = b.readUInt32LE(i + 16);
  const n = b.readUInt16LE(i + 10), m = new Map();
  for (let k = 0; k < n; k++) {
    const met = b.readUInt16LE(p + 10), tam = b.readUInt32LE(p + 20);
    const ln = b.readUInt16LE(p + 28), le = b.readUInt16LE(p + 30), lc = b.readUInt16LE(p + 32), pos = b.readUInt32LE(p + 42);
    m.set(b.toString('utf8', p + 46, p + 46 + ln), () => {
      const ini = pos + 30 + b.readUInt16LE(pos + 26) + b.readUInt16LE(pos + 28);
      const d = b.subarray(ini, ini + tam);
      return met ? zlib.inflateRawSync(d) : d;
    });
    p += 46 + ln + le + lc;
  }
  return m;
}

const guardar = (ruta, datos) => {
  const f = path.join(SALIDA, ruta);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, datos);
};

const juego = abrirZip(JUEGO);

// ---------- Tipografía ----------
const PX = 128; // unidades por píxel; 8 píxeles = 1 em
async function leerGlifos() {
  const def = JSON.parse(juego.get('assets/minecraft/font/include/default.json')().toString('utf8'));
  const glifos = new Map();
  for (const pr of def.providers) {
    if (pr.type !== 'bitmap') continue;
    const png = juego.get('assets/minecraft/textures/' + pr.file.replace('minecraft:', ''))();
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const filas = pr.chars.map((f) => [...f]);
    const an = info.width / filas[0].length, al = info.height / filas.length;
    const escala = (pr.height ?? 8) / al;
    filas.forEach((fila, fy) => fila.forEach((c, cx) => {
      const cp = c.codePointAt(0);
      if (cp === 0 || cp === 32 || glifos.has(cp)) return;
      const pix = [];
      let ancho = 0;
      for (let y = 0; y < al; y++) for (let x = 0; x < an; x++) {
        if (data[((fy * al + y) * info.width + cx * an + x) * 4 + 3] > 0) { pix.push([x, y]); ancho = Math.max(ancho, x + 1); }
      }
      if (pix.length) glifos.set(cp, { pix, ancho, ascenso: pr.ascent, escala });
    }));
  }
  return glifos;
}

// Contornos de una zona de píxeles: las aristas compartidas se anulan, así no quedan costuras
function contornos(pix) {
  const aristas = new Map();
  const clave = (a, b) => `${a}|${b}`;
  const pon = (x1, y1, x2, y2) => {
    const inv = clave(`${x2},${y2}`, `${x1},${y1}`);
    if (aristas.has(inv)) aristas.delete(inv);
    else aristas.set(clave(`${x1},${y1}`, `${x2},${y2}`), [[x1, y1], [x2, y2]]);
  };
  for (const [x, y] of pix) { pon(x, y, x + 1, y); pon(x + 1, y, x + 1, y + 1); pon(x + 1, y + 1, x, y + 1); pon(x, y + 1, x, y); }
  const desde = new Map();
  for (const [a, b] of aristas.values()) { const k = a.join(); if (!desde.has(k)) desde.set(k, []); desde.get(k).push([a, b]); }
  const lazos = [];
  while (desde.size) {
    const [k0, l0] = desde.entries().next().value;
    let [a, b] = l0.pop(); if (!l0.length) desde.delete(k0);
    const lazo = [a];
    while (b.join() !== lazo[0].join()) {
      lazo.push(b);
      const l = desde.get(b.join());
      // En un cruce diagonal se gira a la derecha para no unir dos píxeles que solo se tocan en la esquina
      const dir = [b[0] - a[0], b[1] - a[1]];
      let j = l.findIndex(([p, q]) => (q[0] - p[0]) === -dir[1] && (q[1] - p[1]) === dir[0]);
      if (j < 0) j = 0;
      [a, b] = l.splice(j, 1)[0];
      if (!l.length) desde.delete(a.join());
    }
    lazos.push(lazo);
  }
  return lazos;
}

function crearFuente(glifos, negrita) {
  const lista = [
    new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 6 * PX, path: new opentype.Path() }),
    new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: 4 * PX, path: new opentype.Path() }),
    new opentype.Glyph({ name: 'nbsp', unicode: 160, advanceWidth: 4 * PX, path: new opentype.Path() }),
  ];
  for (const [cp, g] of [...glifos].sort((a, b) => a[0] - b[0])) {
    let pix = g.pix;
    if (negrita) { const s = new Set(); pix = []; for (const [x, y] of g.pix) for (const d of [0, 1]) { const k = `${x + d},${y}`; if (!s.has(k)) { s.add(k); pix.push([x + d, y]); } } }
    const u = PX * g.escala, camino = new opentype.Path();
    for (const lazo of contornos(pix)) {
      lazo.forEach(([x, y], i) => { const X = x * u, Y = g.ascenso * PX - y * u; i ? camino.lineTo(X, Y) : camino.moveTo(X, Y); });
      camino.close();
    }
    lista.push(new opentype.Glyph({ name: 'u' + cp.toString(16), unicode: cp, advanceWidth: Math.round((g.ancho + (negrita ? 1 : 0)) * u) + PX, path: camino }));
  }
  return new opentype.Font({ familyName: 'Guia MC', styleName: negrita ? 'Bold' : 'Regular', unitsPerEm: 8 * PX, ascender: 10 * PX, descender: -2 * PX, glyphs: lista });
}

const glifos = await leerGlifos();
for (const negrita of [false, true]) guardar(negrita ? 'mc-negrita.otf' : 'mc.otf', Buffer.from(crearFuente(glifos, negrita).toArrayBuffer()));
const faltan = [...'áéíóúüñÁÉÍÓÚÜÑ¿¡«»“”‘’…–—•·×→←↑↓≥≤≈°½²³€★☆✔✓⚠%+−'].filter((c) => !glifos.has(c.codePointAt(0)));
console.log('glifos', glifos.size, '| sin dibujo:', faltan.join(' ') || 'ninguno');

// ---------- Marcos y piezas de la interfaz ----------
const SPRITES = /^assets\/minecraft\/textures\/gui\/sprites\/((hud\/(hotbar|hotbar_selection|hotbar_offhand_left|experience_bar_.*|food_.*|armor_.*)|hud\/heart\/(container|full|half|full_blinking))|widget\/.*|advancements\/.*|toast\/.*|container\/(slot|creative_inventory\/.*)|container\/(furnace|enchanting_table|brewing_stand)\/.*|recipe_book\/.*|icon\/(search|checkmark|info|unseen_notification|link))\.png$/;
let n = 0;
for (const [k, leer] of juego) {
  const m = k.match(SPRITES);
  if (m) { guardar(`gui/${m[1]}.png`, leer()); n++; }
}
for (const f of ['book', 'recipe_book', 'container/crafting_table', 'container/inventory', 'container/generic_54', 'container/furnace', 'title/minecraft', 'title/edition']) {
  guardar(`gui/${f}.png`, juego.get(`assets/minecraft/textures/gui/${f}.png`)()); n++;
}
console.log('piezas de interfaz', n);

// ---------- Sonidos ----------
const indice = JSON.parse(fs.readFileSync(path.join(RECURSOS, 'indexes/17.json'), 'utf8')).objects;
const SONIDOS = { clic: 'random/click', pagina1: 'item/book/open_flip1', pagina2: 'item/book/open_flip2', pagina3: 'item/book/open_flip3', orbe: 'random/orb', nivel: 'random/levelup', cofre: 'random/chestopen', logro: 'ui/toast/in' };
for (const [nombre, s] of Object.entries(SONIDOS)) {
  const h = indice[`minecraft/sounds/${s}.ogg`].hash;
  guardar(`sonidos/${nombre}.ogg`, fs.readFileSync(path.join(RECURSOS, 'objects', h.slice(0, 2), h)));
}
console.log('sonidos', Object.keys(SONIDOS).length);

// ---------- Fondos: un bloque por categoría ----------
const FONDOS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fondos.json'), 'utf8'));
const jars = new Map(), lista = fs.readdirSync(MODS).filter((f) => f.endsWith('.jar'));
const leerTextura = (nombre, { jar, textura }) => {
  let z = juego;
  if (jar) { const f = lista.find((x) => x.toLowerCase().startsWith(jar)); if (!f) { console.log('sin jar para', nombre); return; } z = jars.get(f) ?? abrirZip(path.join(MODS, f)); jars.set(f, z); }
  const [ns, r] = textura.split(':'), leer = z.get(`assets/${ns}/textures/${r}.png`);
  if (!leer) console.log('sin textura', nombre, textura);
  return leer;
};
for (const [nombre, dato] of Object.entries(FONDOS)) {
  const leer = leerTextura(nombre, dato);
  if (!leer) continue;
  const img = sharp(leer()), md = await img.metadata();
  guardar(`fondos/${nombre}.png`, await img.extract({ left: 0, top: 0, width: md.width, height: md.width }).png().toBuffer());
}
console.log('fondos', fs.readdirSync(path.join(SALIDA, 'fondos')).length, 'de', Object.keys(FONDOS).length);

// ---------- Bloques de las maquetas de los tutoriales ----------
const BLOQUES = Object.entries(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'bloques.json'), 'utf8')));
let puestos = 0;
for (const [nombre, dato] of BLOQUES) { const leer = leerTextura(nombre, dato); if (leer) { guardar(`bloques/${nombre}.png`, leer()); puestos++; } }
console.log('bloques', puestos, 'de', BLOQUES.length);

// ---------- Recortes para marcos que se estiran ----------
const libro = juego.get('assets/minecraft/textures/gui/book.png')();
guardar('gui/pagina.png', await sharp(libro).extract({ left: 20, top: 1, width: 146, height: 180 }).png().toBuffer());
for (const [f, izq, sup, an, al] of [['flecha', 89, 34, 24, 17]]) {
  guardar(`gui/${f}.png`, await sharp(juego.get('assets/minecraft/textures/gui/container/crafting_table.png')()).extract({ left: izq, top: sup, width: an, height: al }).png().toBuffer());
}
guardar('gui/inventario.png', await sharp(juego.get('assets/minecraft/textures/gui/container/inventory.png')()).extract({ left: 0, top: 0, width: 176, height: 166 }).png().toBuffer());
